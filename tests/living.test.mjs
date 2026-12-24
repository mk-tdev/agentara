import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { emptyJournal, remember, assemble } from "../server/mind.mjs";
import { retrieve } from "../server/recall.mjs";
import { experience, preference, disposition } from "../server/bonds.mjs";
import { deliberate, observe, readChoice } from "../server/pursuits.mjs";
import { attention } from "../server/attention.mjs";
import { control } from "../server/control.mjs";
import { fresh, simulation } from "../server/simulation.mjs";
import { society } from "../server/society.mjs";
import { profiles, spots } from "../src/map.js";
import { routine } from "../server/routine.mjs";

test("retrieval respects witnesses before scoring and keeps disputed speech, promises and receipts distinct", () => {
  const j = emptyJournal();
  const heard = { kind: "message", speaker: 1, other: 1 };
  remember(j, 1, { ...heard, text: "I will bring the blue notebook." });
  remember(j, 2, { ...heard, text: "Actually, the blue notebook is missing." });
  remember(j, 3, {
    kind: "plan",
    other: 1,
    plan: 10,
    text: "Meet at the park.",
  });
  for (let i = 4; i < 300; i++)
    remember(j, i, { kind: "activity", text: "Arrived at the park." });
  remember(j, 301, {
    kind: "message",
    other: 2,
    speaker: 2,
    text: "private opening",
  });
  remember(j, 302, {
    kind: "visitor",
    guest: 11,
    question: "a secret",
    text: "ok",
  });
  remember(j, 303, { kind: "reflection", text: "private thought" });
  assert.ok(j.compactions > 0 && j.evidence.length <= 112);
  const restored = JSON.parse(JSON.stringify({ ...j, recent: [] }));
  const recalled = retrieve(
    restored,
    ["life", "pair-1"],
    "blue notebook",
    310,
    (_, note) => {
      assert.doesNotMatch(note, /secret|private/);
      return 0;
    },
  );
  assert.ok(recalled.length <= 6);
  assert.equal(recalled.find((x) => x.promise).correctedBy, 2);
  assert.equal(recalled.find((x) => x.correction).possibleRevisionOf, 1);
  assert.equal(recalled.find((x) => x.promise).confidence, "reported");
  assert.equal(recalled.find((x) => x.plan).confidence, "observed");
  const input = assemble(
    { instruction: () => "" },
    0,
    "visitor",
    { contacts: [] },
    restored,
    { message: "notebook" },
    12,
  );
  assert.doesNotMatch(
    JSON.stringify(input),
    /notebook is missing|private|secret/,
  );
});

test("directional evidence alters the next encounter preference once and recovers without inventing forgiveness", () => {
  const a = { bonds: {} },
    b = { bonds: {} };
  const neutral = preference(undefined, 0);
  experience(a, 1, 1, "conversation", "a", -2);
  experience(a, 1, 1, "conversation", "a", -2);
  assert.ok(preference(a.bonds[1], 1) < neutral);
  assert.equal(preference(b.bonds[0], 1), neutral);
  assert.equal(a.bonds[1].trust, -2);
  assert.equal(disposition(a.bonds[1], 1441).tension, 1);
  assert.equal(disposition(a.bonds[1], 1441).trust, -2);
  experience(a, 1, 1442, "meeting", 7, 2);
  assert.ok(preference(a.bonds[1], 1442) > neutral);
  assert.equal(disposition(a.bonds[1], 1442).tension, 0);
});

