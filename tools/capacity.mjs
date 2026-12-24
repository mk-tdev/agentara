// Real-time load rehearsal. Connect only to a disposable, loopback database.
// No deployment secrets, live visitor data or inference credentials.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { setTimeout as pause } from "node:timers/promises";
import pg from "pg";
import { postgres } from "../server/postgres.mjs";
import { fresh } from "../server/simulation.mjs";
import { openStore } from "../server/store.mjs";
import { society } from "../server/society.mjs";
import { tourists, profiles } from "../src/map.js";
const isolated = process.argv.includes("--isolated-container");
const short = process.argv.includes("--smoke");
const pass = isolated
  ? ""
  : (await readFile(".pilot/db-password", "utf8")).trim();
const prefix =
  "postgresql://agentara:" + encodeURIComponent(pass) + "@127.0.0.1:55432/";
const admin = new pg.Client(prefix + "valley");
const id = "check_" + randomBytes(10).toString("hex");
const port = 4188;
const token = randomBytes(32).toString("hex");
const seed = 80213;
const base = "http://127.0.0.1:" + port;
const stamp = () => performance.now();
function stats(v) {
  const sorted = v.slice().sort((a, b) => a - b);
  const pct = (p) => Number(sorted[Math.ceil(p * v.length) - 1]?.toFixed(3));
  return {
    n: v.length,
    p95: pct(0.95),
    p99: pct(0.99),
    max: pct(1),
    over50: v.filter((a) => a > 50).length,
  };
}
await admin.connect();
await admin.query("CREATE DATABASE " + id);
try {
  const db = await postgres(prefix + id);
  const world = fresh(144000 + 582, seed);
  const store = await openStore(
    null,
    (i) => ({ ...world.people[i], time: world.time }),
    db,
  );
  Object.assign(world, await store.balances(), { speed: 0 });
  const live = await society(world, db, store, false, {
    PHASE2_DAILY_USD: "0",
  });
  await live.save();
  assert.equal(profiles.length, 50);
  assert.equal(tourists.length, 12);
  await db.exec("SET statement_timeout TO '180s'");
  const n = short ? 10000 : 1000000;
  await db.query(
    `INSERT INTO pilot_events(actor,minute,detail)
 SELECT i%50, (i*144000::bigint/$1)::int,
 jsonb_build_object('kind','capacity','text','synthetic entry '||i,'payload',repeat(md5(i::text),24)) FROM generate_series(0,$1::integer-1) AS i`,
    [n],
  );
  await db.exec("ANALYZE pilot_events");
  console.log({
    seed,
    n,
    profiles: profiles.length,
    tourists: tourists.length,
    ...(
      await db.query(
        "select current_setting('server_version') as version,pg_total_relation_size('pilot_events') as bytes",
      )
    ).rows[0],
  });
  await store.close();
  const child = spawn(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `
 process.argv.push('--society');
 const interval=globalThis.setInterval;
 let values=[];
 globalThis.setInterval=(fn,ms,...args)=>interval(ms!==50?fn:(...p)=>{const t=performance.now();fn(...p);values.push(performance.now()-t)},ms,...args);
 process.on('message',()=>{process.send(values);values=[]});
 await import('./server/index.mjs');
 process.send('ready');`,
    ],
    {
      env: {
        PHASE2_DATABASE_URL: prefix + id,
        PHASE2_DAILY_USD: "0",
        PHASE2_OWNER_TOKEN: token,
        PORT: String(port),
        OPENAI_API_KEY: "",
        GEMINI_API_KEY: "",
        ANTHROPIC_API_KEY: "",
        OLLAMA_API_KEY: "",
      },
      stdio: ["ignore", "inherit", "inherit", "ipc"],
    },
  );
  const abort = new AbortController();
  const exited = once(child, "exit");
  try {
    const ready = await Promise.race([once(child, "message"), exited]);
    assert.equal(ready[0], "ready");
    async function post(path, data, cookie = "") {
      const res = await fetch(base + path, {
        method: "POST",
        headers: { "content-type": "application/json", cookie },
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(15000),
      });
      assert.equal(
        res.status,
        200,
        path + " " + data.action + " " + res.status,
      );
      return {
        data: await res.json(),
        cookie: res.headers.get("set-cookie")?.split(";")[0],
      };
    }
    const visitor = await fetch(base + "/");
    const cookie = visitor.headers.get("set-cookie").split(";")[0];
    await visitor.text();
    const stream = await fetch(base + "/stream?tab=capacity", {
      headers: { cookie },
      signal: abort.signal,
    });
    assert.equal(stream.status, 200);
    let frames = 0;
    const consume = (async () => {
      for await (const part of stream.body) frames++;
    })().catch(() => {});
    await post("/activity", {}, cookie);
    await post("/action", { action: "enter" }, cookie);
    async function ticks() {
      const msg = once(child, "message");
      child.send("ticks");
      return (await msg)[0];
    }
    for (const speed of [1, 4]) {
      const observers = await Promise.all(
        [1, 2, 3].map(
          async () =>
            (await post("/control", { action: "login", token })).cookie,
        ),
      );
      const control = async (i, action, data = {}) =>
        (await post("/control", { action, ...data }, observers[i])).data;
      await control(0, "speed", { speed });
      const started = stamp(),
        duration = (short ? 8 : 1800) * 1000;
      const initial = await control(0, "overview");
      assert.equal(initial.streams ?? initial.telemetry.streams, 1);
      await ticks();
      const times = [],
        pages = [],
        searches = [],
        views = [];
      const startFrames = frames;
      let round = 0,
        progress = 0;
      while (stamp() - started < duration) {
        const time = stamp();
        const snapshots = await Promise.all(
          observers.map((_, i) => control(i, "overview")),
        );
        views.push(stamp() - time);
        assert.ok(
          snapshots.every(
            (x) => x.speed === speed && x.ids.length === 50 && !x.used,
          ),
        );
        if (round % 10 === 0) await post("/activity", {}, cookie);
        if (round < 20 || round % 15 === 0 || short) {
          const actor = round % 50;
          let t = stamp();
          const page = await control(1, "history", { actor });
          pages.push(stamp() - t);
          assert.equal(page.events.length, 50);
          t = stamp();
          const results = await control(2, "observe", {
            actor,
            query: "synthetic entry",
            day: 1 + (round % 100),
          });
          searches.push(stamp() - t);
          assert.ok(results.events.length);
        }
        if (stamp() - started > progress + 60000) {
          times.push(...(await ticks()));
          progress = stamp() - started;
          console.log(
            "minute",
            speed,
            Math.floor(progress / 60000),
            stats(times),
            snapshots[0].telemetry.rss,
          );
        }
        round++;
        await pause(
          Math.max(
            1,
            Math.min(
              duration - (stamp() - started),
              (short ? 250 : 2000) - (stamp() - time),
            ),
          ),
        );
      }
      times.push(...(await ticks()));
      const seconds = (stamp() - started) / 1000;
      const end = await control(0, "overview");
      const result = {
        speed,
        seconds,
        rate: times.length / seconds,
        elapsed: end.time - initial.time,
        frames: frames - startFrames,
        ticks: stats(times),
        history: stats(pages),
        search: stats(searches),
        views: stats(views),
        late: end.telemetry.late - initial.telemetry.late,
      };
      console.log("RESULT", JSON.stringify(result));
      await control(0, "speed", { speed: 0 });
      for (const i of observers.keys()) await control(i, "logout");
      assert.ok(
        result.ticks.p95 < 25 &&
          result.ticks.p99 < 50 &&
          result.history.p95 < 200 &&
          result.search.p95 < 500 &&
          result.rate > 18 &&
          result.frames > 0,
      );
    }
    abort.abort();
    await consume;
  } finally {
    abort.abort();
    child.kill("SIGTERM");
    await exited;
  }
} finally {
  await admin.query("DROP DATABASE " + id + " WITH (FORCE)");
  await admin.end();
}
