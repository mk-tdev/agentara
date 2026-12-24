import { Worker } from "node:worker_threads";
import { randomBytes, timingSafeEqual } from "node:crypto";
import http from "node:http";

export const mainIdle = 10 * 60000;
export const guestIdle = 20 * 60000;
export const capacity = 10;
// Check the previous deadline before accepting input. An arriving visitor
// cannot race the simulation tick to prevent an overdue owner-only pause.
export function inactivity(delay, expire, now = Date.now) {
  let last = now(),
    expired = false;
  function check(at = now()) {
    if (!expired && at - last >= delay) {
      expired = true;
      expire();
    }
    return expired;
  }
  return {
    check,
    touch() {
      const at = now();
      check(at);
      last = at;
      expired = false;
    },
  };
}
const secret = () => randomBytes(32).toString("hex");
const cookie = (req, name) =>
  req.headers.cookie
    ?.split(/;\s*/)
    .find((v) => v.startsWith(name + "="))
    ?.slice(name.length + 1);
const owns = (req, entry) => {
  const value = cookie(req, "host_" + entry.id);
  return (
    /^[a-f0-9]{64}$/.test(value ?? "") &&
    timingSafeEqual(Buffer.from(value), Buffer.from(entry.owner))
  );
};
const failure = (status, message) =>
  Object.assign(new Error(message), { status });

// Reserve before startup yields. A starting or closing worker occupies a slot.
export function sessions({
  launch,
  now = Date.now,
  limit = capacity,
  ttl = guestIdle,
}) {
  const slots = new Map();
  function end(e) {
    if (e.closing) return e.closing;
    e.closing = Promise.resolve()
      .then(() => e.worker?.terminate())
      .finally(() => slots.delete(e.id));
    return e.closing;
  }
  function find(id) {
    const e = slots.get(id);
    if (!e || e.closing || !e.port) return;
    if (now() - e.touched >= ttl) {
      end(e);
      return;
    }
    return e;
  }
  function sweep() {
    return Promise.all(
      [...slots.values()].filter((e) => now() - e.touched >= ttl).map(end),
    );
  }
  async function create() {
    await sweep();
    if (slots.size >= limit)
      throw failure(
        429,
        "All guest valleys are in use. Try again when a place opens.",
      );
    const e = {
      id: randomBytes(16).toString("hex"),
      owner: secret(),
      bridge: secret(),
      touched: now(),
    };
    slots.set(e.id, e);
    try {
      const w = (e.worker = launch(e));
      await new Promise((resolve, reject) => {
        const fail = () => {
          clearTimeout(timer);
          reject(failure(503, "Could not start a valley. Try again shortly."));
        };
        const timer = setTimeout(fail, 30000);
        w.once("error", () => {
          fail();
          end(e);
        });
        w.once("exit", () => {
          fail();
          slots.delete(e.id);
        });
        w.on("message", (m) => {
          if (m === "activity" && now() - e.touched < ttl) e.touched = now();
          if (m?.port && !e.closing) {
            clearTimeout(timer);
            e.port = m.port;
            e.touched = now();
            resolve();
          }
        });
      });
      return e;
    } catch (err) {
      await end(e);
      throw err;
    }
  }
  return {
    find,
    sweep,
    create,
    end,
    close: () => Promise.all([...slots.values()].map(end)),
    get count() {
      return slots.size;
    },
  };
}

