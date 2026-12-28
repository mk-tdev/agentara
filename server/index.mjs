import { products } from "../src/town.js";
import http from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { extname } from "node:path";
import { openStore } from "./store.mjs";
import { upgrade, simulation, log, nearby } from "./simulation.mjs";
import { visits, issue, tokenOf, purchaseReply } from "./visits.mjs";
import { befriend, properName, you } from "./guests.mjs";
import { BoundaryError, permittedText } from "./boundaries.mjs";
import { speak, plan, welcome } from "./dialogue.mjs";
import { profiles, folk, visitorId } from "../src/map.js";
import { postgres } from "./postgres.mjs";
import { society } from "./society.mjs";
import { control } from "./control.mjs";
import { resetWorld } from "./rebirth.mjs";
import { phaseEnvironment } from "./credentials.mjs";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { parentPort, workerData } from "node:worker_threads";
import { directory, mainIdle, guestIdle, inactivity } from "./sessions.mjs";
import { tariff } from "./models.mjs";
import { seedWorld } from "./entropy.mjs";
import { settleNames } from "./renames.mjs";
import { fresh } from "./simulation.mjs";
import { setTimeout as wait } from "node:timers/promises";
const guestWorld = !!workerData?.bridge;
const phase2 =
  guestWorld ||
  process.argv.includes("--society") ||
  process.argv.includes("--pilot");
const port = guestWorld
  ? 0
  : Number(process.env.PORT || (phase2 ? 4174 : 4173));
// Set PUBLIC_URL to the address visitors use once the valley is published.
const site = process.env.PUBLIC_URL ? new URL(process.env.PUBLIC_URL) : null;
const secure =
  site?.protocol === "https:" || process.env.NODE_ENV === "production";
const hosts = ["localhost:" + port, "127.0.0.1:" + port];
if (site) hosts.push(site.host);
const dir = process.env.TOWN_DIR || ".data-lakeside";
if (!phase2) await mkdir(dir, { recursive: true });
const database = phase2
  ? (workerData?.database ??
    (process.env.PHASE2_DATABASE_URL ||
      "postgresql://agentara:" +
        encodeURIComponent(
          (await readFile(".pilot/db-password", "utf8")).trim(),
        ) +
        "@127.0.0.1:55432/valley"))
  : null;
const db = phase2 ? await postgres(database, { temporary: guestWorld }) : null;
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
if (phase2 && !guestWorld) await settleNames(db);
const previous = await store.load();
let s =
  phase2 && !previous
    ? fresh(582, randomBytes(4).readUInt32LE())
    : upgrade(previous);
if (phase2) seedWorld(s);
if (phase2 && previous && s !== previous)
  throw Error("Migrate this PostgreSQL world before starting");
Object.assign(s, await store.balances(), {
  chat: null,
  walkingTo: null,
  inside: false,
});
// Never turn a process restart into authorization to spend.
if (phase2 && !guestWorld) s.speed = 0;
let owner = process.env.PHASE2_OWNER_TOKEN;
if (phase2 && !guestWorld && !site && !secure && owner === undefined) {
  await mkdir(".pilot", { recursive: true, mode: 0o700 });
  try {
    await writeFile(".pilot/owner-token", randomBytes(32).toString("hex"), {
      flag: "wx",
      mode: 0o600,
    });
  } catch (e) {
    if (e.code !== "EEXIST") throw e;
  }
  owner = (await readFile(".pilot/owner-token", "utf8")).trim();
  console.log("Local Mission Control sign-in uses .pilot/owner-token");
}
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
const env = guestWorld
  ? {
      guestWorld,
      PHASE2_TOURISTS: process.env.PHASE2_TOURISTS,
      PHASE2_DAILY_USD: "5",
      PHASE2_VAULT_KEY: process.env.PHASE2_VAULT_KEY,
    }
  : phase2
    ? await phaseEnvironment()
    : null;
if (env) env.canProbe = () => !failed && !closing && !resetting;
if (env) env.canSpend = () => s.speed > 0 && watching() && !failed;
const shared = !!site || phase2;
let idle = false;
const activity = inactivity(guestWorld ? guestIdle : mainIdle, () => {
  if (!worlds || !s.speed || failed || resetting || closing) return;
  s.speed = 0;
  idle = true;
  save();
  broadcast();
});
function touch() {
  activity.touch();
  parentPort?.postMessage("activity");
}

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
  gather = () =>
    visits({ s, sim, store, open: shared, visible: social?.visible, capacity });
const worlds =
  phase2 && !guestWorld
    ? directory({ database, secure, visitors: capacity, published: !!site })
    : null;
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
  (!phase2 || !activity.check()) &&
  ([...clients].some((c) => c.active) || Date.now() < watchUntil);
function failClosed() {
  if (failed) return;
  failed = true;
  s.speed = 0;
  console.error(
    "Checkpoint failed. Simulation stopped. Check the database and restart.",
  );
  if (phase2) setTimeout(close, 1000).unref();
}
const save = (extra) =>
  (social ? social.save(extra) : store.save(s)).catch(failClosed);
