import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { community } from "../server/community.mjs";
import { society } from "../server/society.mjs";
import { openStore } from "../server/store.mjs";
import { fresh, simulation } from "../server/simulation.mjs";
import { spots, profiles, visitorId, parties } from "../src/map.js";
import { nearPerson } from "../src/rooms.js";
import { soaking } from "../src/wonders.js";
import { schedule } from "../server/outings.mjs";

function move(s, i, key, n = 0) {
  Object.assign(s.people[i], {
    pos: [spots[key][0] + n * 0.84, spots[key][1]],
    room: null,
    path: [],
    last: key,
    trip: null,
    wait: 30,
    pose: null,
    target: key,
    at: null,
  });
}
function sandbox(t = 450) {
  const s = fresh(t, 53),
    records = [],
    m = {
      sequence: 0,
      people: profiles.map(() => ({ links: {}, bonds: {}, visits: {} })),
      dialogues: [],
    };
  for (const [n, i] of [0, 18, 19, 33].entries()) move(s, i, "plaza", n);
  const options = {
    s,
    m,
    enabled: new Set(profiles.keys()),
    now: () => Math.floor(s.time),
    record: (actor, kind, text, detail) =>
      records.push({ actor, kind, text, detail }),
    local: () => false,
    allowed: () => true,
    occupied: () => false,
    canHear: (i, j) => nearPerson(s.people[i], s.people[j], 3),
    paired: () => false,
    visiting: () => [s],
    travelers: true,
    vet: async () => null,
  };
  return { s, m, options, records, c: community(options) };
}
test("private letters require custody, doorstep delivery and a later read, including corrections", () => {
  const { s, c, records } = sandbox();
  const x = c.write(0, {
    kind: "letter",
    via: 18,
    to: 19,
    text: "My notebook is red.",
  });
  c.deliver(x);
  assert.equal(x.carrier, undefined);
  c.carry(x, 18, true);
  c.deliver(x);
  assert.equal(x.carrier, 18);
  assert.equal(x.delivered, undefined);
  assert.ok(!JSON.stringify(c.view(18)).includes("notebook"));
  assert.ok(!JSON.stringify(c.view(19)).includes("notebook"));
  move(s, 18, profiles[19].home);
  c.deliver(x);
  assert.equal(x.delivered, 450);
  assert.deepEqual(x.read, {});
  move(s, 19, profiles[19].home);
  s.time++;
  c.deliver(x);
  c.deliver(x);
  assert.equal(
    records.filter((e) => e.actor === 19 && e.text.includes("notebook")).length,
    1,
  );
  assert.ok(
    !records.some((e) => e.actor === 18 && e.text.includes("notebook")),
  );
  s.time += 100;
  move(s, 19, "plaza", 1);
  assert.ok(
    !c.write(19, {
      kind: "letter",
      to: 0,
      text: "false change",
      correction: x.id,
    }),
  );
  const y = c.write(0, {
    kind: "letter",
    to: 19,
    text: "Blue instead",
    correction: x.id,
  });
  assert.equal(y.correction, x.id);
});
test("word travels only through its messenger, and the board and conversation indicators require proximity", async () => {
  const { s, m, c, records } = sandbox();
  const x = c.write(0, {
    kind: "relay",
    via: 18,
    to: 19,
    text: "My scarf was lost.",
  });
  c.carry(x, 18, true);
  s.people[19].room = "coffee";
  const action = { kind: "retell", id: x.id, text: "They misplaced a scarf." };
  await c.decide(18, action, () => true);
  assert.equal(x.delivered, undefined);
  s.people[19].room = null;
  await c.decide(18, action, () => true);
  assert.equal(x.retelling, action.text);
  assert.notEqual(x.text, x.retelling);
  assert.ok(
    records.some(
      (e) =>
        e.actor === 19 &&
        e.text.includes("Via") &&
        e.text.includes("misplaced"),
    ),
  );
  const note = c.write(33, { kind: "notice", text: "A lost glove." });
  move(s, visitorId, "plaza");
  s.inside = true;
  m.dialogues = [{ pair: [0, 18], count: 2, said: ["private"] }];
  assert.equal(c.visible(s).speaking.length, 1);
  assert.equal(c.visible(s).notices.length, 1);
  assert.doesNotMatch(JSON.stringify(c.visible(s)), /scarf|private/);
  s.people[visitorId].room = "coffee";
  assert.equal(c.visible(s).speaking.length, 0);
  assert.deepEqual(c.visible(s).notices, []);
  c.step();
  assert.ok(note.read[0]);
  s.time += 100;
  const missed = c.write(0, {
    kind: "relay",
    via: 18,
    to: 19,
    text: "Another report",
  });
  s.time += 1440;
  c.step();
  assert.equal(missed.status, "forgotten");
});
test("same-day paid custody requires recipient consent, is idempotent and expires", () => {
  const { s, c, m } = sandbox();
  assert.equal(c.offer(0, 18), undefined);
  const receipt = { id: "receipt1", actor: 0, place: "bakery", minute: s.time };
  c.receipt(receipt);
  c.receipt(receipt);
  const f = c.offer(0, 18);
  assert.ok(f);
  assert.equal(c.offer(0, 19), undefined);
  move(s, 18, "park");
  assert.ok(!c.acknowledge(f, 18, true));
  move(s, 18, "plaza", 1);
  assert.ok(!c.acknowledge(f, 19, true));
  assert.equal(c.acknowledge(f, 18, true), true);
  assert.ok(!c.acknowledge(f, 18, true));
  c.receipt(receipt);
  assert.equal(c.state.items.length, 1);
  assert.equal(c.state.items[0].owner, 18);
  assert.equal(m.people[18].bonds[0].evidence.length, 1);
  s.time += 1440;
  c.step();
  assert.equal(c.state.items.length, 0);
});
test("simultaneous invitations, counters, required and optional holds cannot double book", () => {
  const { s, c } = sandbox(),
    a = c.calendar;
  const p = a.propose(0, [18, 19], [33], ["park", "plaza"], 650);
  const q = a.propose(33, [19], [], ["park"], 660);
  assert.ok(p && q);
  assert.ok(a.respond(p, 19, "accept", 1));
  assert.ok(a.respond(q, 19, "accept", 1));
  assert.equal(q.status, "declined");
  assert.ok(a.respond(p, 18, "counter", 1, 720));
  assert.equal(p.revision, 2);
  assert.ok(!a.respond(p, 0, "accept", 1));
  assert.ok(!p.answers[19]);
  assert.ok(a.respond(p, 0, "accept", 2));
  assert.ok(a.respond(p, 19, "accept", 2));
  s.time = p.deadline;
  a.step();
  assert.equal(p.status, "confirmed");
  assert.deepEqual(p.members, [0, 18, 19]);
  assert.ok(!a.respond(p, 33, "accept", 2));
  assert.ok(a.respond(p, 0, "withdraw", 2));
  assert.equal(p.status, "cancelled");
  assert.ok(!a.active(18));
});
test("visitor invitation is private, requires explicit confirmation, and never moves the visitor", () => {
  const { s, c } = sandbox();
  s.inside = true;
  s.chat = 0;
  move(s, visitorId, "plaza", 1);
  const p = c.invite(0, s, c.later(0, s));
  assert.ok(p);
  assert.equal(p.consent, undefined);
  const other = { ...s, guest: { id: 7 } };
  assert.equal(c.visible(other).appointment, undefined);
  assert.ok(c.appointment(other, { id: p.id, reply: "accept", revision: 1 }));
  const before = structuredClone(s.people[visitorId]);
  assert.equal(
    c.appointment(s, { id: p.id, reply: "later", revision: 1 }),
    undefined,
  );
  assert.equal(p.revision, 2);
  assert.ok(c.appointment(s, { id: p.id, reply: "accept", revision: 1 }));
  assert.equal(
    c.appointment(s, { id: p.id, reply: "accept", revision: 2 }),
    undefined,
  );
  assert.equal(p.status, "confirmed");
  assert.deepEqual(s.people[visitorId], before);
  move(s, visitorId, "park");
  // They wait forty minutes before giving up on you.
  for (const late of [1, 16, 39]) {
    s.time = p.at + late;
    c.step();
    assert.equal(p.status, "meeting");
  }
  s.time = p.at + 42;
  c.step();
  assert.equal(p.status, "missed");
});
test("cable departure needs real boarding, reserves different seats and survives reload", () => {
  const { s, c, options } = sandbox(4650);
  move(s, 16, "plaza");
  move(s, 28, "plaza", 1);
  const p = c.calendar.propose(16, [28], [], ["cablecar", "cabletop"], 4900);
  assert.ok(p);
  c.calendar.respond(p, 28, "accept", 1);
  s.sky = { weather: "clear" };
  s.time = 4900;
  s.lift = 1;
  move(s, 16, "cablecar");
  move(s, 28, "cablecar", 1);
  c.step();
  assert.equal(p.status, "walking");
  c.calendar.ride(16);
  assert.equal(s.people[16].room, "cable");
  assert.notEqual(s.people[16].gear.bench, s.people[28].gear.bench);
  const copy = community({ ...options, m: structuredClone(options.m) });
  s.lift = 95;
  s.time += 47;
  for (const i of [16, 28]) {
    copy.calendar.ride(i);
    assert.equal(s.people[i].last, "cabletop");
    assert.equal(s.people[i].room, null);
  }
  copy.step();
  assert.equal(copy.state.trips[0].actual.length, 2);
});
test("weather, schedules and missing arrivals never manufacture successful travel", () => {
  const { s, c } = sandbox();
  assert.equal(schedule(s, [16, 32], ["trailhead", "summit"], 600), undefined);
  const p = c.calendar.propose(0, [18], [], ["park", "plaza"], 650);
  c.calendar.respond(p, 18, "accept", 1);
  s.sky = { weather: "rain" };
  s.time = p.start;
  c.step();
  assert.equal(p.shelter, "library");
  assert.deepEqual(p.actual, []);
  s.time = p.until + 5;
  c.step();
  assert.notEqual(p.status, "completed");
});
test("each ferry party gets only local advice and remembers it on its next visit, with a disabled path", () => {
  const { s, m, c, options } = sandbox();
  m.people[0].visits.park = 425;
  for (const party of parties) {
    const i = party.members[0];
    move(s, i, "plaza", 1);
    s.people[i].until = 1000;
    s.people[i].seen = [];
    assert.equal(c.advice(i, ["park", "pier"]), "park");
    move(s, i, "pier");
    s.people[i].until += 1440;
    assert.equal(c.advice(i, ["park"]), "park");
    assert.equal(c.state.visits[parties.indexOf(party)].choice.fromVisit, 1);
  }
  assert.equal(Object.keys(c.state.visits).length, 6);
  assert.equal(
    community({ ...options, travelers: false }).advice(51, ["park"]),
    undefined,
  );
});

