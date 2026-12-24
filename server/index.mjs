import { products } from "../src/town.js";
import http from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { extname } from "node:path";
import { openStore } from "./store.mjs";
import { upgrade, simulation, log, nearby } from "./simulation.mjs";
import { visits, issue, tokenOf } from "./visits.mjs";
import { befriend, properName, you } from "./guests.mjs";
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
// Set PUBLIC_URL to the address visitors use once the valley is published.
const site = process.env.PUBLIC_URL ? new URL(process.env.PUBLIC_URL) : null;
const secure =
  site?.protocol === "https:" || process.env.NODE_ENV === "production";
const hosts = ["localhost:" + port, "127.0.0.1:" + port];
if (site) hosts.push(site.host);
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
  (i, guest) => {
    const p = guest
      ? s.guests.find((g) => g.s.guest?.id === guest)?.me
      : s.people[i];
    if (!p) throw Error("Not in the valley");
    return { pos: p.pos, room: p.room, time: s.time };
  },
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
  (process.env.NODE_ENV === "production" || site || owner !== undefined) &&
  (!owner || owner.length < 32)
)
  throw Error("Set a private PHASE2_OWNER_TOKEN of at least 32 characters.");
if (
  phase2 &&
  (process.env.NODE_ENV === "production" || site) &&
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
const capacity = Math.min(200, Number(process.env.MAX_VISITORS) || 24),
  gather = () => visits({ s, sim, store, open: !!site, capacity });
let guests = gather();
let key = phase2 ? "" : process.env.OPENAI_API_KEY || "";
// One entry per open page: who it belongs to, and whether anyone is looking.
const clients = new Set();
let planning = false,
  planningError = false;
// Opt-in. Bound background usage to one decision per resident every two real minutes.
const lastPlan = profiles.map(() => 0);
const planner = setInterval(async () => {
  if (!planning || !key || !watching() || !s.speed) return;
  const i = lastPlan.reduce((best, last, i) => {
    if (Date.now() - last <= 120000 || sim.engaged(i) || s.people[i].plan)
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
  !resetting &&
  !closing &&
  ([...clients].some((c) => c.active) || Date.now() < watchUntil);
const save = () =>
  (social ? social.save() : store.save(s)).catch(() => {
    failed = true;
    console.error(
      "Checkpoint failed. Simulation stopped. Check the database and restart.",
    );
  });
const push = (frame) => {
  const written = new Map();
  for (const { res, g } of clients) {
    if (res.writableNeedDrain) continue;
    if (!written.has(g)) written.set(g, "data: " + frame(g) + "\n\n");
    res.write(written.get(g));
  }
};
// The full record goes out once a second and after every command.
function broadcast() {
  if (clients.size)
    push(
      guests.frames({
        phase2,
        published: !!site,
        ai: !!key,
        planning,
        planningError,
        model: process.env.OPENAI_MODEL || "gpt-6-luna",
      }),
    );
}
// Words go out as they are said, to every page the listener has open.
function tell(list, lines, all = false) {
  for (const { res, g } of clients)
    if (list.includes(g))
      res.write(
        "event: lines\ndata: " + JSON.stringify({ lines, all }) + "\n\n",
      );
}
const motion = () => push(guests.steps());
async function reset(data) {
  const next = await resetWorld(db, store, social, data);
  social.stop();
  try {
    s = next;
    social = await startSociety();
    sim = simulation(s, store, social);
    sim.command({ action: "leave" });
    guests = gather();
    frame = 0;
    await social.save();
    for (const { res } of clients) res.write("event: rebirth\ndata: {}\n\n");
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
    if (!hosts.includes(req.headers.host)) return send({}, 403);
    if (req.method === "POST") {
      if (
        req.headers["content-type"] !== "application/json" ||
        (req.headers.origin &&
          req.headers.origin !==
            (req.headers.host === site?.host
              ? site.origin
              : "http://" + req.headers.host))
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
                (secure ? "; Secure" : ""),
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
          if (requests > 1 || talking.size || operations || social.busy)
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
        if (action === "speed") {
          if (![0, 1, 2, 4].includes(data.speed)) return send({}, 400);
          s.speed = data.speed;
          broadcast();
          return send({ speed: s.speed });
        }
        const result = await control(db, data, social);
        if (action === "overview")
          Object.assign(result, {
            guests: guests.roster(),
            capacity,
            published: !!site,
          });
        if (data.action === "overview") result.authenticated = !!owner;
        if (data.action === "convene" && !result.error) await save();
        if (data.action === "overview") watchUntil = Date.now() + 8000;
        return send(result, result.error ? 400 : 200);
      }
      if (phase2 && ["/planning", "/configure"].includes(path))
        return send({ error: "Use Mission Control." }, 400);
      const token = tokenOf(req),
        g = token && [...clients].find((c) => c.token === token)?.g;
      if (!g)
        return send({ error: "Reconnecting to the valley. Try again." }, 409);
      const v = g.v;
      if (path === "/presence") {
        for (const c of clients)
          if (c.token === token && c.tab === data.tab)
            c.active = data.active === true;
        if (data.active) broadcast();
        return send({});
      }
      if (path === "/say") {
        const said = guests.talk.say(g, data.to, message);
        if (said.error) return send({ error: said.error }, 400);
        tell(said.to, [said.line]);
        return send({});
      }
      if (path === "/mute") {
        if (!guests.talk.mute(g, data.id, data.on === true))
          return send({}, 400);
        tell([g], guests.talk.heard(g), true);
        await save();
        broadcast();
        return send({});
      }
      if (path === "/name") {
        const name = properName(data.name);
        if (!name)
          return send(
            {
              error:
                "Use 2 to 24 letters, and not the name of somebody who lives here.",
            },
            400,
          );
        await guests.rename(g, name);
        broadcast();
        return send({ name });
      }
      if (path === "/action") {
        if (
          site &&
          ["speed", "season", "weather", "skip", "morning"].includes(action)
        )
          return send({ error: "The valley keeps its own time." }, 403);
        if (social && action === "row")
          return send({ error: "Residents choose their own plans." }, 403);
        if (
          social &&
          action === "invite" &&
          (!data.offer ||
            talking.has(i) ||
            social.walkOffer(i, v) !== data.offer)
        )
          return send(
            { error: "Ask the resident if they would like to walk first." },
            403,
          );
        if (
          social &&
          ["invite", "talk", "leave", "close", "restart"].includes(action)
        )
          social.clearOffer(v);
        const refused = g.player.command(data);
        if (action !== "move" && action !== "paddle") broadcast();
        return send(typeof refused === "string" ? { error: refused } : {});
      }
      if (site && ["/planning", "/configure"].includes(path))
        return send({}, 403);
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
      if (path === "/buy" && v.inside && typeof data.id === "string") {
        if (data.place !== undefined && !Object.hasOwn(products, data.place))
          return send({ error: "Unknown business" }, 400);
        const result = await sim.order(visitorId, data.id, data.place, v);
        await save();
        broadcast();
        return send(result);
      }
      if (!Number.isInteger(i) || !folk[i]) return send({}, 400);
      if (path === "/history") return send(await store.history(i, g.id));
      if (path === "/chat") {
        if (
          talking.has(i) ||
          v.chat !== i ||
          !nearby(v, i) ||
          typeof message !== "string" ||
          !message.isWellFormed() ||
          message.includes("\0") ||
          !message.trim() ||
          message.length > 600
        )
          return send({ error: "Start a nearby conversation first." }, 400);
        // On a published valley each visitor has a fair share of the budget.
        if (site && !allowance(g.id))
          return send(
            { error: "Everyone needs a rest from talking. Try again later." },
            429,
          );
        talking.add(i);
        try {
          const history = await store.history(i, g.id);
          const ordinary = () => speak(i, v, message, history, key);
          const reply = !social
            ? await ordinary()
            : profiles[i]
              ? await social.chat(i, message, history, undefined, v)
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
          await store.record(i, message, reply, s.time, g.id);
          befriend(v, i);
          const line = "Talked with " + you(v);
          if (s.people[i].log[0]?.text !== line) log(s, i, line);
          await save();
          broadcast();
          return send({ reply, offer: social?.walkOffer(i, v) });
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
          talking.delete(i);
        }
      }
      return send({}, 404);
    }
    if (path === "/stream") {
      const token = tokenOf(req);
      if (!token) return send({ error: "Open the valley first." }, 401);
      const g = await guests.find(token);
      if (res.destroyed) return;
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-store",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      });
      if (!g) return res.end("event: full\ndata: {}\nretry: 20000\n\n");
      const client = {
        res,
        g,
        token,
        tab: new URL(req.url, "http://valley").searchParams.get("tab"),
        active: true,
      };
      clients.add(client);
      g.pages++;
      broadcast();
      tell([g], guests.talk.heard(g), true);
      const from = guests;
      res.on("close", () => {
        clients.delete(client);
        if (--g.pages || from !== guests || resetting || closing || failed)
          return;
        g.left = Date.now();
        g.player.command({ action: "leave" });
        save();
        broadcast();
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
    if (path === "/" && !tokenOf(req))
      res.setHeader("Set-Cookie", issue(secure).cookie);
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
const talking = new Set(),
  spoken = new Map(),
  share = Number(process.env.VISITOR_CHATS) || 40;
function allowance(id) {
  const from = Date.now() - 3600000,
    list = (spoken.get(id) ?? []).filter((t) => t > from);
  if (list.length >= share) return false;
  spoken.set(id, [...list, Date.now()]);
  return true;
}
// Quiet connections are kept open, and empty places are given up.
const caretaker = setInterval(() => {
  for (const { res } of clients) res.write(": \n\n");
  if (!resetting && !closing) guests.sweep().catch(() => {});
}, 20000);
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
  if (watching() && !failed) {
    save();
    guests.save().catch(() => {});
  }
}, 5000);
server.listen(port, process.env.HOST || "127.0.0.1", () =>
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
  clearInterval(caretaker);
  if (resetting) await resetting.catch(() => {});
  social?.stop();
  if (!failed) {
    await save();
    await guests.save().catch(() => {});
  }
  await store.close();
  process.exit(failed ? 1 : 0);
}
process.once("SIGTERM", close);
process.once("SIGINT", close);
