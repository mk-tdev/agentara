import test from "node:test";
import assert from "node:assert/strict";
import { today } from "../server/today.mjs";
import { PGlite } from "@electric-sql/pglite";
import { openStore } from "../server/store.mjs";
import { fresh, simulation, nearby, log } from "../server/simulation.mjs";
import { visits, purchaseReply } from "../server/visits.mjs";
import { befriend, familiar, properName } from "../server/guests.mjs";
import { conversations, spokenTerms } from "../server/encounters.mjs";
import { ground, baseline, shift } from "../server/bonds.mjs";
import { screening } from "./helpers.mjs";
import { society } from "../server/society.mjs";
import { control } from "../server/control.mjs";
import { profiles, spots, visitorId } from "../src/map.js";
import { fleet } from "../src/water.js";

async function valley(t, options = {}) {
  const store = await openStore(null, () => ({}), new PGlite());
  t.after(() => store.close());
  const s = fresh(700);
  Object.assign(s, await store.balances(), { sky: { weather: "clear" } });
  const sim = simulation(s, store);
  const guests = visits({ s, sim, store, open: false, ...options });
  const come = async (token) => {
    const g = await guests.find(token);
    if (!g) return g;
    g.pages++;
    g.player.command({ action: "enter" });
    return g;
  };
  return { s, sim, store, guests, come };
}
const beside = (s, g, i) => {
  Object.assign(s.people[i], {
    room: null,
    pos: [0, 12],
    trip: null,
    path: [],
  });
  Object.assign(g.player.me, { room: null, pos: [0.9, 12], trip: null });
};

test("visitors walk, talk and spend separately in one shared town", async (t) => {
  const { s, sim, store, guests, come } = await valley(t);
  const a = await come("a"),
    b = await come("b"),
    c = await come("c");
  assert.equal(a.id, 0, "the first browser keeps the original visitor");
  assert.notEqual(b.id, c.id);
  assert.equal(b.v.time, s.time);
  assert.equal(b.v.people[16], s.people[16]);
  assert.notEqual(b.v.people[visitorId], s.people[visitorId]);
  beside(s, b, 16);
  b.player.command({ action: "talk", i: 16 });
  for (let n = 0; b.v.chat == null && n < 100; n++) sim.tick(0.05);
  assert.equal(b.v.chat, 16);
  assert.equal(a.v.chat ?? null, null);
  assert.ok(sim.engaged(16));
  Object.assign(c.player.me, { room: null, pos: [-0.9, 12] });
  assert.match(c.player.command({ action: "talk", i: 16 }), /another visitor/);
  assert.equal(c.v.chat ?? null, null);
  assert.ok(nearby(b.v, 16));
  const before = familiar(c.v, 16);
  befriend(b.v, 16);
  assert.equal(familiar(c.v, 16), before);
  assert.ok(familiar(b.v, 16) > 0);
  await store.record(16, "my secret", "I will keep it.", s.time, b.id);
  assert.equal((await store.history(16, b.id)).length, 1);
  assert.equal((await store.history(16, c.id)).length, 0);
  assert.equal((await store.history(16)).length, 0);
});

test("nobody sees another visitor's conversation, notes or token", async (t) => {
  const { s, guests, come } = await valley(t);
  const a = await come("a"),
    b = await come("b");
  s.people[16].notes = ["the first visitor's private note"];
  b.guest.own.known = { 16: { notes: ["a whispered thing"] } };
  await guests.rename(b, "Robin");
  const read = (g) => JSON.parse(guests.frames({})(g));
  const [mine, theirs] = [read(b), read(a)];
  assert.doesNotMatch(JSON.stringify(theirs), /whispered/);
  assert.doesNotMatch(JSON.stringify(mine), /private note/);
  assert.equal(mine.visitors, 2);
  const seen = theirs.people.filter((p) => p.guest && p.room !== "away");
  assert.deepEqual(
    seen.map((p) => p.name),
    ["Robin"],
  );
  assert.equal(JSON.parse(guests.steps()(a)).step.length, theirs.people.length);
  assert.equal(mine.you.name, "Robin");
});