test("Kenji and Kofi revise a plan, actually reach the lookout across a database restart and recall it the next day", async (t) => {
  const db = new PGlite();
  let s = fresh(5165, 929);
  const store = await openStore(
    null,
    (i) => ({ ...s.people[i], time: s.time }),
    db,
  );
  t.after(() => store.close());
  Object.assign(s, await store.balances(), {
    speed: 1,
    sky: { weather: "clear" },
  });
  for (const [n, i] of [16, 32].entries()) move(s, i, "plaza", n);
  const pending = [],
    services = Object.create(store);
  for (const k of ["buy", "renew", "restock", "pay"])
    services[k] = (...args) => {
      const promise = store[k](...args);
      pending.push(promise);
      return promise;
    };
  const load = () => society(s, db, services, false, {});
  let live = await load();
  await live.save();
  live.stop();
  const {
    rows: [{ minds: m }],
  } = await db.query("SELECT minds FROM pilot_state");
  const c = community({
    ...sandbox().options,
    s,
    m,
    now: () => Math.floor(s.time),
    canHear: (i, j) => nearPerson(s.people[i], s.people[j], 3),
  });
  const p = c.calendar.propose(16, [32], [], ["trailhead", "lookout"], 5260);
  assert.ok(p);
  assert.ok(c.calendar.respond(p, 32, "counter", 1, 5280));
  assert.ok(c.calendar.respond(p, 16, "accept", 2));
  assert.equal(p.status, "confirmed");
  await db.query("UPDATE pilot_state SET minds=$1", [m]);
  live = await load();
  let sim = simulation(s, services, live),
    reopened = false;
  while (s.time < 5700) {
    sim.tick(1);
    await Promise.all(pending.splice(0));
    const trip = live.overview().community.trips[0];
    if (!reopened && trip.status === "walking" && s.people[16].trip) {
      await live.save();
      live.stop();
      s = await store.load();
      Object.assign(s, await store.balances(), { speed: 1 });
      live = await load();
      sim = simulation(s, services, live);
      reopened = true;
    }
    if (trip.ended != null) break;
  }
  const trip = live.overview().community.trips[0];
  assert.equal(reopened, true, JSON.stringify(trip));
  assert.deepEqual(
    trip.actual.map((e) => e.place),
    ["trailhead", "lookout"],
    JSON.stringify(trip),
  );
  assert.equal(trip.status, "completed", JSON.stringify(trip));
  while (s.time < 5790) {
    sim.tick(1);
    await Promise.all(pending.splice(0));
  }
  await live.save();
  for (const i of [16, 32]) {
    assert.ok(
      live
        .inspect(i)
        .journal.evidence.some(
          (e) => e.plan === p.id && e.kind === "attendance",
        ),
    );
    assert.equal(
      live
        .inspect(i)
        .relationships.find((e) => e.other === (i === 16 ? 32 : 16))
        .evidence.filter((e) => e.kind === "meeting" && e.id === p.id).length,
      1,
    );
  }
  move(s, 16, "spring");
  live.arrived(16, "spring");
  assert.ok(soaking(s.people[16]));
});

