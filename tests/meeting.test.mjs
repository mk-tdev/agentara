import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { openStore } from "../server/store.mjs";
import { fresh, simulation } from "../server/simulation.mjs";
import { visits } from "../server/visits.mjs";
import { folk, spots } from "../src/map.js";
import { balloonAt, cabinAt } from "../src/wonders.js";

async function valley(t, n) {
  const store = await openStore(null, () => ({}), new PGlite());
  t.after(() => store.close());
  const s = fresh(700);
  Object.assign(s, await store.balances(), { sky: { weather: "clear" } });
  const sim = simulation(s, store),
    guests = visits({ s, sim, store, open: false });
  const list = [];
  for (let k = 0; k < n; k++) {
    const g = await guests.find("visitor " + k);
    g.pages++;
    g.player.command({ action: "enter" });
    list.push(g);
  }
  // What `viewer` is told about `g`, in the full record and between them.
  const seen = (viewer, g) => {
    const i = folk.length + g.slot;
    return {
      full: JSON.parse(guests.frames({})(viewer)).people[i],
      step: JSON.parse(guests.steps()(viewer)).gear[g.slot],
    };
  };
  return { s, sim, guests, list, seen };
}
const texts = (l) => l.map((x) => x.text);

test("a private line reaches one visitor, an open one reaches all", async (t) => {
  const { guests, list } = await valley(t, 3);
  const [a, b, c] = list,
    { talk } = guests;
  await guests.rename(b, "Asha");
  const secret = talk.say(b, a.id, "  meet at\nthe pier? ");
  assert.equal(secret.line.text, "meet at the pier?");
  assert.equal(secret.line.name, "Asha");
  assert.deepEqual(secret.to, [b, a]);
  assert.deepEqual(texts(talk.heard(c)), []);
  assert.deepEqual(talk.say(a, "all", "Hello").to.length, 3);
  assert.deepEqual(texts(talk.heard(a)), ["meet at the pier?", "Hello"]);
  assert.deepEqual(texts(talk.heard(c)), ["Hello"]);
  // Nothing anyone wrote travels with the town, whoever is looking.
  for (const g of list) {
    const word = guests.frames({})(g) + guests.steps()(g);
    assert.ok(!word.includes("meet at the pier"));
  }
  assert.ok(!JSON.stringify(guests.roster()).includes("pier"));
});

test("late arrivals and leavers do not get other people's words", async (t) => {
  const { guests, list } = await valley(t, 2);
  const [a, b] = list,
    { talk } = guests;
  talk.say(a, "all", "before", Date.now() - 1000);
  talk.say(a, b.id, "for you");
  const late = await guests.find("late");
  late.pages++;
  assert.deepEqual(texts(talk.heard(late)), []);
  b.pages = 0;
  b.left = 0;
  assert.match(talk.say(a, b.id, "still there?").error, /left/);
  await guests.sweep();
  assert.deepEqual(texts(talk.heard(a)), ["before"]);
});

test("muting is quiet, lasting and one-sided", async (t) => {
  const { guests, list } = await valley(t, 2);
  const [a, b] = list,
    { talk } = guests;
  assert.ok(talk.mute(a, b.id, true));
  assert.deepEqual(talk.say(b, a.id, "hey").to, [b]);
  assert.deepEqual(talk.say(b, "all", "hey all").to, [b]);
  assert.deepEqual(talk.heard(a), []);
  assert.match(talk.say(a, b.id, "x").error, /Unmute/);
  assert.deepEqual(JSON.parse(guests.frames({})(a)).muted, [b.id]);
  assert.equal(JSON.parse(guests.frames({})(b)).muted, undefined);
  talk.mute(a, b.id, false);
  assert.equal(talk.say(b, a.id, "again").to.length, 2);
  for (const id of ["1", -1, 1.5, null, a.id])
    assert.ok(!talk.mute(a, id, true));
});

test("empty, endless and rapid messages are turned away", async (t) => {
  const { guests, list } = await valley(t, 2);
  const [a, b] = list,
    { talk } = guests;
  for (const bad of [
    "",
    " \n\u200b\u202e ",
    null,
    7,
    "a".repeat(301),
    "\ud800",
  ])
    assert.ok(talk.say(a, b.id, bad).error, String(bad));
  for (const to of [a.id, 99, null, "b", undefined])
    assert.ok(talk.say(a, to, "hi").error, String(to));
  for (let k = 0; k < 8; k++) assert.ok(talk.say(a, b.id, "n" + k, 5000).line);
  assert.match(talk.say(a, b.id, "one more", 6000).error, /Wait/);
  assert.ok(talk.say(b, a.id, "not me", 6000).line);
  assert.ok(talk.say(a, b.id, "rested", 21000).line);
});

