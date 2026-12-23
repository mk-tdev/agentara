import { products } from "../src/town.js";
import http from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { extname } from "node:path";
import { openStore } from "./store.mjs";
import { upgrade, simulation, log, nearby } from "./simulation.mjs";
import { speak, plan } from "./dialogue.mjs";
import { profiles, folk, visitorId } from "../src/map.js";
const port = Number(process.env.PORT || 4173);
const dir = process.env.TOWN_DIR || ".data-lakeside";
await mkdir(dir, { recursive: true });
const store = await openStore(dir, (i) => ({
  pos: s.people[i].pos,
  room: s.people[i].room,
  time: s.time,
}));
const s = upgrade(await store.load());
Object.assign(s, await store.balances(), {
  chat: null,
  walkingTo: null,
  inside: false,
});
const sim = simulation(s, store);
sim.command({ action: "leave" });
let key = process.env.OPENAI_API_KEY || "",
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
const save = () => store.save(s);
const send = (payload) => {
  for (const client of clients)
    if (!client.writableNeedDrain) client.write("data: " + payload + "\n\n");
};
// The full record goes out once a second and after every command.
function broadcast() {
  send(
    JSON.stringify({
      ...s,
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
const server = http.createServer(async (req, res) => {
  function send(data, status = 200) {
    res.writeHead(status, { "Content-Type": "application/json" });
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
      for await (const buf of req) {
        raw += buf;
        if (raw.length > 8192) return send({}, 413);
      }
      const data = JSON.parse(raw),
        { i, message, action } = data;
      if (path === "/action") {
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
          !message.trim() ||
          message.length > 600
        )
          return send({ error: "Start a nearby conversation first." }, 400);
        pending = true;
        try {
          const reply = await speak(i, s, message, await store.history(i), key);
          await store.record(i, message, reply, s.time);
          const p = s.people[i];
          p.links[visitorId]++;
          if (p.log[0]?.text !== "Talked with you")
            log(s, i, "Talked with you");
          await save();
          broadcast();
          return send({ reply });
        } catch (e) {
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
        if (!clients.size) {
          sim.command({ action: "leave" });
          save();
        }
      });
      return;
    }
    const file = path === "/" ? "index.html" : path.slice(1);
    const art = file.startsWith("assets/");
    const mime = {
      ".html": "text/html",
      ".js": "text/javascript",
      ".css": "text/css",
      ".woff2": "font/woff2",
      ".webp": "image/webp",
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
    console.error(e.message);
    send({ error: "Request failed" }, 500);
  }
});
let frame = 0;
const tick = setInterval(() => {
  if (clients.size) {
    sim.tick(0.05);
    if (++frame % 20 === 0) broadcast();
    else if (frame % 2 === 0) motion();
  }
}, 50);
const checkpoint = setInterval(() => {
  if (clients.size) save();
}, 5000);
server.listen(port, "127.0.0.1", () =>
  console.log("Agentara running at http://127.0.0.1:" + port),
);
async function close() {
  clearInterval(planner);
  clearInterval(tick);
  clearInterval(checkpoint);
  await save();
  await store.close();
  process.exit();
}
process.once("SIGTERM", close);
process.once("SIGINT", close);