db?.onLost(failClosed);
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
        published: shared,
        guestWorld,
        idle,
        ai: !!key,
        planning,
        planningError,
        model: phase2 ? undefined : process.env.OPENAI_MODEL || "gpt-6-luna",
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
const grace = 12000;
const motion = () => push(guests.steps());
async function reset(data) {
  const next = await resetWorld(db, store, social, data);
  social.stop();
  try {
    next.speed = s.speed;
    s = next;
    social = await startSociety();
    sim = simulation(s, store, social);
    sim.command({ action: "leave" });
    guests = gather();
    frame = 0;
    await social.save();
    // These pages belong to visitors of the old valley. Kept open, they would
    // go on answering for whoever comes back with the same cookie.
    for (const { res } of clients) res.end("event: rebirth\ndata: {}\n\n");
    clients.clear();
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
    res.setHeader("Referrer-Policy", "no-referrer");
    if (
      guestWorld
        ? req.headers["x-valley-bridge"] !== workerData.bridge
        : !hosts.includes(req.headers.host)
    )
      return send({}, 403);
    // Kept off the public gateway. The host timer can power down only when
    // no session, model call or database operation is still in progress.
    if (worlds && path === "/_power" && req.method === "GET") {
      const idleEnough =
        activity.check() &&
        !s.speed &&
        !worlds.count &&
        !resetting &&
        !closing &&
        !failed &&
        !requests &&
        !operations &&
        !talking.size &&
        !social.busy;
      return send({ ready: !failed && !closing, sleep: !!idleEnough });
    }
    if (!["GET", "POST", "HEAD"].includes(req.method)) return send({}, 405);
    if (
      worlds &&
      req.method !== "POST" &&
      (path.startsWith("/v/") || path === "/sessions")
    )
      return await worlds.route(req, res, path, send);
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
      if (worlds && (path.startsWith("/v/") || path === "/sessions"))
        return await worlds.route(req, res, path, send);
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
      if (requests >= 128)
        return send({ error: "Valley busy. Please retry." }, 503);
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
            if (sessions.size >= 16)
              sessions.delete(sessions.keys().next().value);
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
          if (action === "logout" || action === "logoutAll") {
            if (action === "logoutAll") sessions.clear();
            else sessions.delete(session);
            res.setHeader(
              "Set-Cookie",
              "mission=; Path=/control; Max-Age=0; HttpOnly; SameSite=Strict" +
                (secure ? "; Secure" : ""),
            );
            return send({});
          }
        }
        if (guestWorld && (action === "login" || action === "logout"))
          return send({}, 403);
        if (guestWorld && ["configure", "credential"].includes(action)) {
          for (const candidate of [
            data,
            ...(data.backup ? [data.backup] : []),
          ]) {
            const provider = candidate.provider;
            if (
              ![
                "openai",
                "anthropic",
                "gemini",
                ...(action === "configure" ? ["inherit", "local"] : []),
              ].includes(provider)
            )
              return send({ error: "Unknown provider." }, 400);
            if (
              action === "configure" &&
              !["inherit", "local"].includes(provider)
            ) {
              if (social.overview().credentials[provider] !== "vault")
                return send(
                  { error: "Save your key for this provider first." },
                  400,
                );
              if (!candidate.prices && !tariff(provider, candidate.model))
                return send(
                  {
                    error: "Set custom pricing for this model before starting.",
                  },
                  400,
                );
            }
          }
        }
        if (
          ![
            "operations",
            "versions",
            "promptHistory",
            "reviewHistory",
            "observe",
            "export",
            "compare",
            "routing",
            "overview",
            "history",
            "requests",
            "conversations",
            "mind",
            "pair",
            "today",
            "network",
          ].includes(action)
        )
          touch();
        if (action === "activity") return send({});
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
          idle = false;
          await save();
          broadcast();
          return send({ speed: s.speed });
        }
        const result = await control(db, data, social);
        if (action === "overview")
          Object.assign(result, {
            guests: guests.roster(),
            capacity,
            published: guestWorld ? workerData.published : !!site,
            guestWorld,
            idle,
            guestCount: worlds?.count,
            telemetry: telemetry(),
          });
        if (guestWorld && result.credentials) delete result.credentials.ollama;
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
      if (
        ["/activity", "/chat", "/name", "/mute", "/say", "/buy"].includes(path)
      )
        touch();
      if (path === "/activity") return send({});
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
          shared &&
          ["speed", "season", "weather", "skip", "morning", "sleep"].includes(
            action,
          )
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
        if (action === "appointment" && social) {
          const error = social.appointment(v, data);
          if (error) return send({ error }, 400);
          touch();
          await save();
          broadcast();
          return send({});
        }
        const refused = g.player.command(data);
        if (
          !refused &&
          [
            "enter",
            "visit",
            "finishVisit",
            "walk",
            "talk",
            "door",
            "invite",
          ].includes(action)
        )
          touch();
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
        if (!result.error && g.guest) await guests.keep(g).catch(failClosed);
        await save();
        if (failed)
          return send(
            { error: "Check your purchase history after reconnecting." },
            503,
          );
        broadcast();
        return send(purchaseReply(result));
      }
      if (!Number.isInteger(i) || !folk[i]) return send({}, 400);
      if (path === "/history") return send(await store.history(i, g.id));
      if (path === "/forget" && social && data.confirm === true) {
        if (talking.has(i))
          return send({ error: "Finish the conversation first." }, 409);
        talking.add(i);
        try {
          await social.forget(i, g.id).catch(failClosed);
          if (failed)
            return send({ error: "Could not confirm deletion." }, 503);
          return send({});
        } finally {
          talking.delete(i);
        }
      }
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
        if (shared && !allowance(g.id))
          return send(
            { error: "Everyone needs a rest from talking. Try again later." },
            429,
          );
        talking.add(i);
        try {
          const history = await store.history(i, g.id);
          const ordinary = () => speak(i, v, message, history, key);
          const scripted =
            social && (!env.canSpend() || social.useSimulation(i));
          if (scripted && !permittedText(message)) throw new BoundaryError();
          const reply = !social
            ? await ordinary()
            : scripted
              ? profiles[i]
                ? social.localChat(i, message, welcome(i, message), v)
                : welcome(i, message)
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
          const spokenAt = s.time;
          if (!social) await store.record(i, message, reply, spokenAt, g.id);
          befriend(v, i);
          const line = "Talked with " + you(v);
          if (s.people[i].log[0]?.text !== line) log(s, i, line);
          await save((tx) =>
            store.record(i, message, reply, spokenAt, g.id, tx),
          );
          if (failed)
            return send({ error: "Conversation could not be saved." }, 503);
          broadcast();
          return send({
            reply,
            scripted: !!scripted,
            offer: social?.walkOffer(i, v),
          });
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
      if (closing || resetting || failed) return send({}, 503);
      const token = tokenOf(req);
      if (!token) return send({ error: "Open the valley first." }, 401);
      const g = await guests.find(token);
      if (startedIn !== social || resetting || closing || failed)
        return send({}, 503);
      if (res.destroyed) return;
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-store",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      });
      if (!g) return res.end("event: full\ndata: {}\nretry: 20000\n\n");
      res.write("retry: 800\n\n");
      clearTimeout(g.leaving);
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
        from.keep(g).catch(failClosed);
        save();
        // Lines drop for a moment all the time. Whoever is back soon enough
        // finds themselves where they were.
        g.leaving = setTimeout(() => {
          if (g.pages || from !== guests || resetting || closing || failed)
            return;
          g.player.command({ action: "leave" });
          from.keep(g).catch(failClosed);
          save();
          broadcast();
        }, grace);
        g.leaving.unref();
      });
      return;
    }
    const file =
      path === "/favicon.ico"
        ? "agentara-icon.png"
        : path === "/"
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
      ".png": "image/png",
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
    else console.error("Valley request failed");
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
  if (!resetting && !closing) guests.sweep().catch(failClosed);
}, 20000);
const durations = [];
let ticks = 0,
  late = 0,
  lastFrameTime = 0;
