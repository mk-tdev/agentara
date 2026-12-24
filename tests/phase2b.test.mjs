import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { society } from "../server/society.mjs";
import { fresh, simulation } from "../server/simulation.mjs";
import { retrieve, archivedSpeech } from "../server/recall.mjs";
import { experience } from "../server/bonds.mjs";
import { deliberate, milestone, observe } from "../server/pursuits.mjs";
import { remember, emptyJournal, assemble } from "../server/mind.mjs";
import { initialize, checkpoint } from "../server/control.mjs";
import { openStore } from "../server/store.mjs";
import { profiles, spots } from "../src/map.js";
import { upcoming } from "../src/almanac.js";
import { gateway } from "../server/models.mjs";

test("only physical returns and actual purchases can satisfy project milestones", () => {
  const mind = {},
    events = [],
    record = (...e) => events.push(e);
  deliberate(
    0,
    mind,
    4,
    "park",
    {
      action: "start",
      title: "Practice",
      why: "Learn",
      target: 20,
      priority: 2,
      days: 2,
    },
    record,
  );
  const person = { last: "park" };
  for (let n = 5; n <= 25; n++) observe(0, mind, person, n, null, record);
  const p = mind.project;
  assert.equal(p.minutes, 20);
  assert.equal(p.status, "active");
  milestone(0, mind, "park", 200, "arrival", record);
  milestone(0, mind, "coffee", 201, "purchase", record);
  assert.equal(p.purchases, 0);
  assert.deepEqual(p.days, [0]);
  milestone(0, mind, "park", 1441, "arrival", record);
  assert.equal(p.status, "complete");
  assert.equal(events.filter((e) => e[3].progress === "complete").length, 1);
});

test("full archive recalls an evicted promise with its correction, never another audience", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await initialize(db);
  const j = emptyJournal(),
    events = [];
  function add(actor, detail) {
    const minute = events.length;
    events.push({ actor, minute, detail });
    if (actor === 0) remember(j, minute, detail);
  }
  const pair = { kind: "message", other: 1, speaker: 1 };
  add(0, { ...pair, text: "I promise to bring the blue notebook." });
  add(0, { ...pair, text: "Actually, the blue notebook is missing." });
  add(0, { ...pair, other: 2, text: "private notebook" });
  add(2, { ...pair, text: "private notebook" });
  add(0, { ...pair, thread: "abc", text: "private group notebook" });
  add(0, {
    kind: "visitor",
    guest: 9,
    question: "private notebook",
    text: "ok",
  });
  for (let n = 0; n < 185; n++)
    add(0, { ...pair, text: "I will check on tree " + n });
  assert.ok(!j.evidence.some((e) => e.note.includes("blue notebook")));
  await checkpoint(db, {}, {}, events);
  const past = await archivedSpeech(
    db,
    0,
    "pair-1",
    "Where is the blue notebook?",
  );
  assert.doesNotMatch(JSON.stringify(past), /private/);
  const preview = assemble(
    { instruction: () => "" },
    0,
    "reply",
    { contacts: [] },
    j,
    { heard: "the blue notebook" },
    1,
    past,
  );
  const e = preview.input.memory.evidence;
  assert.ok(e.some((x) => x.promise && x.correctedBy));
  assert.ok(e.some((x) => x.correction && x.possibleRevisionOf));
  assert.doesNotMatch(JSON.stringify(preview), /private/);
  assert.equal(
    (await archivedSpeech(db, 0, "visitor-10", "notebook")).length,
    0,
  );
  assert.equal(
    (await archivedSpeech(db, 0, "visitor-9", "notebook")).length,
    1,
  );
  assert.equal((await archivedSpeech(db, 0, "group", "notebook")).length, 1);
});

test("ambiguous corrections stay unresolved and private content never reaches a similarity scorer", (t) => {
  const j = emptyJournal();
  for (const text of [
    "The red bicycle is here",
    "The red bicycle is ready",
    "Actually, the red bicycle is gone",
  ])
    remember(j, j.count, { kind: "message", speaker: 1, other: 1, text });
  assert.equal(j.evidence[0].possibleRevisionOf, undefined);
  remember(j, 3, {
    kind: "visitor",
    guest: 2,
    question: "private",
    text: "ok",
  });
  for (let i = 4; i < 80; i++)
    remember(j, i, { kind: "activity", text: "Trip number " + i });
  function score(query, note) {
    assert.doesNotMatch(note, /private/);
    return note.includes("bicycle") ? 1 : 0;
  }
  for (const similarity of [undefined, score]) {
    const start = performance.now();
    let matches = 0;
    for (let n = 0; n < 150; n++) {
      const result = retrieve(
        j,
        ["pair-1", "life"],
        "Where is the bicycle?",
        100,
        similarity,
      );
      matches += Number(result.some((r) => r.correction));
      assert.ok(result.length <= 6);
    }
    t.diagnostic(
      (similarity ? "Optional local scorer" : "Topic search") +
        " · " +
        matches +
        "/150 · " +
        (performance.now() - start).toFixed(2) +
        " ms",
    );
    assert.equal(matches, 150);
  }
});