export function directory({
  database,
  secure,
  visitors,
  published,
  limit = capacity,
  ttl = guestIdle,
}) {
  const pool = sessions({
    ttl,
    limit,
    launch: ({ bridge }) =>
      new Worker(new URL("./index.mjs", import.meta.url), {
        workerData: { bridge, database, published },
        execArgv: [],
        // Do not inherit the host's provider keys, public URL, owner token or vault.
        env: {
          PHASE2_DAILY_USD: "5",
          PHASE2_VAULT_KEY: randomBytes(32).toString("base64"),
          MAX_VISITORS: String(visitors),
          VISITOR_CHATS: process.env.VISITOR_CHATS || "40",
          ...(process.env.PHASE2_CA
            ? { PHASE2_CA: process.env.PHASE2_CA }
            : {}),
        },
      }),
  });
  const timer = setInterval(() => pool.sweep(), 1000);
  const starts = new Map();
  async function route(req, res, path, send) {
    if (path === "/sessions") {
      if (req.method !== "POST") return send({}, 405);
      // No client-selected IDs, credentials or environment options on creation.
      const from = req.socket.remoteAddress,
        now = Date.now();
      for (const [ip, a] of starts) if (a.at + 60000 <= now) starts.delete(ip);
      let bucket = starts.get(from);
      if (!bucket) starts.set(from, (bucket = { at: now, n: 0 }));
      if (++bucket.n > 20)
        return send(
          { error: "Too many new valleys. Please wait a minute." },
          429,
        );
      req.resume();
      try {
        const e = await pool.create(),
          url = "/v/" + e.id + "/";
        if (res.destroyed) {
          await pool.end(e);
          return;
        }
        res.setHeader(
          "Set-Cookie",
          "host_" +
            e.id +
            "=" +
            e.owner +
            "; Path=" +
            url +
            "; HttpOnly; SameSite=Strict" +
            (secure ? "; Secure" : ""),
        );
        return send({ url }, 201);
      } catch (err) {
        return send(
          { error: err.status ? err.message : "Could not start a valley." },
          err.status || 503,
        );
      }
    }
    const match = /^\/v\/([a-f0-9]{32})(\/[a-z]*)?$/.exec(path);
    const e = match && pool.find(match[1]);
    const endpoint = match?.[2];
    if (!e) {
      if (endpoint === "/stream") {
        res.writeHead(200, {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-store",
        });
        return res.end("event: expired\ndata: {}\n\n");
      }
      if (
        req.method === "GET" &&
        (!endpoint || endpoint === "/" || endpoint === "/mission")
      ) {
        res.writeHead(410, {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
        });
        return res.end(
          '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Valley closed</title><style>body{background:#193638;color:#f9f4e7;margin:16vh auto;padding:2em;max-width:32em;font:18px/1.6 system-ui}a{color:#ace0ca}</style><h1>This valley has closed</h1><p>Temporary valleys expire after 20 minutes of inactivity or when their host ends the session. You can start a fresh valley from the main town.</p><a href="/">Return to Agentara</a>',
        );
      }
      return send({ error: "This session has ended." }, 410);
    }
    const owner = owns(req, e);
    if (!endpoint) {
      res.writeHead(302, { Location: path + "/" });
      return res.end();
    }
    if (endpoint === "/access") return send({ owner });
    if (["/control", "/mission", "/end"].includes(endpoint) && !owner)
      return send({ error: "Only this valley’s creator has access." }, 403);
    if (endpoint === "/end" && req.method === "POST") {
      await pool.end(e);
      res.setHeader(
        "Set-Cookie",
        "host_" +
          e.id +
          "=; Path=/v/" +
          e.id +
          "/; HttpOnly; SameSite=Strict; Max-Age=0" +
          (secure ? "; Secure" : ""),
      );
      return send({});
    }
    if (
      ![
        "/",
        "/mission",
        "/control",
        "/stream",
        "/presence",
        "/activity",
        "/name",
        "/action",
        "/chat",
        "/history",
        "/forget",
        "/buy",
        "/say",
        "/mute",
      ].includes(endpoint)
    )
      return send({}, 404);
    const token = cookie(req, "visit_" + e.id);
    const upstream = http.request(
      {
        hostname: "127.0.0.1",
        port: e.port,
        method: req.method,
        path: req.url.slice(("/v/" + e.id).length),
        agent: false,
        headers: {
          "x-valley-bridge": e.bridge,
          "content-type": "application/json",
          ...(token && /^[a-f0-9]{48}$/.test(token)
            ? { cookie: "visit=" + token }
            : {}),
        },
      },
      (reply) => {
        const headers = { ...reply.headers };
        delete headers.connection;
        if (headers["set-cookie"])
          headers["set-cookie"] = headers["set-cookie"].map(
            (value) =>
              value
                .replace(/^visit=/, "visit_" + e.id + "=")
                .replace(
                  "Path=/; Max-Age=31536000;",
                  "Path=/v/" + e.id + "/;",
                ) + (secure ? "; Secure" : ""),
          );
        res.writeHead(reply.statusCode, headers);
        reply.on("error", () => res.destroy());
        reply.pipe(res);
      },
    );
    upstream.on("error", () => {
      if (!res.headersSent && !res.destroyed)
        send({ error: "Valley unavailable." }, 503);
      else res.destroy();
    });
    res.on("close", () => upstream.destroy());
    req.pipe(upstream);
  }
  return {
    route,
    get count() {
      return pool.count;
    },
    async close() {
      clearInterval(timer);
      await pool.close();
    },
  };
}