function telemetry() {
  const ordered = [...durations].sort((a, b) => a - b);
  return {
    streams: clients.size,
    rss: process.memoryUsage.rss(),
    ticks,
    late,
    samples: ordered.length,
    p95: ordered[Math.floor(ordered.length * 0.95)] ?? 0,
    peak: ordered.at(-1) ?? 0,
    over: ordered.filter((x) => x > 50).length,
  };
}
let frame = 0;
const tick = setInterval(() => {
  if (watching() && !failed) {
    const start = performance.now();
    if (lastFrameTime && start - lastFrameTime > 75) late++;
    lastFrameTime = start;
    sim.tick(0.05);
    if (clients.size) {
      if (++frame % 20 === 0) broadcast();
      else if (frame % 2 === 0) motion();
    }
    durations[ticks++ % 300] = performance.now() - start;
  } else lastFrameTime = 0;
}, 50);
const checkpoint = setInterval(() => {
  if (watching() && !failed) {
    save();
    guests.save().catch(failClosed);
  }
}, 5000);
server.listen(port, process.env.HOST || "127.0.0.1", () =>
  guestWorld
    ? parentPort.postMessage({ port: server.address().port })
    : console.log("Agentara running at http://127.0.0.1:" + port),
);
if (social && !guestWorld)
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
  await worlds?.close();
  if (resetting) await resetting.catch(() => {});
  social?.stop();
  const deadline = Date.now() + 30000;
  while (
    (operations || requests || social?.busy || talking.size) &&
    Date.now() < deadline
  )
    await wait(25);
  if (operations || requests || social?.busy)
    console.error("Shutdown timeout. Pending work will reconcile at restart.");
  if (social && !guestWorld) s.speed = 0;
  if (!failed) {
    await save();
    await guests.save().catch(failClosed);
  }
  await store.close();
  process.exit(failed ? 1 : 0);
}
process.once("SIGTERM", close);
process.once("SIGINT", close);
