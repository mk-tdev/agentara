import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { spots, distance } from "../src/map.js";
import { fresh, simulation } from "../server/simulation.mjs";
import { society } from "../server/society.mjs";
import { openStore } from "../server/store.mjs";
import { control } from "../server/control.mjs";
import { prepareTravel, fits, departure } from "../server/commitments.mjs";
import { journey } from "../server/movement.mjs";

function place(q, key, x = 0) {
  Object.assign(q, {
    last: key,
    target: key,
    pos: [spots[key][0] + x, spots[key][1]],
    path: [],
    room: null,
    pose: null,
    trip: null,
    wait: 100,
    station: null,
  });
}
async function fixture(t) {
  const db = new PGlite();
  let s = fresh(950, 123);
  const store = await openStore(
    null,
    (i) => ({ ...s.people[i], time: s.time }),
    db,
  );
  t.after(() => store.close());
  Object.assign(s, await store.balances(), {
    speed: 2,
    sky: { weather: "clear" },
  });
  const open = () =>
    society(s, db, store, false, { PHASE2_DAILY_USD: "0" }, () =>
      assert.fail("unexpected request"),
    );
  const a = await open();
  const plan = {
    id: 8001,
    status: "confirmed",
    pair: [0, 18],
    where: "park",
    at: 1050,
    activity: "meet",
  };
  a.overview().plans.push(plan);
  return {
    db,
    store,
    s,
    a,
    plan,
    async reopen() {
      await a.save();
      a.stop();
      s = await store.load();
      return { s, a: await open() };
    },
  };
}
test("future appointments filter discretionary trips and redirect a journey without moving the resident", () => {
  const s = fresh(950, 55),
    p = { at: 1050, where: "park", status: "confirmed", id: 42 };
  const q = s.people[0];
  place(q, "pitch");
  assert.equal(fits(s, p, 0, "falls"), false);
  assert.ok(fits(s, p, 0, "park"));
  assert.ok(departure(s, p, 0) < p.at - 70);
  journey(q, null, spots.falls);
  q.target = "falls";
  const pos = q.pos.slice(),
    events = [];
  const go = (busy) =>
    prepareTravel(
      s,
      p,
      0,
      950,
      () => busy,
      (...args) => events.push(args),
    );
  assert.equal(go(true), undefined);
  assert.ok(q.trip);
  assert.equal(go(false), "park");
  assert.equal(q.trip, null);
  assert.equal(q.last, "");
  assert.deepEqual(q.pos, pos);
  assert.equal(p.progress[0].redirect, "falls");
  assert.equal(p.progress[0].arrived, undefined);
  go(false);
  assert.equal(events.filter((e) => e[2].startsWith("Set out")).length, 1);
  assert.ok(events.every((e) => e[3].private));
  const teacher = s.people[16];
  place(teacher, "pitch");
  assert.equal(
    prepareTravel(
      s,
      p,
      16,
      950,
      () => false,
      () => {},
    ),
    undefined,
  );
  assert.equal(p.departed[16], undefined);
});
test("a diverted walk resumes after a save and only physical attendance counts", async (t) => {
  const f = await fixture(t);
  const q = f.s.people[0];
  place(q, "pitch");
  place(f.s.people[18], "park", 1);
  journey(q, null, spots.falls);
  q.target = "falls";
  const sim = simulation(f.s, f.store, f.a);
  sim.tick(1);
  assert.equal(q.target, "park");
  assert.ok(q.trip);
  assert.ok(distance(q.pos, spots.pitch) < 4);
  assert.equal(f.plan.metAt, undefined);
  const { s, a } = await f.reopen(),
    next = simulation(s, f.store, a);
  const plan = a.overview().plans.find((p) => p.id === 8001);
  assert.deepEqual(plan.progress, f.plan.progress);
  assert.equal(plan.departed[0], 951);
  for (let k = 0; k < 125 && plan.ended == null; k++) next.tick(1);
  assert.equal(plan.status, "met");
  assert.ok(plan.metAt >= plan.at - 5 && plan.metAt <= plan.at + 24);
  assert.ok(plan.progress[0].arrived <= plan.metAt);
  assert.equal(a.overview().people[0].bonds[18].lastMeeting.outcome, "met");
  assert.equal(a.overview().used, 0);
  await a.save();
  const rows = (
    await f.db.query(
      "SELECT detail FROM pilot_events WHERE detail->>'plan'='8001'",
    )
  ).rows;
  assert.equal(rows.filter((e) => e.detail.attendance).length, 2);
  assert.ok(
    (await control(f.db, { action: "export" }, a)).metrics.attended > 0,
  );
});
test("the resident who waited learns only their own experience and the late traveller adapts", async (t) => {
  const { s, a, plan, db } = await fixture(t);
  place(s.people[0], "park");
  place(s.people[18], "pitch");
  const original = a.overview().people[0].bonds[18]?.trust;
  s.time = 1048;
  a.step();
  assert.equal(plan.status, "travelling");
  s.time = 1075;
  a.step();
  assert.equal(plan.status, "missed");
  assert.equal(plan.progress[0].waited, 27);
  const memory = a.overview().people[0].bonds[18];
  assert.equal(memory.trust, original);
  assert.deepEqual(memory.lastMeeting, {
    at: 1050,
    place: spots.park[2],
    waited: 27,
    outcome: "waited without meeting",
  });
  assert.equal(
    a.overview().people[18].bonds[0].lastMeeting.outcome,
    "did not meet",
  );
  await a.save();
  const report = await control(db, { action: "export" }, a);
  assert.equal(report.metrics.missed, 1);
  assert.equal(report.metrics.attended, 0);
  const next = {
    id: 8002,
    pair: [0, 18],
    at: 1200,
    where: "park",
    status: "confirmed",
  };
  a.overview().plans.unshift(next);
  s.time++;
  a.step();
  assert.equal(next.margin[18], 8);
  assert.equal(next.margin[0], 0);
});
test("a local invitation cannot move a resident into a shift when the other person is free", async (t) => {
  const { s, a, plan } = await fixture(t);
  s.time = 13930;
  Object.assign(plan, {
    pair: [37, 48],
    sent: s.time - 2,
    where: "plaza",
    at: 14030,
    status: "invited",
  });
  place(s.people[37], "plaza");
  place(s.people[48], "plaza", 1);
  a.step();
  assert.equal(plan.status, "declined");
  assert.equal(plan.at, 14030);
  assert.equal(plan.metAt, undefined);
});