test("a self-chosen project changes the routine but never overrides rain, work, school or sleep", () => {
  const mind = {},
    events = [],
    record = (...e) => events.push(e);
  const option = {
    action: "start",
    title: "Study cloud shapes",
    why: "I want to draw them",
    target: 40,
    priority: 3,
  };
  const { key, project } = readChoice(
    JSON.stringify({ place: "park", minutes: 22, project: option }),
  );
  deliberate(16, mind, 1100, key, project, record);
  const s = fresh(1110, 25),
    person = s.people[16];
  s.wallets = profiles.map(() => 10000);
  s.sky = { weather: "clear" };
  Object.assign(person, {
    last: "plaza",
    pos: spots.plaza.slice(0, 2),
    room: null,
    pose: null,
    trip: null,
  });
  assert.equal(routine(s, 16, {}, mind.project).kind, "break");
  assert.equal(routine(s, 16, { lunch: 1080 }, mind.project).kind, "project");
  s.sky.weather = "rain";
  assert.notEqual(routine(s, 16, { lunch: 1080 }, mind.project).place, "park");
  s.time = 100;
  assert.equal(routine(s, 16, {}, mind.project).kind, "sleep");
  for (const i of [
    profiles.findIndex((a) => a.work && !a.minor),
    profiles.findIndex((a) => a.work === "school" && a.minor),
  ]) {
    assert.ok(i >= 0);
    assert.ok(
      Array.from({ length: 7 }, (_, day) => {
        s.time = 1440 * day + profiles[i].shift + 30;
        return routine(s, i, {}, mind.project).kind;
      }).includes("duty"),
    );
  }
  const watch = (t, why) => observe(16, mind, person, t, why, record);
  watch(1110);
  person.last = "park";
  for (let t = 1111; t <= 1131; t++) watch(t);
  assert.equal(mind.project.minutes, 20);
  watch(1132, "Visitor");
  watch(1500);
  assert.equal(mind.project.minutes, 20);
  deliberate(
    16,
    mind,
    1500,
    "library",
    { ...option, action: "revise", target: 60 },
    record,
  );
  assert.equal(mind.project.minutes, 20);
  assert.equal(mind.project.place, "library");
  deliberate(
    16,
    mind,
    1510,
    null,
    { action: "drop", why: "My priorities changed" },
    record,
  );
  assert.equal(mind.project.status, "abandoned");
  assert.match(JSON.stringify(events), /Visitor/);
  assert.deepEqual(readChoice("STAY 180").requested, 180);
  assert.deepEqual(readChoice('{"place":"park","minutes":"bad"}'), {});
});

test("a slow request leaves other residents eligible, with simulated queue age and per-person fallbacks", async () => {
  const ids = profiles.map((_, i) => i),
    m = { people: ids.map(() => ({})) };
  let t = 1,
    release;
  const q = attention(m, ids, () => t);
  const first = q.ready(ids.slice())[0];
  const pending = q.dispatch(
    first,
    () =>
      new Promise((r) => {
        release = r;
      }),
  );
  t += 16;
  assert.equal(q.summary().overlooked.length, 49);
  for (let i = 1; i < 50; i++) {
    const [next] = q.ready(ids.filter((j) => !q.busy(j)));
    await q.dispatch(next, async () => ({ via: "local" }));
    t++;
  }
  release({ via: "openai" });
  await pending;
  assert.equal(q.summary().fallbacks, 49);
  assert.equal(q.summary().attempts, 50);
  assert.ok(m.people.every((p) => p.attention.attempts === 1));
});

const route = {
  action: "configure",
  version: 0,
  actor: "town",
  provider: "openai",
  model: "gpt-6-luna",
};
const env = { OPENAI_API_KEY: "fixture", PHASE2_DAILY_USD: "5" };
const response = (text) => ({
  ok: true,
  json: async () => ({
    choices: [{ message: { content: text } }],
    usage: { prompt_tokens: 100, completion_tokens: 10 },
  }),
});
const dbFor = (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  return db;
};
const wait = async (a) => {
  for (let n = 0; n < 1000 && a.busy; n++)
    await new Promise((r) => setTimeout(r, 5));
  assert.equal(a.busy, false);
};

test("all 50 minds run through a local night without calling a configured provider, teleporting or spending while paused", async (t) => {
  const db = dbFor(t),
    s = fresh(1330, 104);
  s.wallets = profiles.map(() => 10000);
  let calls = 0;
  const a = await society(
    s,
    db,
    { save: async () => {} },
    false,
    env,
    async () => {
      calls++;
      return response("PASS");
    },
  );
  await control(db, route, a);
  const sim = simulation(s, {}, a);
  const before = s.people.slice(0, 50).map((p) => p.log.length);
  s.speed = 0;
  sim.command({ action: "enter" });
  Object.assign(sim.primary.me, { pose: "sleep", room: "mycabin" });
  await sim.command({ action: "sleep" });
  assert.equal(s.time, 1860);
  assert.equal(s.speed, 0);
  assert.ok(s.people.slice(0, 50).some((p, i) => p.log.length > before[i]));
  for (const i of a.enabled)
    assert.equal(a.inspect(i).ambitions.goal, profiles[i].goal);
  assert.equal(a.enabled.size, 50);
  for (let n = 0; n < 40; n++) sim.tick(0.05);
  assert.equal(s.time, 1860);
  assert.equal(calls, 0);
  assert.equal(a.overview().used, 0);
  assert.equal(a.busy, false);
});