test("shared frames show public activity and only the viewer's finances", async (t) => {
  const { s, guests, come } = await valley(t, { open: true });
  const a = await come("a"),
    b = await come("b");
  const person = s.people[16];
  Object.assign(person, {
    plan: "private choice",
    notes: ["private note"],
    purchases: { coffee: 1 },
    last: "hut",
    moving: false,
    station: 0,
    target: "hut",
    futureField: "private by default",
  });
  person.links[32] = 30;
  befriend(a.v, 16);
  log(s, 16, "private diary");
  log(s, 16, "Arrived at the square", { published: true });
  log(b.v, visitorId, "Bought something private");
  s.purses[b.id] = 7643;
  s.passes[b.id] = { gym: 4550 };
  const frame = guests.frames({ published: true });
  const view = JSON.parse(frame(a)),
    other = JSON.parse(frame(b));
  assert.doesNotMatch(frame(a) + guests.steps()(a), /private/);
  assert.deepEqual(view.wallets, { [visitorId]: 10000 });
  assert.equal(view.purses, undefined);
  assert.equal(view.passes, undefined);
  assert.equal(view.known[16], 1);
  assert.equal(other.known[16], undefined);
  assert.equal(view.people[16].links, undefined);
  assert.equal(view.people[16].purchases, undefined);
  assert.deepEqual(view.people[16].pos, person.pos);
  assert.equal(view.people[16].last, "hut");
  assert.equal(view.people[16].target, "hut");
  assert.equal(view.people[16].station, 0);
  assert.deepEqual(view.people[16].log, view.events);
  assert.deepEqual(
    view.events.map((e) => e.text),
    ["Arrived at the square"],
  );
  assert.deepEqual(other.wallets, { [visitorId]: 7643 });
  assert.equal(other.vendors.gym.expires, 4550);
  assert.equal(other.events[0].text, "Bought something private");
  assert.equal(view.vendors.gym.expires, undefined);
  assert.equal(view.cafe.revenue, undefined);
  assert.equal(view.vendors.gym.remaining, s.vendors.gym.remaining);
  assert.equal(person.log[1].text, "private diary");
  assert.equal(person.links[32], 30);
  person.moving = true;
  person.station = null;
  person.target = "private destination";
  const walking = JSON.parse(guests.frames({})(a)).people[16];
  assert.equal(walking.last, undefined);
  assert.equal(walking.target, undefined);
  a.pages = 0;
  a.left = 0;
  await guests.sweep(0);
  const again = await come("a");
  const returned = JSON.parse(guests.frames({})(again));
  assert.equal(returned.known[16], 1);
  assert.deepEqual(returned.wallets, view.wallets);
  assert.equal(returned.vendors.gym.expires, undefined);
});

test("purchase responses exclude the internal ledger even on retry or failure", () => {
  const ledger = {
    wallets: [123],
    purses: { 2: 456 },
    passes: { 3: { gym: 400 } },
  };
  assert.deepEqual(purchaseReply({ ...ledger, repeat: true }), {
    admitted: false,
    repeat: true,
  });
  assert.deepEqual(purchaseReply({ ...ledger, admitted: true }), {
    admitted: true,
    repeat: false,
  });
  assert.deepEqual(purchaseReply({ ...ledger, error: "Sold out" }), {
    error: "Sold out",
  });
});

test("one boat, one captain, and boats come home when a visitor leaves", async (t) => {
  const { s, guests, come } = await valley(t);
  const a = await come("a"),
    b = await come("b");
  const dock = fleet[0];
  const board = (g) => {
    g.player.me.room = null;
    g.player.command({ action: "paddle", craft: 0 });
  };
  Object.assign(a.player.me, {
    room: "lake",
    craft: 0,
    pos: [dock.x, dock.z],
  });
  const { crewed } = await import("../src/crowd.js");
  assert.ok(crewed(b.v, 0));
  assert.ok(!crewed(a.v, 0));
  board(b);
  assert.notEqual(b.player.me.craft, 0);
  Object.assign(b.player.me, { room: "lake", craft: 1 });
  b.pages = 0;
  b.left = 0;
  await guests.sweep(0);
  assert.equal(guests.online().length, 1);
  assert.ok(!crewed(a.v, 1));
  const again = await come("b");
  assert.equal(again.id, b.id, "a returning browser is the same visitor");
});

test("time belongs to everybody, and a full valley says so", async (t) => {
  const { s, come } = await valley(t, { capacity: 2 });
  const a = await come("a");
  a.player.command({ action: "speed", speed: 2 });
  assert.equal(s.speed, 2);
  const b = await come("b");
  assert.match(b.player.command({ action: "speed", speed: 4 }), /Other/);
  assert.equal(s.speed, 2);
  assert.equal(await come("c"), null);
});

test("names are optional and cannot borrow a resident's", () => {
  assert.equal(properName("  Ana  María "), "Ana María");
  for (const bad of ["x", profiles[16].name, "<b>hi</b>", "a".repeat(40), 7])
    assert.equal(properName(bad), null);
});

test("friendships start from biography once, and feelings move them", () => {
  const m = { people: fresh().people.map(() => ({ links: {}, next: 0 })) };
  m.people[16].links[32] = 3;
  ground(m);
  ground(m);
  assert.equal(m.people[16].links[32], 3 + baseline(16, 32));
  assert.ok(shift("much warmer") > shift("warmer"));
  assert.ok(shift("much cooler") < shift("cooler"));
  assert.equal(shift("constructor"), 0);
});

