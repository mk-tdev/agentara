import {
  rooms,
  walkable,
  sameSpace,
  nearPerson,
  doors,
  line,
  pathIn,
} from "../src/rooms.js";
import test from "node:test";
import assert from "node:assert/strict";
import { fresh, simulation, nearby, upgrade } from "../server/simulation.mjs";
import { openStore } from "../server/store.mjs";
import {
  profiles,
  visitorId,
  spots,
  free,
  clear,
  route,
  distance,
} from "../src/map.js";
import { speak } from "../server/dialogue.mjs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("all streets connect, with clear routes in both directions", () => {
  for (const a of [spots.plaza, spots.pier, spots.olive, spots.beach])
    for (const b of Object.values(spots)) {
      assert.ok(free(a), a[2]);
      let p = a;
      for (const q of route(a, b)) {
        assert.ok(clear(p, q));
        p = q;
      }
      assert.ok(distance(p, b) < 0.01);
    }
});
test("approach, talking distance, shared walk, clock and movement", () => {
  const s = fresh(),
    sim = simulation(s, {});
  sim.command({ action: "enter" });
  sim.command({ action: "speed", speed: 0 });
  sim.command({ action: "talk", i: 0 });
  for (let i = 0; i < 200; i++) sim.tick(0.05);
  assert.equal(s.chat, 0);
  assert.ok(nearby(s, 0));
  assert.equal(s.time, 582);
  sim.command({ action: "invite", i: 0 });
  assert.equal(s.companion, 0);
  for (let i = 0; i < 250 && s.companion != null; i++) sim.tick(0.05);
  assert.equal(s.companion, null);
  assert.ok(nearby(s, 0));
  assert.match(s.people[0].log[0].text, /Walked with you/);
});
test("local replies, chat history and saved world survive a restart", async () => {
  const dir = await mkdtemp(join(tmpdir(), "agentara-test-"));
  const s = fresh();
  let store = await openStore(dir, () => ({}));
  try {
    const message = "My name is Robin";
    const reply = await speak(0, s, message, [], "");
    await store.record(0, message, reply, s.time);
    await store.save(s);
    await store.close();
    store = await openStore(dir, () => ({}));
    const next = await store.load();
    next.time += 1440;
    assert.equal((await store.history(0))[0].message, message);
    assert.match(
      await speak(
        0,
        next,
        "Do you remember my name?",
        await store.history(0),
        "",
      ),
      /Robin/,
    );
    assert.deepEqual(await store.history(1), []);
  } finally {
    await store.close();
    await rm(dir, { recursive: true });
  }
});
test("MCP counter validates proximity, retries, funds and contention for last milk", async () => {
  let pos = spots.water;
  const store = await openStore("memory://", () => ({ pos, time: 585 }));
  const initial = (await store.balances()).wallets.reduce((a, b) => a + b);
  const id = crypto.randomUUID();
  try {
    assert.match((await store.buy(visitorId, id)).error, /closer/);
    pos = spots.coffee;
    const [a, b] = await Promise.all([
      store.buy(visitorId, id),
      store.buy(visitorId, id),
    ]);
    assert.equal(a.wallets[visitorId], 2550);
    assert.equal(b.wallets[visitorId], 2550);
    for (let i = 0; i < 5; i++) await store.buy(visitorId, crypto.randomUUID());
    assert.match(
      (await store.buy(visitorId, crypto.randomUUID())).error,
      /money/,
    );
    for (let i = 0; i < 9; i++) await store.buy(1, crypto.randomUUID());
    const last = await Promise.all(
      [0, 1].map((i) => store.buy(i, crypto.randomUUID())),
    );
    assert.equal(last.filter((a) => a.error).length, 1);
    const { cafe, wallets } = await store.balances();
    assert.equal(cafe.milk, 0);
    assert.equal(cafe.revenue, 7200);
    assert.equal(wallets.reduce((a, b) => a + b) + cafe.revenue, initial);
  } finally {
    await store.close();
  }
});