test("social acts share the leisure turn, reject unsafe or stale output and never infer agreement from text", async () => {
  const { options, s, c } = sandbox();
  const act = { kind: "notice", text: "A glove at the square." };
  await community({ ...options, vet: async () => "withheld" }).decide(
    0,
    act,
    () => true,
  );
  await c.decide(0, act, () => false);
  assert.equal(c.state.messages.length, 0);
  await c.decide(0, act, () => true);
  assert.equal(c.state.messages.length, 1);
  await c.decide(
    0,
    {
      kind: "propose",
      required: [18, 19],
      route: ["park", "not-a-place"],
      at: 700,
    },
    () => true,
  );
  assert.equal(c.state.trips.length, 0);
  await c.decide(
    0,
    { kind: "propose", required: [18, 19], route: ["park", "plaza"], at: 700 },
    () => true,
  );
  const p = c.state.trips[0];
  assert.equal(c.view(18).trips[0].id, p.id);
  assert.equal(p.status, "inviting");
  s.time = p.deadline;
  c.step();
  assert.equal(p.status, "expired");
  assert.ok(!c.calendar.active(0));
});
test("model-backed resident publishes only a checked notice from the square, visible there and nowhere else", async (t) => {
  const { control } = await import("../server/control.mjs");
  const { screening, cleared } = await import("./helpers.mjs");
  const db = new PGlite();
  t.after(() => db.close());
  const s = fresh(1150, 33);
  s.wallets = s.people.map(() => 10000);
  move(s, 0, "plaza");
  let checks = 0,
    received;
  const a = await society(
    s,
    db,
    {},
    false,
    { OPENAI_API_KEY: "fixture", PHASE2_DAILY_USD: "1" },
    async (url, q) => {
      if (screening(q)) {
        checks++;
        return cleared;
      }
      received = JSON.parse(JSON.parse(q.body).messages.at(-1).content);
      return {
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  place: "FREE",
                  minutes: 30,
                  social: {
                    kind: "notice",
                    text: "Has anyone seen a green scarf?",
                  },
                }),
              },
            },
          ],
          usage: { prompt_tokens: 100, completion_tokens: 20 },
        }),
      };
    },
  );
  await control(
    db,
    {
      action: "configure",
      actor: 0,
      version: 0,
      provider: "openai",
      model: "gpt-6-luna",
    },
    a,
  );
  for (let n = 0; n < 10 && !checks; n++) {
    a.step();
    for (let k = 0; k < 300 && a.busy; k++)
      await new Promise((r) => setTimeout(r, 5));
    s.time++;
  }
  assert.ok(received?.community?.board);
  assert.equal(checks, 1);
  s.inside = true;
  move(s, visitorId, "plaza", 1);
  assert.ok(a.visible(s).notices.some((x) => x.text.includes("green scarf")));
  move(s, visitorId, "park");
  assert.deepEqual(a.visible(s).notices, []);
  assert.doesNotMatch(JSON.stringify(s), /green scarf/);
});

test("three residents regroup on foot and all return before the plan is complete", () => {
  const { s, c } = sandbox();
  s.speed = 1;
  s.sky = { weather: "clear" };
  const p = c.calendar.propose(0, [18, 19], [], ["park", "plaza"], 720);
  assert.ok(p);
  for (const i of [18, 19]) assert.ok(c.calendar.respond(p, i, "accept", 1));
  const sim = simulation(
    s,
    {},
    {
      step: c.step,
      waitForPartner: c.calendar.wait,
      commitment: c.calendar.target,
      ride: c.calendar.ride,
      schoolClosed: () => false,
    },
  );
  while (s.time < 1100 && p.ended == null) sim.tick(0.5);
  assert.equal(p.status, "completed", JSON.stringify(p));
  assert.deepEqual(
    p.actual.map((e) => e.place),
    ["park", "plaza"],
  );
  for (const i of p.members) assert.equal(s.people[i].room, profiles[i].home);
});
