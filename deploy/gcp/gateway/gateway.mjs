import { setTimeout as wait } from "node:timers/promises";
import http from "node:http";
import { readFile } from "node:fs/promises";
import { createGzip, constants } from "node:zlib";
import { pipeline } from "node:stream";
import { randomBytes } from "node:crypto";
const welcome = await readFile(new URL("welcome.html", import.meta.url));
const icon = await readFile(new URL("agentara-icon.png", import.meta.url));
const site = new URL(process.env.PUBLIC_URL);
const backend = process.env.VALLEY_IP;
const instance =
  "https://compute.googleapis.com/compute/v1/projects/" +
  process.env.GCP_PROJECT +
  "/zones/" +
  process.env.GCP_ZONE +
  "/instances/" +
  process.env.GCP_VM;
const metadata =
  "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token";
const challenges = new Map(),
  counts = new Map();
let starting,
  lastStart = 0;
async function wake() {
  if (starting) return starting;
  starting = (async () => {
    const meta = await fetch(metadata, {
      headers: { "Metadata-Flavor": "Google" },
      signal: AbortSignal.timeout(4000),
    });
    if (!meta.ok) throw Error("Service identity");
    const headers = {
      Authorization: "Bearer " + (await meta.json()).access_token,
    };
    // A visitor may arrive between systemd closing Node and GCE completing
    // the stop operation. Share one bounded wait for all pending visitors.
    const deadline = Date.now() + 90000;
    let status;
    do {
      const current = await fetch(instance, {
        headers,
        signal: AbortSignal.timeout(8000),
      });
      if (!current.ok) throw Error("Instance status " + current.status);
      status = (await current.json()).status;
      if (status !== "STOPPING") break;
      await wait(3000);
    } while (Date.now() < deadline);
    if (status === "TERMINATED") {
      if (Date.now() - lastStart < 60000) throw Error("Restart cooldown");
      const result = await fetch(instance + "/start", {
        method: "POST",
        headers,
        signal: AbortSignal.timeout(12000),
      });
      if (!result.ok && result.status !== 409)
        throw Error("VM start " + result.status);
      lastStart = Date.now();
    } else if (!["PROVISIONING", "STAGING", "RUNNING"].includes(status))
      throw Error("VM stopping");
  })().finally(() => {
    starting = null;
  });
  return starting;
}
function limited(key, limit) {
  const now = Date.now();
  const b = counts.get(key);
  if (!b || b.until <= now) {
    if (counts.size > 4096) counts.delete(counts.keys().next().value);
    counts.set(key, { until: now + 60000, n: 1 });
    return false;
  }
  return ++b.n > limit;
}
function landing(res) {
  const token = randomBytes(24).toString("hex");
  if (challenges.size >= 2048)
    challenges.delete(challenges.keys().next().value);
  challenges.set(token, Date.now() + 1800000);
  res.setHeader(
    "Set-Cookie",
    "__Host-entry=" +
      token +
      "; Secure; SameSite=Strict; Path=/; HttpOnly; Max-Age=1800",
  );
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.end(welcome);
}
function offline(req, res, path) {
  if (res.destroyed || res.writableEnded) return;
  if (res.headersSent) return res.destroy();
  if (req.method === "GET" && (path === "/" || path === "/mission"))
    return landing(res);
  if (path.endsWith("/stream")) {
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    return res.end("event: sleep\ndata: {}\n\n");
  }
  if (req.method === "GET" && /^\/v\/[a-f0-9]{32}\/?$/.test(path)) {
    res.writeHead(410, { "Content-Type": "text/html; charset=utf-8" });
    return res.end(
      '<meta name="viewport" content="width=device-width"><h2>Valley unavailable</h2><p>Guest valleys close after 20 inactive minutes or a server restart.</p><a href="/">Enter Agentara</a>',
    );
  }
  res.writeHead(503, {
    "Content-Type": "application/json",
    "x-valley-asleep": "true",
  });
  res.end('{"error":"Valley offline. Refresh to rejoin."}');
}
http
  .createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");
    const path = req.url.split("?")[0];
    const fail = (status) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end('{"error":"Request unavailable"}');
    };
    if (
      !["GET", "POST", "HEAD"].includes(req.method) ||
      !/^\/[\w.\/-]*$/.test(path) ||
      path.includes("..") ||
      path.includes("//")
    )
      return fail(400);
    if (req.headers.host !== site.host) {
      if (req.method !== "GET") return fail(403);
      res.writeHead(302, { Location: site.origin + req.url });
      return res.end();
    }
    if (
      req.method === "POST" &&
      req.headers.origin &&
      req.headers.origin !== site.origin
    )
      return fail(403);
    const source = (req.headers["x-forwarded-for"] || "")
      .split(",")
      .at(-1)
      .trim();
    if (path === "/_wake") {
      if (
        req.method !== "POST" ||
        req.headers.origin !== site.origin ||
        req.headers["x-valley-entry"] !== "enter"
      )
        return fail(403);
      if (limited("wake:" + source, 6) || limited("total", 60))
        return fail(429);
      const nonce = req.headers.cookie?.match(
        /(?:^|;\s*)__Host-entry=([a-f0-9]{48})(?:;|$)/,
      )?.[1];
      if (!nonce || !(challenges.get(nonce) > Date.now())) return fail(403);
      try {
        await wake();
        res.writeHead(202);
        return res.end();
      } catch (e) {
        console.error("Wake failed", e.message);
        return fail(503);
      }
    }
    if (path === "/_ready") {
      try {
        const ready = await new Promise((resolve, reject) => {
          http
            .get(
              {
                host: backend,
                port: 4174,
                path: "/_power",
                headers: { host: site.host },
                signal: AbortSignal.timeout(2500),
              },
              (reply) => {
                let text = "";
                reply.on("data", (chunk) => (text += chunk));
                reply.on("error", reject);
                reply.on("end", () => {
                  try {
                    resolve(reply.statusCode === 200 && JSON.parse(text).ready);
                  } catch (error) {
                    reject(error);
                  }
                });
              },
            )
            .on("error", reject);
        });
        if (ready) {
          res.writeHead(204);
          return res.end();
        }
      } catch {}
      return fail(503);
    }
    if (path.startsWith("/_")) return fail(404);
    if (path === "/" && req.url === "/?rest") return landing(res);
    if (path === "/robots.txt") return res.end("User-agent: *\nDisallow: /\n");
    if (path === "/favicon.ico" || path === "/agentara-icon.png") {
      res.writeHead(200, {
        "Content-Type": "image/png",
        "Content-Length": icon.length,
        "Cache-Control": "public, max-age=3600",
      });
      return res.end(icon);
    }
    if (path === "/sessions" && limited("create:" + source, 10))
      return fail(429);
    if (path.endsWith("/control") && limited("control:" + source, 300))
      return fail(429);
    if (req.method === "POST" && Number(req.headers["content-length"]) > 22000)
      return fail(413);
    const headers = { host: site.host };
    for (const name of ["origin", "content-type", "cookie"])
      if (req.headers[name]) headers[name] = req.headers[name];
    const upstream = http.request(
      { host: backend, port: 4174, method: req.method, path: req.url, headers },
      (reply) => {
        clearTimeout(connect);
        if (res.destroyed) return reply.destroy();
        const out = { ...reply.headers };
        for (const k of ["connection", "keep-alive", "transfer-encoding"])
          delete out[k];
        const type = out["content-type"] || "";
        const stream = type.startsWith("text/event-stream");
        const compress = Boolean(
          req.headers["accept-encoding"]?.match(/\bgzip\b/) &&
          (stream ||
            /^(text\/|application\/javascript|image\/svg)/.test(type)) &&
          req.method !== "HEAD",
        );
        if (compress) {
          delete out["content-length"];
          out["content-encoding"] = "gzip";
          out.vary = "Accept-Encoding";
        }
        res.writeHead(reply.statusCode, out);
        if (compress)
          pipeline(
            reply,
            createGzip({
              level: 3,
              flush: stream ? constants.Z_SYNC_FLUSH : constants.Z_NO_FLUSH,
            }),
            res,
            () => {},
          );
        else pipeline(reply, res, () => {});
      },
    );
    const connect = setTimeout(
      () => upstream.destroy(Error("No VM connection")),
      2500,
    );
    upstream.on("socket", (socket) => {
      if (socket.connecting)
        socket.once("connect", () => clearTimeout(connect));
      else clearTimeout(connect);
    });
    upstream.on("error", () => {
      clearTimeout(connect);
      offline(req, res, path);
    });
    res.on("close", () => upstream.destroy());
    req.pipe(upstream);
  })
  .listen(Number(process.env.PORT || 8080), "0.0.0.0");