test("matched choices change with conflict and recovery while the other person's conversation remains private", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const base = fresh(600, 777);
  base.wallets = profiles.map(() => 10000);
  for (const [i, p] of base.people.entries())
    Object.assign(p, {
      last: "plaza",
      pos: [0, 0],
      room: null,
      trip: null,
      pose: [0, 1, 6].includes(i) ? null : "sleep",
    });
  const live = await society(base, db, { save: async () => {} }, false, {});
  await live.save();
  const before = (await db.query("select minds from pilot_state")).rows[0]
    .minds;
  async function choose(history) {
    const m = structuredClone(before),
      person = m.people[0];
    for (const [id, delta] of history.entries())
      experience(person, 1, id, "conversation", id, delta);
    await checkpoint(db, m, {}, []);
    const a = await society(structuredClone(base), db, {}, false, {});
    a.step();
    return a.overview().plans[0]?.pair;
  }
  assert.deepEqual(await choose([-2, -2, -2]), [0, 6]);
  assert.deepEqual(await choose([-2, -2, -2, 2, 2, 2, 2, 2, 2]), [0, 1]);
});

test("overnight service transactions settle at the right minute and a long jump cannot manufacture plan attendance", async (t) => {
  const db = new PGlite();
  let s = fresh(6 * 1440 + 1140, 129);
  const store = await openStore(
    null,
    (i) => ({ ...s.people[i], time: s.time }),
    db,
  );
  t.after(() => store.close());
  Object.assign(s, await store.balances());
  let a = await society(s, db, store, false, {});
  await a.save();
  a.stop();
  s = await store.load();
  a = await society(s, db, store, false, {});
  const sim = simulation(s, store, a);
  sim.command({ action: "enter" });
  Object.assign(sim.primary.me, { pose: "sleep", room: "mycabin" });
  s.speed = 0;
  await sim.command({ action: "sleep" });
  assert.equal(s.time, 7 * 1440 + 420);
  await a.save();
  const {
    rows: [bill],
  } = await db.query(
    "select count(*)::int orders from (select at_minute from sales union all select at_minute from purchases) r where at_minute between 9780 and 10499",
  );
  assert.ok(bill.orders > 0);
  const jump = upcoming(s.time).find((e) => e.at - s.time > 1500);
  const plan = {
    id: 99999,
    pair: [1, 6],
    where: "plaza",
    status: "confirmed",
    at: s.time + 220,
  };
  a.overview().plans.push(plan);
  const skip = { action: "skip", key: jump.key };
  assert.match(await sim.command(skip), /confirmed/);
  await sim.command(skip);
  assert.equal(plan.status, "missed");
  assert.equal(s.time, jump.at - 20);
  assert.ok(s.wallets.every((n) => n === 10000));
  assert.equal(a.overview().used, 0);
  assert.equal(s.speed, 0);
});

test("trial spend reduces only the owner's allowance for that UTC day", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await initialize(db);
  const routes = { town: { provider: "openai", model: "gpt-6-luna" } };
  const env = {
    OPENAI_API_KEY: "mock",
    PHASE2_DAILY_USD: "5",
    PHASE2_TRIAL_DAY: new Date().toISOString().slice(0, 10),
    PHASE2_TRIAL_USD: ".5",
  };
  const a = gateway(db, routes, env, () => {
    throw Error("unexpected charge");
  });
  await db.query("insert into pilot_spend(day,usd) values($1,4.4999999)", [
    env.PHASE2_TRIAL_DAY,
  ]);
  await a.loadUsage();
  assert.equal(a.money.trial, 0.5);
  assert.equal((await a.ask(1, "", {})).reason, "Daily budget");
  assert.equal(a.used, 0);
  assert.equal(
    gateway(db, routes, { ...env, guestWorld: true }).money.trial,
    0,
  );
  assert.equal(
    gateway(db, routes, { ...env, PHASE2_TRIAL_DAY: "2000-01-01" }).money.trial,
    0,
  );
});
