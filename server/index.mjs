import { products } from "../src/town.js";
import http from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { extname } from "node:path";
import { openStore } from "./store.mjs";
import { upgrade, simulation, log, nearby } from "./simulation.mjs";
import { BoundaryError } from "./boundaries.mjs";
import { speak, plan } from "./dialogue.mjs";
import { profiles, folk, visitorId } from "../src/map.js";
import { postgres } from "./postgres.mjs";
import { society } from "./society.mjs";
import { control } from "./control.mjs";
import { resetWorld } from "./rebirth.mjs";
import { phaseEnvironment } from "./credentials.mjs";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
const phase2 =
  process.argv.includes("--society") || process.argv.includes("--pilot");
const port = Number(process.env.PORT || (phase2 ? 4174 : 4173));
const dir = process.env.TOWN_DIR || ".data-lakeside";
if (!phase2) await mkdir(dir, { recursive: true });
const db = phase2
  ? await postgres(
      process.env.PHASE2_DATABASE_URL ||
        "postgresql://agentara:" +
          encodeURIComponent(
            (await readFile(".pilot/db-password", "utf8")).trim(),
          ) +
          "@127.0.0.1:55432/valley",
    )
  : null;
const store = await openStore(
  dir,
  (i) => ({
    pos: s.people[i].pos,
    room: s.people[i].room,
    time: s.time,
  }),
  db,
);
const previous = await store.load();
let s = upgrade(previous);
if (phase2 && previous && s !== previous)
  throw Error("Migrate this PostgreSQL world before starting");
Object.assign(s, await store.balances(), {
  chat: null,
  walkingTo: null,
  inside: false,
});
const owner = process.env.PHASE2_OWNER_TOKEN;
if (
  phase2 &&
  (process.env.NODE_ENV === "production" || owner !== undefined) &&
  (!owner || owner.length < 32)
)
  throw Error("Set a private PHASE2_OWNER_TOKEN of at least 32 characters.");
if (
  phase2 &&
  process.env.NODE_ENV === "production" &&
  !process.env.PHASE2_VAULT_KEY
)
  throw Error("Set PHASE2_VAULT_KEY before launch.");
const sessions = new Map();
const digest = (s) => createHash("sha256").update(s).digest();
const env = phase2 ? await phaseEnvironment() : null;
const startSociety = () =>
  society(s, db, store, process.argv.includes("--pilot"), env);
let social = phase2 ? await startSociety() : null;
let operations = 0,
  requests = 0,
  resetting = null,
  closing = false;
if (phase2)
  for (const name of ["buy", "pay", "restock", "renew"]) {
    const operation = store[name];
    store[name] = async (...args) => {
      operations++;
      try {
        return await operation(...args);
      } finally {
        operations--;
      }
    };
  }
let sim = simulation(s, store, social);
sim.command({ action: "leave" });
let key = phase2 ? "" : process.env.OPENAI_API_KEY || "",
  pending = false;
const clients = new Set();
let planning = false,
  planningError = false;
// Opt-in. Bound background usage to one decision per resident every two real minutes.
const lastPlan = profiles.map(() => 0);
const planner = setInterval(async () => {
  if (!planning || !key || !clients.size || !s.speed) return;
  const i = lastPlan.reduce((best, last, i) => {
    if (
      Date.now() - last <= 120000 ||
      s.chat === i ||
      s.companion === i ||
      s.people[i].plan
    )
      return best;
    return best === -1 || last < lastPlan[best] ? i : best;
  }, -1);
  if (i < 0) return;
  lastPlan[i] = Date.now();
  try {
    const place = await plan(i, s, key);
    if (planning && place) s.people[i].plan = place;
  } catch {
    planning = false;
    planningError = true;
  }
}, 5000);
let failed = false,
  watchUntil = 0;
const watching = () =>
  !resetting && !closing && (clients.size > 0 || Date.now() < watchUntil);
const save = () =>
  (social ? social.save() : store.save(s)).catch(() => {
    failed = true;
    console.error(
      "Checkpoint failed. Simulation stopped. Check the database and restart.",
    );
  });
