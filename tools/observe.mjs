// Standalone, unattended observation in a private PostgreSQL temp schema.
// No live DB credentials, production prompts, visitor commands or directed meetings.
import assert from "node:assert/strict";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { postgres } from "../server/postgres.mjs";
import { openStore } from "../server/store.mjs";
import { society } from "../server/society.mjs";
import { fresh, simulation } from "../server/simulation.mjs";
import { control } from "../server/control.mjs";
import { pilot } from "../src/pilot.js";
import { seasonAt, wetOut } from "../src/almanac.js";
const [mode, n, key, length, confirm] = process.argv.slice(2),
  size = Number(n),
  seed = Number(key),
  days = Number(length);
assert.ok(
  ["local", "hybrid"].includes(mode) &&
    [5, 10, 25, 50].includes(size) &&
    Number.isInteger(seed) &&
    seed >= 0 &&
    seed <= 4294967295 &&
    ([7, 28].includes(days) ||
      (mode === "local" && size === 50 && days === 100)),
  "Use local|hybrid cohort seed days",
);
const paid = mode === "hybrid";
const season = paid && days === 28 && size === 50;
const maxCalls = season ? 700 : 120,
  maxUSD = season ? 0.49 : 0.15;
if (paid)
  assert.ok(
    process.env.OPENAI_API_KEY &&
      (season
        ? confirm === "--allow-700-calls-0.49-usd"
        : confirm === "--allow-120-calls-0.15-usd" && days === 7 && size === 5),
    "Hybrid runs require explicit opt-in and a key",
  );
const wave = [
  ...pilot,
  1,
  6,
  2,
  30,
  26,
  0,
  3,
  4,
  5,
  7,
  8,
  13,
  14,
  15,
  27,
  31,
  39,
  41,
  45,
  46,
];
const dir = paid ? ".pilot/observations" : ".pilot/observations-2e-final";
await mkdir(dir, { recursive: true, mode: 0o700 });
const tag = [mode, size, seed, days].join("-"),
  base = dir + "/" + tag;
const utc = () => new Date().toISOString().slice(0, 10),
  date = utc();
let allowance = maxCalls;
const config = paid
  ? {
      OPENAI_API_KEY: process.env.OPENAI_API_KEY,
      PHASE2_DAILY_USD: String(maxUSD),
      PHASE2_DAILY_CALLS: String(maxCalls),
      canSpend: () => date === utc(),
      trialCallCeiling: () => allowance,
    }
  : { PHASE2_DAILY_USD: "0" };
const password = (await readFile(".pilot/db-password", "utf8")).trim();
const db = await postgres(
  "postgresql://agentara:" +
    encodeURIComponent(password) +
    "@127.0.0.1:55432/valley",
  { temporary: true },
);
let s = fresh(582, seed);
const store = await openStore(
  null,
  (i) => ({ ...s.people[i], time: s.time }),
  db,
);
const pending = [],
  services = Object.create(store);
for (const k of ["buy", "renew", "restock", "pay"])
  services[k] = (...args) => {
    const q = store[k](...args);
    pending.push(q);
    return q;
  };
const open = () =>
  society(
    s,
    db,
    services,
    size === 50 ? false : wave.slice(0, size),
    config,
    paid
      ? fetch
      : () => {
          throw Error("Network disabled");
        },
  );
const bytes = async () =>
  Number(
    (
      await db.query(
        "SELECT sum(pg_total_relation_size(oid)) b FROM pg_class WHERE relnamespace=pg_my_temp_schema() AND relkind='r'",
      )
    ).rows[0].b,
  );
