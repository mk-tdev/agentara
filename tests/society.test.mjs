import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { society } from "../server/society.mjs";
import { control, policy } from "../server/control.mjs";
import { gateway, completion } from "../server/models.mjs";
import { openStore } from "../server/store.mjs";
import { fresh, simulation } from "../server/simulation.mjs";
import { spots, profiles } from "../src/map.js";
import { routeFor } from "../src/pilot.js";
import { postgres } from "../server/postgres.mjs";
import { screening, cleared } from "./helpers.mjs";

const testing = process.env.PHASE2_TEST_DATABASE_URL;
const connect = () => (testing ? postgres(testing) : new PGlite());
const [coach, student] = [16, 32];
function meet(s, where = "pitch") {
  for (const i of [coach, student]) {
    Object.assign(s.people[i], {
      pos: spots[where].slice(0, 2),
      room: null,
      last: where,
      target: where,
      trip: null,
      path: [],
      pose: null,
      wait: 20,
    });
  }
  s.people[student].pos[0] += 0.95;
}
test("nearby speech, real arrivals, private recall, routes and restart", async (t) => {
  const db = await connect();
  if (testing) {
    await assert.rejects(postgres(testing), /already owns/);
    assert.equal(
      (await db.query("SELECT to_regclass('town') AS existing")).rows[0]
        .existing,
      null,
      "Requires a fresh test database",
    );
  }
  const store = await openStore(null, () => ({}), db);
  t.after(() => store.close());
  const s = fresh();
  Object.assign(s, await store.balances(), { sky: { weather: "clear" } });
  const a = await society(s, db, store, true, {});
  assert.deepEqual(
    [...a.enabled].map((i) => profiles[i].name.split(" ")[0]),
    ["Kenji", "Kofi", "Petra", "Mei", "Mateo"],
  );
  meet(s);
  a.step();
  const plan = a.overview().plans.find((p) => p.pair.includes(coach));
  assert.deepEqual(plan.pair, [coach, student]);
  assert.equal(plan.status, "invited");
  s.time += 2;
  a.step();
  assert.equal(plan.status, "confirmed");
  assert.equal(a.overview().people[28].memory.length, 0);
  assert.equal(a.overview().people[coach].links[student], 25);
  s.time = plan.at;
  s.people[student].room = "school";
  a.step();
  assert.equal(plan.status, "travelling");
  meet(s, plan.where);
  s.time++;
  a.step();
  assert.equal(plan.status, "walking");
  meet(s, plan.finish);
  s.time++;
  a.step();
  assert.equal(plan.status, "completed");
  assert.equal(a.overview().people[coach].links[student], 27);
  assert.equal(a.overview().people[student].links[coach], 26);
  assert.ok(!JSON.stringify(s).includes("are you free for a walk"));
  const set = (actor, version, provider, model) =>
    control(db, { action: "configure", actor, version, provider, model }, a);
  await set("town", 0, "gemini", "example");
  await set(student, 1, "anthropic", "other");
  assert.ok((await set("town", 0, "openai", "late")).error);
  assert.ok((await set("town", 2, "unknown", "bad")).error);
  await a.save();
  const loaded = await store.load();
  const b = await society(loaded, db, store, false, {});
  assert.equal(b.enabled.size, 50);
  const r = b.overview();
  assert.equal(routeFor(r.settings, student).model, "other");
  assert.equal(routeFor(r.settings, coach).model, "example");
  assert.equal(r.people[coach].links[student], 27);
  assert.equal(
    await b.chat(student, "Who did you meet yesterday?", [], async () => "no"),
    "no",
  );
  loaded.time += 1440;
  assert.match(
    await b.chat(student, "Who did you meet yesterday?", [], async () => "no"),
    /Kenji/,
  );
  const read = () => control(db, { action: "history", actor: coach }, b);
  const before = await read();
  await b.save();
  assert.deepEqual(await read(), before);
  assert.ok(before.events.some((e) => e.detail.kind === "outcome"));
  assert.ok((await control(db, { action: "history", actor: 50 }, b)).error);
  const { settings } = await policy(db);
  settings.town.prices = [1, 1, 1, 1];
  let calls = 0;
  const fake = async () => {
    calls++;
    return {
      ok: true,
      json: async () => ({ choices: [{ message: { content: "Hi" } }] }),
    };
  };
  const env = { GEMINI_API_KEY: "fake", PHASE2_DAILY_CALLS: "1" };
  assert.equal(
    (await gateway(db, settings, env, fake).ask(coach, "", {})).text,
    "Hi",
  );
  assert.equal(
    (await gateway(db, settings, env, fake).ask(coach, "", {})).reason,
    "Daily limit",
  );
  assert.equal(calls, 1);
});
test("a conversation expires on separation and a skip cannot fabricate a meeting", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const s = fresh();
  s.wallets = s.people.map(() => 0);
  const a = await society(s, db, {}, true, {});
  meet(s);
  a.step();
  const p = a.overview().plans[0];
  s.people[coach].room = "gym";
  s.time += 3;
  a.step();
  assert.equal(p.status, "expired");
  s.time += 235;
  meet(s);
  a.step();
  const second = a.overview().plans[0];
  s.time += 2;
  a.step();
  assert.equal(second.status, "confirmed");
  s.time = second.at + 25;
  a.step();
  assert.equal(second.status, "missed");
  // Only what they brought with them: family and an old friendship.
  assert.deepEqual(a.overview().people[coach].links, { 17: 45, 32: 25 });
});
test("a 50-person day uses navigation and records independent choices without any model", async (t) => {
  const db = await connect();
  const s = fresh(582 + 1440 * 2);
  const store = await openStore(
    null,
    (i) => ({ ...s.people[i], time: s.time }),
    db,
  );
  t.after(() => store.close());
  Object.assign(s, await store.balances(), {
    speed: 4,
    sky: { weather: "clear" },
  });
  const a = await society(s, db, store, false, {});
  const sim = simulation(s, store, a);
  for (let n = 0; n < 7200; n++) {
    sim.tick(0.05);
    if (n % 400 === 0) await a.save();
  }
  await a.save();
  const { rows } = await db.query(
    "SELECT count(DISTINCT actor)::int AS actors FROM pilot_events WHERE detail->>'kind'='decision'",
  );
  assert.equal(rows[0].actors, 50);
  const view = a.overview();
  assert.equal(view.ids.length, 50);
  assert.equal(view.limit, 0);
  assert.ok(view.plans.length);
  assert.ok(view.people.every((p) => p.pos.every(Number.isFinite)));
  assert.ok(view.plans.every((p) => p.pair.every((i) => i < 50)));
  const met = view.plans.filter((p) =>
    ["completed", "walking", "interrupted"].includes(p.status),
  ).length;
  t.diagnostic(
    view.plans.length +
      " invitations, " +
      met +
      " verified encounters, " +
      view.plans.filter((p) => p.status === "completed").length +
      " completed walks",
  );
  assert.ok(met > 0);
});