test("a meeting can be made by picking an opening", async () => {
  const s = fresh(600),
    m = {
      people: s.people.map(() => ({ links: {}, next: 0 })),
      plans: [],
      sequence: 0,
    },
    jobs = new Set();
  let line, seen;
  const engine = conversations({
    s,
    m,
    jobs,
    now: () => Math.floor(s.time),
    local: () => false,
    canHear: () => true,
    gathering: () => false,
    current: () => null,
    closing: () => false,
    ask: async (i, part, data) => {
      seen = data;
      return { text: JSON.stringify(line(data)), call: 1 };
    },
    record() {},
    both() {},
  });
  const turn = async (make) => {
    line = make;
    if (!m.dialogues?.length) engine.open(16, 32, "opening");
    else {
      s.time += 2;
      engine.step();
    }
    await new Promise((r) => setTimeout(r, 5));
  };
  await turn(() => ({ action: "talk", say: "How is the knee?" }));
  await turn(() => ({ action: "talk", say: "Better, thanks." }));
  assert.ok(seen.openings.length, "real times are offered");
  await turn((d) => ({
    action: "propose",
    slot: d.openings[0].slot,
    say: "Shall we meet?",
  }));
  assert.equal(m.plans.length, 0, "an offer alone books nothing");
  await turn(() => ({ action: "accept", say: "Yes." }));
  assert.equal(m.plans.length, 1);
  assert.ok(m.plans[0].at > s.time);
});

test("a line refused by the safety check is never heard", async (t) => {
  const db = new PGlite(),
    store = await openStore(null, () => ({}), db);
  t.after(() => store.close());
  const s = fresh();
  Object.assign(s, await store.balances(), { sky: { weather: "clear" } });
  let spoken = 0;
  const reply = (content) => ({
    ok: true,
    json: async () => ({ choices: [{ message: { content } }] }),
  });
  const a = await society(
    s,
    db,
    store,
    true,
    { OPENAI_API_KEY: "mock", PHASE2_DAILY_CALLS: "9" },
    async (url, q) =>
      screening(q)
        ? reply("BLOCK")
        : (spoken++, reply('{"action":"talk","say":"A withheld line."}')),
  );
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
  for (const [n, i] of [16, 32].entries())
    Object.assign(s.people[i], {
      pos: [spots.pitch[0] + n * 0.95, spots.pitch[1]],
      room: null,
      last: "pitch",
      target: "pitch",
      trip: null,
      path: [],
      pose: null,
      wait: 20,
    });
  a.step();
  for (let n = 0; a.busy && n < 200; n++)
    await new Promise((r) => setTimeout(r, 5));
  assert.equal(spoken, 1);
  assert.equal(a.overview().dialogues.length, 0);
  assert.equal(a.overview().people[32].memory.length, 0);
  await a.save();
  const log = await control(db, { action: "conversations" }, a);
  assert.doesNotMatch(JSON.stringify(log.messages), /withheld line/);
});

test("a plan is booked for the day and time that were said aloud", () => {
  const t = 1100,
    choices = { orchard: "", sea: "" },
    slot = { where: "sea", when: "21:00", day: 1 };
  const terms = (v, picked) => spokenTerms(v, picked, t, choices);
  assert.equal(terms({ say: "Tomorrow at nine?" }, slot).day, 2);
  assert.deepEqual(terms({ say: "Come to the orchard today at 8:00 PM?" }), {
    where: "orchard",
    when: "20:00",
    day: 1,
    activity: "meet",
  });
  assert.equal(terms({ say: "At 7:30 pm?" }, slot).when, "19:30");
  assert.equal(terms({ say: "Tomorrow at 3:30?", when: "3:30" }).when, "15:30");
  // Nonsense stays nonsense, and is turned down later.
  assert.equal(terms({ say: "Shall we?", where: "moon" }).where, "moon");
  assert.equal(terms({ say: "Shall we?", day: 0, when: "18:00" }).day, 0);
});

test("the day in short tells shared things once, and only from the records", async () => {
  const row = (actor, minute, detail) => ({ actor, minute, detail });
  const rows = [
    row(1, 700, {
      kind: "message",
      conversation: "a",
      other: 9,
      text: "“Hi.”",
    }),
    row(9, 701, {
      kind: "message",
      conversation: "a",
      other: 1,
      text: "Hello.",
    }),
    ...[1, 9].map((i) =>
      row(i, 702, { kind: "plan", other: 10 - i, text: "Agreed to meet." }),
    ),
    row(1, 703, {
      kind: "relationship",
      other: 9,
      before: 0,
      after: 2,
      text: "Jonas → Marco · considers a friend",
    }),
  ];
  const d = await today({ query: async () => ({ rows }) }, 0);
  assert.equal(d.conversations, 1);
  assert.equal(d.people, 2);
  assert.equal(d.plans.length, 1);
  assert.equal(d.friends.length, 1);
  assert.equal(d.warmer[0].by, 2);
  assert.equal(d.overheard[0].line.text, "Hello.");
  const none = await today({ query: async () => ({ rows: [] }) }, 1);
  assert.match(none.headline, /quiet day/);
});