test("others see the horse and the bicycle you are on, and where you left them", async (t) => {
  const { s, list, seen } = await valley(t, 2);
  const [a, b] = list,
    me = b.player.me;
  assert.deepEqual(seen(a, b).step, {});
  // With a day's rental in their pocket.
  s.passes = { ...s.passes, [b.id]: { stables: s.time + 1440 } };
  for (const [on, off, thing, flag] of [
    ["mount", "dismount", "horse", "riding"],
    ["cycle", "park", "bike", "biking"],
  ]) {
    Object.assign(me, {
      room: null,
      at: null,
      pos: [b.v[thing].x, b.v[thing].z],
    });
    b.player.command({ action: on });
    for (const gear of [seen(a, b).full.gear, seen(a, b).step])
      assert.ok(gear[flag] && gear[thing], on);
    me.pos = [0, 14];
    b.player.pastimes.tick(0.05);
    b.player.command({ action: off });
    const { step } = seen(a, b);
    assert.equal(step[flag], undefined);
    assert.ok(Math.hypot(step[thing].x, step[thing].z - 14) < 0.1);
  }
  // Your own horse is still at the stables.
  assert.ok(!a.v.riding && Math.hypot(a.v.horse.x, a.v.horse.z - 14) > 5);
});

test("everyone sees a resident on horseback, and where the horse is tied", async (t) => {
  const { s, guests, list } = await valley(t, 2);
  const p = s.people[3];
  p.hire = { x: 5, z: -50, a: 1, until: s.time + 60 };
  p.mounted = true;
  for (const g of list) {
    const full = JSON.parse(guests.frames({})(g)).people[3].gear;
    assert.deepEqual(full, { horse: { x: 5, z: -50, a: 1 }, riding: true });
    const { mounts } = JSON.parse(guests.steps()(g));
    assert.deepEqual(mounts, [[3, 5, -50, 1, 1]]);
  }
});

test("balloons are shared with onlookers and keep their distance", async (t) => {
  const { list, seen } = await valley(t, 2);
  const [a, b] = list;
  const pad = spots.balloon.slice(0, 2);
  for (const g of list)
    Object.assign(g.player.me, { room: null, at: null, pos: pad.slice() });
  assert.equal(b.player.command({ action: "balloon" }), undefined);
  assert.equal(b.player.me.room, "balloon");
  const { full, step } = seen(a, b);
  assert.equal(full.room, "balloon");
  assert.equal(full.gear.balloon.state, "fly");
  assert.equal(step.balloon.state, "fly");
  assert.match(a.player.command({ action: "balloon" }), /drift clear/);
  for (let k = 0; k < 4000; k++) {
    if (k % 100 === 0) b.player.command({ action: "burn" });
    b.player.pastimes.tick(0.05);
  }
  const { x, z } = balloonAt(b.v);
  assert.ok(Math.hypot(x - pad[0], z - pad[1]) > 45);
  a.player.me.pos = pad.slice();
  assert.equal(a.player.command({ action: "balloon" }), undefined);
  assert.equal(a.player.me.room, "balloon");
});

test("two in a cabin sit in different places", async (t) => {
  const { s, list, seen } = await valley(t, 2);
  const [a, b] = list;
  while (
    ![0, 1, 2, 3, 4, 5, 6, 7].some((i) => {
      const c = cabinAt(s.lift, i);
      return c?.up && c.boarding;
    })
  )
    s.lift += 0.5;
  for (const g of list) {
    Object.assign(g.player.me, {
      room: null,
      at: null,
      pos: spots.cablecar.slice(0, 2),
    });
    g.player.command({ action: "cable" });
    assert.equal(g.player.me.room, "cable");
  }
  assert.equal(a.v.cabin, b.v.cabin);
  assert.deepEqual([a.v.bench, b.v.bench], [0, 1]);
  assert.equal(seen(a, b).step.bench, 1);
});

test("you can choose who to be before walking in", async (t) => {
  const { guests, list } = await valley(t, 1);
  const g = await guests.find("newcomer");
  g.pages++;
  g.player.command({ action: "look", avatar: "Female_Adult_17" });
  assert.equal(g.v.look, 14);
  assert.ok(!g.v.inside);
  const { others } = JSON.parse(guests.frames({})(list[0]));
  assert.deepEqual(
    others.map((o) => [o.look, o.inside]),
    [[14, false]],
  );
});