test("resident decisions persist through reload and old journals can rebuild recall from private events", async (t) => {
  const db = dbFor(t),
    s = fresh(1110, 249);
  const store = { save: async () => {} };
  s.sky = { weather: "clear" };
  s.wallets = profiles.map(() => 10000);
  for (const [i, p] of s.people.entries())
    Object.assign(p, {
      room: null,
      trip: null,
      pose: i === 16 ? null : "sleep",
      last: "plaza",
      pos: spots.plaza.slice(0, 2),
    });
  const answer = JSON.stringify({
    place: "park",
    minutes: 25,
    project: {
      action: "start",
      title: "Notebook sketches",
      why: "Study trees",
      target: 30,
      priority: 2,
    },
  });
  const a = await society(s, db, store, false, env, async () =>
    response(answer),
  );
  await control(db, route, a);
  a.step();
  await wait(a);
  assert.equal(a.commitment(16), "park");
  const state = a.inspect(16);
  assert.equal(state.ambitions.project.minutes, 0);
  assert.doesNotMatch(JSON.stringify(state.preview), /Notebook sketches/);
  assert.equal(
    (await control(db, { action: "conversations" }, a)).distribution[0].actor,
    16,
  );
  a.localChat(16, "I promise to bring red clay", "Okay", { guest: { id: 3 } });
  a.localChat(16, "blue clay", "Hello", { guest: { id: 4 } });
  await a.save();
  a.stop();
  await db.exec(
    "UPDATE pilot_state SET minds=minds #- '{people,16,journal,evidence}'",
  );
  const b = await society(s, db, store, false, env, () => {
    throw Error("no retry");
  });
  assert.equal(b.inspect(16).ambitions.project.title, "Notebook sketches");
  assert.ok(b.inspect(16).journal.evidence.some((e) => e.promise));
  await db.exec("CREATE TABLE IF NOT EXISTS chats(resident int,guest int)");
  await b.forget(16, 3);
  assert.doesNotMatch(JSON.stringify(b.inspect(16)), /red clay/);
  assert.match(JSON.stringify(b.inspect(16)), /blue clay/);
});

test("a pending provider cannot block others, and delayed decisions never take effect after the budget runs out", async (t) => {
  const db = dbFor(t),
    s = fresh(1110, 160);
  s.wallets = profiles.map(() => 10000);
  s.sky = { weather: "clear" };
  for (const [i, p] of s.people.entries())
    Object.assign(p, {
      room: null,
      trip: null,
      pose: null,
      last: "plaza",
      pos: [i * 10, 10],
    });
  let release,
    calls = 0;
  const a = await society(
    s,
    db,
    {},
    false,
    { ...env, PHASE2_DAILY_CALLS: "6" },
    async () => {
      calls++;
      if (calls === 1)
        await new Promise((resolve) => {
          release = resolve;
        });
      if (calls === 2) throw Error("unavailable");
      return response("STAY 20");
    },
  );
  await control(db, route, a);
  a.step();
  for (let i = 0; i < 500 && calls < 5; i++)
    await new Promise((r) => setTimeout(r, 5));
  assert.equal(calls, 5);
  assert.ok(a.overview().attention.waiting > 0);
  s.time++;
  a.step();
  for (let i = 0; i < 500 && calls < 6; i++)
    await new Promise((r) => setTimeout(r, 5));
  assert.equal(calls, 6);
  s.time += 20;
  release();
  await wait(a);
  a.step();
  assert.equal(calls, 6);
  assert.equal(a.overview().money.blocked, true);
  assert.ok(a.overview().attention.stale >= 1);
  assert.ok(a.overview().attention.fallbacks >= 1);
  const ledger = await control(db, { action: "conversations" }, a);
  assert.equal(ledger.distribution.length, 6);
  assert.equal(ledger.totals.attempts, 6);
  assert.equal(a.overview().attention.waiting, 0);
});
