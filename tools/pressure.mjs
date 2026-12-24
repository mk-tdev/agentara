// Disposable PostgreSQL only. Synthetic traffic stays outside the observation runs.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import { postgres } from "../server/postgres.mjs";
import { openStore } from "../server/store.mjs";
import { society } from "../server/society.mjs";
import { fresh, simulation } from "../server/simulation.mjs";
import { rooms, counter } from "../src/rooms.js";
import { visitorId } from "../src/map.js";
const url = process.env.PHASE2_TEST_DATABASE_URL;
assert.match(
  url ?? "",
  /^postgresql:\/\/agentara:[^@]*@127\.0\.0\.1:55432\/check_[0-9a-f]{20}$/,
);
const db = await postgres(url);
const s = fresh(582, 4267);
const till = rooms.coffee.stations.find(({ pos }) =>
  counter({ room: "coffee", pos }, "coffee"),
).pos;
const store = await openStore(
  null,
  (i) =>
    i === visitorId
      ? { room: "coffee", pos: till, time: s.time }
      : { ...s.people[i], time: s.time },
  db,
);
try {
  Object.assign(s, await store.balances(), { speed: 2 });
  const a = await society(s, db, store, false, { PHASE2_DAILY_USD: "0" });
  const sim = simulation(s, store, a);
  const started = performance.now(),
    jobs = [],
    latencies = {},
    orders = [],
    accepted = new Set();
  function track(kind, work) {
    const t = performance.now();
    const job = work().then(() => {
      (latencies[kind] ??= []).push(performance.now() - t);
    });
    jobs.push(job);
    job.catch(() => {});
  }
  for (let k = 0; k < 600; k++) {
    await wait(Math.max(0, started + 100 * k - performance.now()));
    sim.tick(1);
    const batch = a
      .overview()
      .plans.filter((p) => p.status === "confirmed" && !accepted.has(p.id));
    for (const p of batch) accepted.add(p.id);
    track("journal", () =>
      db.transaction((tx) =>
        tx.query(
          `INSERT INTO pilot_events(actor,minute,detail) SELECT (i+$1::int)%50,$2,jsonb_build_object('kind','capacity','seq',i+$1::int) FROM generate_series(0,9) i`,
          [k * 10, Math.floor(s.time)],
        ),
      ),
    );
    if (batch.length || k % 50 === 0) track("checkpoint", () => a.save());
    if (k % 60 === 0) {
      const key = randomUUID();
      orders.push(key);
      for (let i = 0; i < 2; i++)
        track("order", async () => {
          const result = await store.buy(visitorId, key);
          assert.ok(!result.error || /out of lattes/i.test(result.error));
        });
    }
  }
  await wait(Math.max(0, started + 60000 - performance.now()));
  await Promise.all(jobs);
  await a.save();
  const drain = performance.now() - started - 60000;
  const {
    rows: [r],
  } = await db.query(
    `SELECT count(*)::int n,count(distinct detail->>'seq')::int unique_entries FROM pilot_events WHERE detail->>'kind'='capacity'`,
  );
  assert.equal(r.n, 6000);
  assert.equal(r.unique_entries, 6000);
  const sales = (await db.query("SELECT id,price FROM sales WHERE buyer=0"))
    .rows;
  assert.ok(sales.length > 0 && sales.length <= orders.length);
  assert.ok(sales.every((r) => orders.includes(r.id)));
  const end = await store.balances();
  assert.equal(end.wallets[visitorId], 10000 - sales.length * 450);
  assert.equal(
    end.cafe.milk,
    16 - (await db.query("select count(*)::int n from sales")).rows[0].n,
  );
  const minds = (await db.query("select minds from pilot_state where id=1"))
    .rows[0].minds;
  assert.ok(accepted.size > 0);
  const seen = new Set();
  for (const p of minds.plans.filter((p) =>
    ["travelling", "confirmed", "walking"].includes(p.status),
  )) {
    for (const i of p.pair) {
      assert.ok(!seen.has(i));
      seen.add(i);
    }
  }
  const perType = Object.fromEntries(
    Object.entries(latencies).map(([k, v]) => [
      k,
      {
        n: v.length,
        p95: v.sort((a, b) => a - b)[Math.ceil(0.95 * v.length) - 1],
      },
    ]),
  );
  console.log(
    JSON.stringify({
      entries: r.n,
      orders: sales.length,
      accepted: accepted.size,
      drain,
      perType,
    }),
  );
  assert.ok(Object.values(perType).every((x) => x.p95 < 100));
  assert.ok(drain < 30000);
} finally {
  await store.close();
}
