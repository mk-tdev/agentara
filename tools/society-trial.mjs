// No operator commands, provider keys, visitor, or access to a saved town.
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { fresh, simulation } from "../server/simulation.mjs";
import { society } from "../server/society.mjs";
import { openStore } from "../server/store.mjs";

const seed = Number(process.argv[2] ?? 4096),
  days = Number(process.argv[3] ?? 2);
assert.ok(Number.isInteger(days) && days >= 1 && days <= 28);
const db = new PGlite(),
  s = fresh(582, seed);
const store = await openStore(
  null,
  (i) => ({ ...s.people[i], time: s.time }),
  db,
);
try {
  Object.assign(s, await store.balances(), { speed: 2 });
  const pending = [],
    services = Object.create(store);
  for (const k of ["buy", "renew", "restock", "pay"])
    services[k] = (...args) => {
      const order = store[k](...args);
      pending.push(order);
      return order;
    };
  const live = await society(s, db, services, false, {}, () => {
    throw Error("Network disabled");
  });
  const sim = simulation(s, services, live);
  const pairs = new Map(),
    groups = new Map(),
    letters = new Map(),
    gifts = new Map();
  for (let t = 1; t <= days * 1440; t++) {
    sim.tick(1);
    await Promise.all(pending.splice(0));
    const { plans, community: c } = live.overview();
    for (const p of plans) {
      const row = pairs.get(p.id) ?? { at: p.at };
      row.counter ||= p.at !== row.at;
      row.accepted ||= [
        "confirmed",
        "walking",
        "travelling",
        "met",
        "completed",
        "interrupted",
      ].includes(p.status);
      row.status = p.status;
      pairs.set(p.id, row);
    }
    for (const p of c.trips) {
      const row = groups.get(p.id) ?? {};
      row.counter = p.revision > 1;
      row.accepted ||= !!p.members;
      row.status = p.status;
      groups.set(p.id, row);
    }
    for (const x of c.messages) letters.set(x.id, x);
    for (const f of c.favors) gifts.set(f.id, f);
    if (t % 1440 === 0) await live.save();
  }
  function counts(map) {
    const list = Array.from(map.values()),
      count = (f) => list.filter(f).length;
    return {
      proposals: list.length,
      refusals: count((p) => p.status === "declined"),
      counteroffers: count((p) => p.counter),
      accepted: count((p) => p.accepted),
      completed: count((p) => ["completed", "met"].includes(p.status)),
      partial: count((p) => ["partial", "interrupted"].includes(p.status)),
    };
  }
  const {
    rows: [stats],
  } = await db.query(
    "SELECT count(distinct actor)::int residents FROM pilot_events WHERE detail->>'kind'='decision'",
  );
  assert.equal(live.overview().used, 0);
  assert.equal(stats.residents, 50);
  const delivery = Object.fromEntries(
    ["letter", "notice", "relay"].map((kind) => {
      const notes = [...letters.values()].filter((x) => x.medium === kind);
      return [
        kind,
        {
          created: notes.length,
          delivered: notes.filter((x) => x.delivered != null).length,
          readByOthers: notes.reduce(
            (n, x) =>
              n +
              Object.keys(x.read).filter((i) => Number(i) !== x.author).length,
            0,
          ),
        },
      ];
    }),
  );
  console.log(
    JSON.stringify({
      seed,
      days,
      ...stats,
      pairs: counts(pairs),
      groups: counts(groups),
      delivery,
      offered: gifts.size,
      received: [...gifts.values()].filter((f) => f.status === "received")
        .length,
      parties: Object.keys(live.overview().community.visits).length,
      calls: live.overview().used,
    }),
  );
} finally {
  await store.close();
}