const send = (payload) => {
  for (const client of clients)
    if (!client.writableNeedDrain) client.write("data: " + payload + "\n\n");
};
// The full record goes out once a second and after every command.
function broadcast() {
  send(
    JSON.stringify({
      ...s,
      phase2,
      ai: !!key,
      planning,
      planningError,
      model: process.env.OPENAI_MODEL || "gpt-6-luna",
      people: s.people.map((p, i) => ({
        ...p,
        log: p.log.slice(0, 16),
        moving: p.moving && s.chat !== i && s.walkingTo !== i,
        trip: i === visitorId ? p.trip : undefined,
        path: i === visitorId ? p.path : undefined,
        notes: undefined,
      })),
    }),
  );
}
// Between those, only what changes from step to step.
function motion() {
  const r = (n) => Math.round(n * 1000) / 1000;
  send(
    JSON.stringify({
      step: s.people.map((p, i) => [
        r(p.pos[0]),
        r(p.pos[1]),
        r(p.angle),
        p.moving && s.chat !== i && s.walkingTo !== i ? 1 : 0,
        p.room || 0,
        p.pose || 0,
        p.at || 0,
      ]),
      time: s.time,
      chat: s.chat,
      walkingTo: s.walkingTo,
      companion: s.companion,
      fishing: s.fishing,
      toast: s.toast,
      warm: s.warm,
      riding: s.riding,
      horse: s.horse,
      sled: s.sled,
      tea: s.tea,
      playing: s.playing,
      bake: s.bake,
      biking: s.biking,
      bike: s.bike,
      balloon: s.balloon,
      lift: s.lift,
      cabin: s.cabin,
      easel: s.easel,
      reading: s.reading,

      passenger: s.passenger,
      trip: s.people[visitorId].trip,
      path: s.people[visitorId].path,
    }),
  );
}
async function reset(data) {
  const next = await resetWorld(db, store, social, data);
  social.stop();
  try {
    s = next;
    social = await startSociety();
    sim = simulation(s, store, social);
    sim.command({ action: "leave" });
    frame = 0;
    await social.save();
    for (const client of clients) client.write("event: rebirth\ndata: {}\n\n");
    broadcast();
    return { generation: social.generation };
  } catch {
    failed = true;
    throw Error("Day one was saved. Restart the server to reconnect.");
  }
}
const server = http.createServer(async (req, res) => {
  const startedIn = social;
  let counted = false;
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("X-Content-Type-Options", "nosniff");
  function send(data, status = 200) {
    res.writeHead(status, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(data));
  }
  try {
    const path = req.url.split("?")[0];
    if (!["localhost:" + port, "127.0.0.1:" + port].includes(req.headers.host))
      return send({}, 403);
    if (req.method === "POST") {
      if (
        req.headers["content-type"] !== "application/json" ||
        (req.headers.origin &&
          req.headers.origin !== "http://" + req.headers.host)
      )
        return send({}, 403);
      let raw = "";
      req.setEncoding("utf8");
      for await (const buf of req) {
        raw += buf;
        if (raw.length > (path === "/control" ? 22000 : 8192))
          return send({}, 413);
      }
      let data;
      try {
        data = JSON.parse(raw);
      } catch {
        // Parse errors can contain fragments of an owner token or API key.
        return send({ error: "Invalid JSON" }, 400);
      }
      if (!data || typeof data !== "object" || Array.isArray(data))
        return send({}, 400);
      const { i, message, action } = data;
      if (closing || resetting || startedIn !== social)
        return send({ error: "Valley restarting. Refresh the page." }, 409);
      requests++;
      counted = true;
      if (failed)
        return send({ error: "Checkpoint failed. Restart the server." }, 503);
      if (path === "/control" && social) {
        if (owner) {
          const session = (req.headers.cookie ?? "").match(
            /(?:^|;\s*)mission=([a-f0-9]{64})(?:;|$)/,
          )?.[1];
          for (const [k, expiry] of sessions)
            if (expiry <= Date.now()) sessions.delete(k);
          if (action === "login") {
            if (
              typeof data.token !== "string" ||
              !timingSafeEqual(digest(data.token), digest(owner))
            )
              return send({ error: "Owner access required" }, 401);
            const value = randomBytes(32).toString("hex");
            sessions.set(value, Date.now() + 3600000);
            res.setHeader(
              "Set-Cookie",
              "mission=" +
                value +
                "; Path=/control; Max-Age=3600; HttpOnly; SameSite=Strict" +
                (process.env.NODE_ENV === "production" ? "; Secure" : ""),
            );
            return send({});
          }
          if (!sessions.has(session))
            return send({ error: "Owner access required" }, 401);
          if (action === "logout") {
            sessions.delete(session);
            return send({});
          }
        }
        if (action === "reset") {
          if (requests > 1 || pending || operations || social.busy)
            return send(
              {
                error:
                  "The valley is busy. Wait for outstanding actions and try again.",
              },
              409,
            );
          if (
            data.confirm !== "RESET VALLEY" ||
            data.generation !== social.generation ||
            !["lives", "all"].includes(data.scope)
          )
            return send(
              {
                error: "Check the confirmation and refresh the current valley.",
              },
              400,
            );
          resetting = reset(data);
          try {
            return send(await resetting);
          } finally {
            resetting = null;
          }
        }
        const result = await control(db, data, social);
        if (data.action === "overview") result.authenticated = !!owner;
        if (data.action === "convene" && !result.error) await save();
        if (data.action === "overview") watchUntil = Date.now() + 8000;
        return send(result, result.error ? 400 : 200);
      }
      if (phase2 && ["/planning", "/configure"].includes(path))
        return send({ error: "Use Mission Control." }, 400);
      if (path === "/action") {
        if (social && action === "row")
          return send({ error: "Residents choose their own plans." }, 403);
        if (
          social &&
          action === "invite" &&
          (!data.offer || pending || social.walkOffer(i) !== data.offer)
        )
          return send(
            { error: "Ask the resident if they would like to walk first." },
            403,
          );
        if (
          social &&
          ["invite", "talk", "leave", "close", "restart"].includes(action)
        )
          social.clearOffer();
        sim.command(data);
        if (action !== "move" && action !== "paddle") broadcast();
        return send({});
      }
      if (path === "/planning") {
        planning = !!key && data.enabled === true;
        planningError = false;
        if (!planning) s.people.forEach((p) => (p.plan = null));
        broadcast();
        return send({});
      }
      if (path === "/configure") {
        if (
          typeof data.key !== "string" ||
          (data.key && !/^sk-[a-zA-Z0-9_-]{12,}$/.test(data.key))
        )
          return send({ error: "Enter a valid OpenAI API key." }, 400);
        key = data.key;
        planning = false;
        planningError = false;
        broadcast();
        return send({});
      }
      if (path === "/buy" && s.inside && typeof data.id === "string") {
        if (data.place !== undefined && !Object.hasOwn(products, data.place))
          return send({ error: "Unknown business" }, 400);
        const result = await sim.order(visitorId, data.id, data.place);
        await save();
        broadcast();
        return send(result);
      }
      if (!Number.isInteger(i) || !folk[i]) return send({}, 400);
      if (path === "/history") return send(await store.history(i));
      if (path === "/chat") {
        if (
          pending ||
          s.chat !== i ||
          !nearby(s, i) ||
          typeof message !== "string" ||
          !message.isWellFormed() ||
          message.includes("\0") ||
          !message.trim() ||
          message.length > 600
        )
          return send({ error: "Start a nearby conversation first." }, 400);
        pending = true;
        try {
          const history = await store.history(i);
          const ordinary = () => speak(i, s, message, history, key);
          const reply = !social
            ? await ordinary()
            : profiles[i]
              ? await social.chat(i, message, history)
              : await social.touristChat(
                  i,
                  message,
                  history,
                  !!folk[i].minor,
                  ordinary,
                );
          if (!reply)
            return send(
              {
                error:
                  "No reply available. Check this resident's model, key and daily allowance in Mission Control.",
              },
              503,
            );
          await store.record(i, message, reply, s.time);
          const p = s.people[i];
          p.links[visitorId]++;
          if (p.log[0]?.text !== "Talked with you")
            log(s, i, "Talked with you");
          await save();
          broadcast();
          return send({ reply, offer: social?.walkOffer(i) });
        } catch (e) {
          if (e instanceof BoundaryError)
            return send({ error: e.message }, e.status);
          return send(
            {
              error: e.message.startsWith("OpenAI")
                ? e.message
                : "Could not reach the conversation service. Please retry.",
            },
            502,
          );
        } finally {
          pending = false;
        }
      }
      return send({}, 404);
    }
    if (path === "/stream") {
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-store",
        Connection: "keep-alive",
      });
      clients.add(res);
      broadcast();
      res.on("close", () => {
        clients.delete(res);
        if (!clients.size && !resetting && !closing && !failed) {
          sim.command({ action: "leave" });
          save();
        }
      });
      return;
    }
    const file =
      path === "/"
        ? "index.html"
        : path === "/mission" && social
          ? "mission.html"
          : path.slice(1);
    if (!social && file.startsWith("mission.")) return send({}, 404);
    const art = file.startsWith("assets/");
    const mime = {
      ".html": "text/html",
      ".js": "text/javascript",
      ".css": "text/css",
      ".woff2": "font/woff2",
      ".webp": "image/webp",
      ".svg": "image/svg+xml",
      ".glb": "model/gltf-binary",
      ".mp3": "audio/mpeg",
    }[extname(file)];
    if (
      !mime ||
      !/^(assets\/(people|textures|trees|sounds)\/)?\w[\w.-]*$/.test(file)
    )
      return send({}, 404);
    const contents = await readFile(art ? file : "dist/" + file);
    res.writeHead(200, {
      "Content-Type": mime,
      "Cache-Control": art ? "max-age=86400" : "no-cache",
    });
    res.end(contents);
  } catch (e) {
    if (req.url.split("?")[0] === "/control")
      console.error("Mission Control request failed");
    else console.error(e.message);
    send({ error: "Request failed" }, 500);
  } finally {
    if (counted) requests--;
  }
});
let frame = 0;
const tick = setInterval(() => {
  if (watching() && !failed) {
    sim.tick(0.05);
    if (!clients.size) return;
    if (++frame % 20 === 0) broadcast();
    else if (frame % 2 === 0) motion();
  }
}, 50);
const checkpoint = setInterval(() => {
  if (watching() && !failed) save();
}, 5000);
server.listen(port, "127.0.0.1", () =>
  console.log("Agentara running at http://127.0.0.1:" + port),
);
if (social)
  console.log(
    "Mission Control · " +
      social.enabled.size +
      " residents · http://127.0.0.1:" +
      port +
      "/mission",
  );
async function close() {
  if (closing) return;
  closing = true;
  clearInterval(planner);
  clearInterval(tick);
  clearInterval(checkpoint);
  if (resetting) await resetting.catch(() => {});
  social?.stop();
  if (!failed) await save();
  await store.close();
  process.exit(failed ? 1 : 0);
}
process.once("SIGTERM", close);
process.once("SIGINT", close);