test("OpenAI dialogue uses current memories and planner accepts only valid places", async (t) => {
  const { plan } = await import("../server/dialogue.mjs");
  const s = fresh();
  s.wallets = [8450, 6350, 12700, 3000];
  let text = "Good morning, Robin!";
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    assert.equal(url, "https://api.openai.com/v1/responses");
    calls.push(JSON.parse(opts.body));
    return Response.json({
      output: [{ content: [{ type: "output_text", text }] }],
    });
  });
  assert.equal(await speak(0, s, "My name is Robin", [], "test-key"), text);
  assert.match(calls[0].instructions, /Robin/);
  assert.equal(calls[0].store, false);
  text = "sea";
  assert.equal(await plan(0, s, "test-key"), "sea");
  text = "an invented location";
  assert.equal(await plan(0, s, "test-key"), null);
});
test("30 residents have separate homes and can commute to work and back", () => {
  assert.equal(profiles.length, 30);
  assert.equal(new Set(profiles.map((profile) => profile.home)).size, 30);
  for (const { home, work } of profiles) {
    for (const [a, b] of [
      [home, work],
      [work, home],
    ]) {
      let p = spots[a];
      for (const next of route(p, spots[b])) {
        assert.ok(clear(p, next));
        p = next;
      }
      assert.ok(distance(p, spots[b]) < 0.001);
    }
  }
});
test("the original visitor and their messages survive a town upgrade", () => {
  const s = fresh();
  s.people = s.people.slice(0, 4);
  s.people[3].visitor = "Robin";
  s.people[0].links = [0, 0, 0, 6];
  s.events = [{ i: 3, text: "Bought a latte" }];
  const next = upgrade(s);
  assert.equal(next.people[visitorId].visitor, "Robin");
  assert.equal(next.people[0].links[visitorId], 6);
  assert.equal(next.people[0].links[3], 0);
  assert.equal(next.events[0].i, visitorId);
});
test("work pay, membership expiry, repeat orders and daily replenishment", async () => {
  let pos = spots.gym,
    time = 600;
  const store = await openStore("memory://", () => ({ pos, time }));
  try {
    const initial = await store.balances();
    const dayPay = await store.pay(29, 0);
    assert.equal(dayPay.wallets[29], initial.wallets[29] + 2500);
    assert.equal((await store.pay(29, 0)).paid, false);
    const id = crypto.randomUUID();
    const sale = await store.buy(visitorId, id, "gym");
    assert.equal(sale.wallets[visitorId], 1600);
    assert.equal(sale.vendors.gym.remaining, 29);
    assert.equal((await store.buy(visitorId, id, "gym")).repeat, true);
    time += 1440;
    assert.equal((await store.restock()).vendors.gym.remaining, 30);
    assert.equal(
      (await store.buy(visitorId, crypto.randomUUID(), "gym")).admitted,
      true,
    );
    time += 6 * 1440;
    assert.equal(
      (await store.buy(visitorId, crypto.randomUUID(), "gym")).wallets[
        visitorId
      ],
      200,
    );
    assert.match(
      (await store.buy(visitorId, crypto.randomUUID(), "cinema")).error,
      /entrance/,
    );
  } finally {
    await store.close();
  }
});
test("over two days everyone works and goes home without leaving walkable ground", () => {
  const s = fresh();
  const sim = simulation(s, { restock: async () => ({}) });
  const jobs = new Set(),
    homes = new Set();
  s.speed = 4;
  for (let t = 0; t < 14400; t++) {
    sim.tick(0.05);
    for (let i = 0; i < visitorId; i++) {
      const p = s.people[i];
      if (!walkable(p.room, p.pos))
        assert.fail(JSON.stringify({ i, pos: p.pos, t }));
      if (p.last === profiles[i].work) jobs.add(i);
      if (p.last === profiles[i].home) homes.add(i);
    }
  }
  assert.equal(jobs.size, 30);
  assert.equal(homes.size, 30);
});

test("every door, seat, and workstation has a clear round trip", () => {
  assert.equal(doors.length, 34);
  for (const k of doors) {
    const { entry, stations } = rooms[k];
    for (const { pos } of stations) {
      for (const [start, goal] of [
        [entry, pos],
        [pos, entry],
      ]) {
        let last = start;
        for (const next of pathIn(k, start, goal)) {
          assert.ok(line(k, last, next), k);
          last = next;
        }
        assert.ok(distance(last, goal) < 0.01, k);
      }
    }
    const s = fresh(),
      sim = simulation(s, {}),
      p = s.people[visitorId];
    s.speed = 0;
    sim.command({ action: "enter" });
    sim.command({ action: "visit", i: k });
    for (let n = 0; p.trip && n < 1250; n++) sim.tick(0.05);
    assert.equal(p.room, k);
    assert.ok(distance(p.pos, entry) < 1.9);
    sim.command({ action: "door" });
    assert.equal(p.room, null);
    assert.ok(distance(p.pos, spots[k]) < 1.9);
  }
});
test("walking stops at buildings, furniture, walls and other people", () => {
  const s = fresh(),
    sim = simulation(s, {}),
    p = s.people[visitorId],
    q = s.people[0];
  sim.command({ action: "enter" });
  s.speed = 0;
  const move = (pos, steps = 70) => {
    sim.command({ action: "keys", pos });
    for (let j = 0; j < steps; j++) {
      sim.tick(0.05);
      assert.ok(walkable(p.room, p.pos));
      for (const r of s.people)
        if (p !== r && sameSpace(p, r))
          assert.ok(distance(p.pos, r.pos) >= 0.72 - 1e-6);
    }
  };
  p.pos = [spots.cinema[0] - 0.95, spots.cinema[1]];
  move([0, -1]);
  assert.ok(p.pos[1] > -8);
  sim.command({ action: "door" });
  assert.equal(p.room, "cinema");
  q.room = p.room;
  q.pos = [0, 3];
  move([0, -1]);
  assert.ok(p.pos[1] >= 3.72);
  q.room = "coffee";
  assert.ok(!nearPerson(q, p, 5));
  move([0, -1], 120);
  assert.ok(p.pos[1] > -5.23);
  sim.command({ action: "door" });
  assert.equal(p.room, "cinema");
  move([-1, 0], 120);
  assert.ok(p.pos[0] > -7);
  sim.command({ action: "exitRoom" });
  for (let i = 0; i < 250 && p.trip; i++) sim.tick(0.05);
  assert.equal(p.room, null);
});
test("a visitor can meet a seated resident inside and walk out with them", () => {
  const s = fresh(),
    sim = simulation(s, {}),
    p = s.people[visitorId];
  s.speed = 0;
  sim.command({ action: "enter" });
  sim.command({ action: "talk", i: 18 });
  for (let j = 0; j < 300 && s.chat == null; j++) sim.tick(0.05);
  assert.equal(p.room, "coffee");
  assert.equal(s.chat, 18);
  assert.equal(s.people[18].pose, "sip");
  sim.command({ action: "invite", i: 18 });
  for (let j = 0; j < 700 && s.companion != null; j++) sim.tick(0.05);
  assert.equal(s.companion, null);
  assert.equal(p.room, null);
  assert.equal(s.people[18].room, null);
});
test("sleepers can start their morning without changing the date or skipping a second time", () => {
  const s = fresh(1480),
    sim = simulation(s, {});
  sim.command({ action: "morning" });
  assert.equal(s.time, 1860);
  sim.tick(0.05);
  sim.command({ action: "morning" });
  assert.equal(s.time, 1860.025);
});