test("all four adapters use their own request format and keep keys out of the body", async () => {
  for (const [provider, host] of Object.entries({
    openai: "api.openai.com",
    anthropic: "api.anthropic.com",
    gemini: "generativelanguage.googleapis.com",
    ollama: "ollama.com",
  })) {
    let request;
    const response = await completion(
      { provider, model: "test" },
      "key-sentinel",
      "system",
      { name: "Mei" },
      async (url, options) => {
        request = { url, options };
        const item = { content: "Test response" };
        return {
          ok: true,
          json: async () =>
            provider === "anthropic"
              ? { content: [{ type: "text", text: item.content }] }
              : provider === "ollama"
                ? { message: item }
                : { choices: [{ message: item }] },
        };
      },
    );
    assert.equal(new URL(request.url).hostname, host);
    assert.equal(response, "Test response");
    assert.ok(!request.options.body.includes("key-sentinel"));
    assert.equal(JSON.parse(request.options.body).model, "test");
    assert.equal(
      provider === "anthropic"
        ? request.options.headers["x-api-key"]
        : request.options.headers.Authorization,
      provider === "anthropic" ? "key-sentinel" : "Bearer key-sentinel",
    );
  }
});

test("two residents agree in their own words and remember a verified meetup across saves", async (t) => {
  const db = new PGlite();
  const store = await openStore(null, () => ({}), db);
  t.after(() => store.close());
  let s = fresh();
  Object.assign(s, await store.balances(), { sky: { weather: "clear" } });
  meet(s);
  const answers = [
    { action: "talk", say: "Good morning." },
    {
      action: "propose",
      say: "Meet at the park at six?",
      where: "park",
      day: 1,
      when: "18:00",
      activity: "meet",
      feeling: "warmer",
      friend: "yes",
    },
    {
      action: "accept",
      say: "Yes, see you there.",
      feeling: "warmer",
      friend: "yes",
    },
    { action: "end", say: "Until then." },
  ];
  const reads = [];
  const start = () =>
    society(
      s,
      db,
      store,
      true,
      { OPENAI_API_KEY: "mock", PHASE2_DAILY_CALLS: "8" },
      async (url, q) => {
        if (screening(q)) return cleared;
        reads.push(JSON.parse(JSON.parse(q.body).messages.at(-1).content));
        return {
          ok: true,
          json: async () => ({
            choices: [
              { message: { content: JSON.stringify(answers.shift()) } },
            ],
          }),
        };
      },
    );
  let a = await start();
  await control(
    db,
    {
      action: "configure",
      actor: "pilot",
      version: 0,
      provider: "openai",
      model: "gpt-6-luna",
    },
    a,
  );
  for (let n = 0; n < 4; n++) {
    a.step();
    for (let k = 0; a.busy && k < 300; k++)
      await new Promise((r) => setTimeout(r, 5));
    assert.equal(a.busy, false);
    assert.equal(a.overview().plans.length, n < 2 ? 0 : 1);
    await a.save();
    if (n === 1) {
      s = await store.load();
      Object.assign(s, await store.balances());
      a = await start();
    }
    s.time += 2;
  }
  // Old friends by biography, before a word is said in the valley.
  assert.equal(reads[2].relationship.friend, true);
  assert.equal(reads[2].said.length, 2);
  assert.equal(reads[2].offer.day, 1);
  assert.equal(a.overview().dialogues.length, 0);
  assert.equal(a.overview().people[coach].bonds[student].friend, true);
  assert.equal(a.overview().people[student].bonds[coach].friend, true);
  const plan = a.overview().plans[0];
  assert.equal(plan.status, "confirmed");
  s.time = plan.at;
  a.step();
  assert.equal(plan.status, "travelling");
  meet(s, plan.where);
  s.time++;
  a.step();
  assert.equal(plan.status, "met");
  assert.equal(plan.finish, undefined);
  await a.save();
  const { notes, messages } = await control(db, { action: "conversations" });
  assert.equal(messages.length, 4);
  assert.equal(notes.filter((e) => e.detail.kind === "relationship").length, 2);
  assert.ok(notes.every((e) => e.detail.conversation === plan.conversation));
  assert.ok(notes.some((e) => e.detail.text.includes(" met at ")));
});