try {
  Object.assign(s, await store.balances(), { speed: 2 });
  let a = await open();
  if (paid) {
    const v = await control(
      db,
      {
        action: "configure",
        version: 0,
        actor: season ? "town" : "pilot",
        provider: "openai",
        model: "gpt-6-luna",
      },
      a,
    );
    assert.ok(!v.error);
  }
  if (paid)
    await writeFile(base + ".started", date, { flag: "wx", mode: 0o600 });
  let logged = 0;
  let sim = simulation(s, services, a);
  const initial = await bytes(),
    series = [],
    seasons = new Set(),
    times = [],
    plans = new Map();
  let peak = 0,
    wet = 0;
  for (let d = 1; d <= days; d++) {
    if (season) allowance = 160 + (d - 1) * 20;
    for (let k = 0; k < 1440; k++) {
      const begin = performance.now();
      sim.tick(1);
      times.push(performance.now() - begin);
      if (pending.length) await Promise.all(pending.splice(0));
      if (paid) while (a.busy) await delay(10);
      if (paid && a.overview().used >= logged + 10) {
        logged = a.overview().used;
        console.error(tag, "calls", logged, a.overview().money.committed);
      }
      if (wetOut(s.time, s.sky)) wet++;
      if (k % 30 === 0) {
        seasons.add(seasonAt(s.time, s.sky).name);
        peak = Math.max(peak, process.memoryUsage().rss);
      }
      const v = a.overview();
      for (const p of [...v.plans, ...(v.community?.trips ?? [])]) {
        const r = plans.get(p.id) ?? { at: p.at };
        r.accepted ||=
          !!p.members ||
          [
            "confirmed",
            "walking",
            "travelling",
            "met",
            "completed",
            "interrupted",
          ].includes(p.status);
        r.revised ||= p.at !== r.at || p.revision > 1;
        if (p.conversation) r.conversation = p.conversation;
        if (p.revisions) {
          r.revisions = p.revisions;
          r.latestAt = p.at;
        }
        if (
          r.status !== p.status ||
          r.metAt !== p.metAt ||
          (p.ended != null && !r.ended)
        ) {
          r.id = p.id;
          r.pair = p.pair;
          r.where = p.where;
          r.metAt = p.metAt;
          r.ended = p.ended;
          r.departed = p.departed;
          r.progress = p.progress;
          r.reason = p.reason;
          if (p.status === "missed")
            r.lastObserved = p.pair.map((i) => {
              const q = s.people[i];
              return {
                i,
                room: q.room,
                last: q.last,
                target: q.target,
                pos: q.pos,
                blocked: q.blocked,
              };
            });
          r.type = p.route ? "outing" : "pair";
        }
        r.status = p.status;
        plans.set(p.id, r);
      }
    }
    await a.save();
    const { money, attention } = a.overview();
    assert.ok(
      money.committed <= (paid ? maxUSD : 0) &&
        a.overview().used <= (paid ? maxCalls : 0),
    );
    const snap = {
      day: d,
      dbBytes: await bytes(),
      rss: process.memoryUsage().rss,
      committed: money.committed,
      attempts: a.overview().used,
      maxWait: attention.maxWait,
      stale: attention.stale,
      overlooked: attention.overlooked.length,
    };
    series.push(snap);
    console.error(tag, d, snap.attempts, snap.committed);
    if (d === 1) {
      const review = (
        await db.query(
          "SELECT actor,minute,detail FROM pilot_events WHERE actor=ANY($1::int[]) ORDER BY id",
          [pilot],
        )
      ).rows;
      await writeFile(base + ".review.json", JSON.stringify(review), {
        mode: 0o600,
      });
    }
    if (d === Math.ceil(days / 2)) {
      const check = JSON.stringify([
        s.time,
        s.wallets,
        a.overview().plans.map((p) => p.id),
      ]);
      a.stop();
      s = await store.load();
      Object.assign(s, await store.balances(), { speed: 2 });
      a = await open();
      sim = simulation(s, services, a);
      assert.equal(
        JSON.stringify([
          s.time,
          s.wallets,
          a.overview().plans.map((p) => p.id),
        ]),
        check,
      );
    }
  }
  const events = (
    await db.query(
      `SELECT actor,count(*)::int events,count(*) FILTER (WHERE detail->>'kind'='decision')::int decisions,count(*) FILTER(WHERE detail->>'progress'='interruption')::int interrupted,count(*) FILTER(WHERE detail->>'kind'='relationship')::int relationships,count(*) FILTER(WHERE detail->>'kind'='message' AND actor=(detail->>'speaker')::int)::int lines FROM pilot_events GROUP BY actor ORDER BY actor`,
    )
  ).rows;
  const calls = (
    await db.query(
      "SELECT actor,provider,model,day::text,status,count(*)::int n,count(*) FILTER(WHERE cost IS NULL)::int unknown,sum(cost)::float8 usd FROM pilot_calls GROUP BY 1,2,3,4,5 ORDER BY 1",
    )
  ).rows;
  const openings = (
    await db.query(
      `WITH firsts AS (SELECT DISTINCT ON (detail->>'conversation') actor,detail->>'text' AS words FROM pilot_events WHERE detail->>'kind'='message' AND actor=(detail->>'speaker')::int AND detail->>'conversation' IS NOT NULL ORDER BY detail->>'conversation',id) SELECT actor,count(*)::int n,count(distinct words)::int distinct_lines FROM firsts GROUP BY actor`,
    )
  ).rows;
  if (season) {
    const rows = (
      await db.query(
        "SELECT actor,minute,detail FROM pilot_events WHERE detail->>'conversation' IS NOT NULL OR detail->>'kind' IN ('proposal','plan','reflection','relationship') ORDER BY id",
      )
    ).rows;
    await writeFile(base + ".social.json", JSON.stringify(rows), {
      mode: 0o600,
    });
  }
  const p = [...plans.values()],
    count = (f) => p.filter(f).length;
  const enrolled = events.filter((e) => a.enabled.has(e.actor));
  times.sort((a, b) => a - b);
  const summary = {
    mode,
    size,
    seed,
    days,
    date,
    enrolled,
    calls,
    openings,
    series,
    dbGrowth: (await bytes()) - initial,
    peak,
    wet,
    seasons: [...seasons],
    p95: times[Math.floor(times.length * 0.95)],
    over50: times.filter((t) => t > 50).length,
    committed: a.overview().money.committed,
    attempts: a.overview().used,
    proposals: p.length,
    accepted: count((x) => x.accepted),
    countered: count((x) => x.revised),
    declined: count((x) => x.status === "declined"),
    completed: count((x) => ["completed", "met"].includes(x.status)),
    attended: count((x) => x.metAt != null),
    interrupted: count((x) => x.status === "interrupted"),
    partial: count((x) => x.status === "partial"),
    statuses: Object.fromEntries(
      [...new Set(p.map((x) => x.status))].map((status) => [
        status,
        count((x) => x.status === status),
      ]),
    ),
    missed: count((x) => x.status === "missed"),
    cancelled: count((x) => x.status === "cancelled"),
    attention: a.overview().attention,
  };
  await writeFile(base + ".plans.json", JSON.stringify(p), { mode: 0o600 });
  await writeFile(base + ".json", JSON.stringify(summary), { mode: 0o600 });
  console.log(tag, summary.proposals, summary.completed, summary.committed);
  assert.equal(enrolled.filter((e) => e.decisions).length, size);
  if (days >= 28) assert.equal(seasons.size, 4);
} finally {
  await store.close();
}
