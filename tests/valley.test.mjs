import test from "node:test";
import assert from "node:assert/strict";
import {
  visitorId,
  spots,
  distance,
  free,
  onIsle,
  profiles,
  folk,
} from "../src/map.js";
import { isle, bounds, telescope, hammock } from "../src/town.js";
import {
  swimmable,
  wade,
  plunge,
  deepAt,
  landfall,
  afloat,
} from "../src/water.js";
import { seatNear } from "../src/seats.js";
import {
  course,
  events,
  eventAt,
  upcoming,
  wetOut,
  dayOf,
} from "../src/almanac.js";
import { sights } from "../src/sights.js";
import { walkable, rooms } from "../src/rooms.js";
import { fresh, simulation } from "../server/simulation.mjs";
import { toasted } from "../server/leisure.mjs";
import { steer } from "../server/movement.mjs";
import { vendors } from "../src/gatherings.js";
const town = (time = 600, sky = { weather: "clear" }) => {
  const s = fresh(time),
    sim = simulation(s, { restock: async () => ({}) });
  s.sky = sky;
  sim.command({ action: "enter" });
  return {
    s,
    sim,
    me: s.people[visitorId],
    act: (action, more) => sim.command({ action, ...more }),
    run: (n) => {
      for (let i = 0; i < n * 20; i++) sim.tick(0.05);
    },
  };
};
test("wade in from the beach, swim, float, and walk out again", () => {
  const { s, sim, me, act } = town();
  me.pos = spots.beach.slice(0, 2);
  me.angle = 0;
  assert.ok(wade(me));
  act("wade");
  assert.equal(me.room, "swim");
  const go = (dz) =>
    act("move", {
      pos: [me.pos[0], me.pos[1] + dz],
      angle: dz < 0 ? Math.PI : 0,
      room: "swim",
    });
  for (let i = 0; i < 40 && deepAt(me.pos) < 2; i++) go(0.5);
  assert.ok(deepAt(me.pos) > 1.5);
  act("float");
  assert.equal(me.pose, "float");
  go(-0.5);
  assert.equal(me.pose, null, "moving ends it");
  for (let i = 0; i < 80 && me.room; i++) {
    go(-0.4);
    sim.tick(0.05);
  }
  assert.equal(me.room, null);
  assert.ok(free(me.pos));
  assert.equal(s.people.filter((p) => p.room === "swim").length, 0);
});
test("jump off the end of every pier, and climb out again", () => {
  for (const k of ["dock", "jetty"]) {
    const { me, act } = town(500);
    me.pos = spots[k].slice(0, 2);
    for (let i = 0; i < 60 && !plunge(me); i++) me.pos[1] += 0.4;
    act("dive");
    assert.equal(me.room, "swim", k);
    assert.ok(deepAt(me.pos) > 1.6);
    act("ashore");
    assert.equal(me.room, null, k + " has a way out");
  }
  // The whole lake is open, though the signs say who lives at the east end.
  assert.ok(swimmable([120, 80]));
});
test("the island is dry, walkable, and only reached by water", () => {
  const { me, act, run } = town();
  let n = 0;
  for (let x = -14; x < 14; x++)
    for (let z = -14; z < 14; z++) n += free([isle.x + x, isle.z + z]);
  assert.ok(n > 150 && n < 420, "square meters: " + n);
  assert.ok(isle.z - 20 > bounds.south);
  for (let a = 0; a < 6.3; a += 0.4) {
    const p = [isle.x + Math.sin(a) * 19, isle.z + Math.cos(a) * 19];
    assert.ok(afloat(p) || deepAt(p) > 0.1);
  }
  const shoreline = landfall([isle.x + 11, isle.z]);
  assert.ok(shoreline && onIsle(...shoreline));
  me.pos = shoreline.slice();
  act("visit", { i: "coffee" });
  assert.ok(!me.trip, "no walking on water");
  assert.ok(
    seatNear(
      { people: [] },
      { pos: [isle.bench[0] + 0.5, isle.bench[1] + 1], room: null },
    ),
  );
  run(1);
});
test("marshmallows go from pale to burnt, and rain puts a stop to it", () => {
  assert.deepEqual([1, 9, 16, 25].map(toasted), [
    "pale",
    "golden",
    "dark",
    "burnt",
  ]);
  const { s, me, act, run } = town(1200);
  me.pos = spots.campfire.slice(0, 2);
  act("toast");
  assert.equal(s.toast, null, "sit down first");
  act("sit");
  act("toast");
  run(9);
  act("eat");
  assert.deepEqual(s.treats, { golden: 1 });
  s.sky = { weather: "rain" };
  act("toast");
  assert.equal(s.toast, null);
});
test("warm up in the sauna, then into the lake", () => {
  const { s, me, act, run } = town();
  me.room = "sauna";
  me.pos = [0, -0.4];
  act("sit");
  assert.ok(me.at);
  act("ladle");
  run(20);
  assert.ok(s.warm > 0.9);
  act("stand");
  act("door");
  me.room = null;
  me.pos = spots.beach.slice(0, 2);
  me.angle = 0;
  act("wade");
  assert.ok(me.log.some((l) => /sauna/.test(l.text)));
});
test("sleep in your own bed and wake at seven", () => {
  const { s, me, act } = town(1300);
  me.room = "mycabin";
  me.pos = [-2.2, -1.9];
  me.links[3] = 7;
  s.people[3].links[visitorId] = 5;
  act("sit");
  assert.equal(me.pose, "sleep");
  act("sleep");
  assert.equal(s.time, 1440 + 420);
  assert.equal(me.pose, "sleep");
  assert.equal(s.people[3].links[visitorId], 5, "people still know you");
  s.people.forEach((p, i) => {
    if (folk[i] && !["away", "ferry", "inn"].includes(p.room))
      assert.ok(walkable(p.room, p.pos), folk[i].name);
  });
  act("sleep");
  assert.equal(s.time, 1860, "not in the daytime");
});
test("race the regulars around the buoys", () => {
  const { s, me, act, run } = town(700);
  act("skip", { key: "race" });
  Object.assign(me, { room: "lake", pos: course.start.slice(), craft: 1 });
  run(1);
  act("enlist");
  assert.ok(s.race.me);
  while (s.time % 1440 < 902) run(1);
  assert.equal(s.people.filter((p) => p.room === "race").length, 4);
  for (const b of [...course.buoys, course.finish]) {
    me.pos = [b[0] + 2, b[1]];
    run(0.2);
  }
  assert.equal(s.race.me.place, 1);
  s.speed = 4;
  while (s.time % 1440 < 970) run(1);
  assert.equal(s.people.filter((p) => p.room === "race").length, 0);
  assert.equal(s.race, null);
});
test("the paddlers land on the dock, and walk home from it", () => {
  const race = events.find((e) => e.key === "race"),
    s = fresh(2 * 1440 + race.until - 1),
    sim = simulation(s, { restock: async () => ({}) }),
    out = new Set(),
    left = new Set();
  s.sky = { weather: "clear" };
  s.speed = 4;
  assert.ok(eventAt(s.time, "race"));
  for (let k = 0; k < 40 * 20; k++) {
    sim.tick(0.05);
    s.people.forEach((p, i) => {
      if (p.room === "race") out.add(i);
      else if (out.has(i)) {
        if (p.room || distance(p.pos, spots.dock) > 8) left.add(i);
        else assert.ok(free(p.pos), `${profiles[i].name} landed at ${p.pos}`);
      }
    });
  }
  assert.equal(out.size, 4);
  // Some may stroll back later, but everyone gets away.
  assert.deepEqual([...left].sort(), [...out].sort());
});
test("lanterns float for one night", () => {
  const { s, me, act, run } = town(700);
  act("lantern");
  assert.equal(s.lanterns.length, 0);
  act("skip", { key: "lanterns" });
  s.time += 40;
  me.pos = [spots.jetty[0], spots.jetty[1]];
  act("lantern");
  assert.equal(s.lanterns.length, 1);
  assert.ok(afloat([s.lanterns[0].x, s.lanterns[0].z]));
  s.time += 300;
  run(0.1);
  assert.equal(s.lanterns.length, 0);
});
test("rain sends people indoors", () => {
  const { s, run } = town(960);
  const out = () =>
    s.people.filter(
      (p, i) =>
        i < visitorId && !p.room && !p.trip && p.last !== profiles[i].work,
    ).length;
  const before = out();
  s.sky = { weather: "rain" };
  assert.ok(wetOut(s.time, s.sky));
  s.speed = 2;
  run(100);
  assert.ok(out() < before * 0.3, `${before} out before, ${out()} after`);
});
test("the camera only counts real sights", () => {
  const { s, act } = town();
  act("photo", { seen: ["heron", "unicorn", "heron"] });
  act("photo", { seen: "heron" });
  assert.deepEqual(Object.keys(s.found), ["heron"]);
  assert.equal(new Set(sights.map((q) => q.key)).size, sights.length);
  assert.ok(sights.every((q) => q.name && q.hint));
});
test("the hammock and the telescope can be reached", () => {
  assert.ok(free(spots.hammock));
  assert.ok(
    seatNear({ people: [] }, { pos: spots.hammock.slice(0, 2), room: null }),
  );
  assert.ok(!free(telescope) && !free([hammock.x, hammock.z]));
});
test("market day fills the square, with somebody behind every stall", () => {
  const { s, run } = town(1440 + 520);
  run(200);
  const stalls = s.people.filter((p) => p.target === "market" && !p.trip);
  assert.equal(
    vendors.filter((n) =>
      stalls.includes(s.people[folk.findIndex((p) => p?.name === n)]),
    ).length,
    vendors.length,
  );
  const there = s.people.filter(
    (p, i) => i < visitorId && !p.room && distance(p.pos, spots.plaza) < 24,
  ).length;
  assert.ok(there >= 9, there + " people at the market");
});
test("the guitarist is at the fire in the evening, unless it rains", () => {
  const i = profiles.findIndex((p) => p.name === "Kwame Mensah");
  // Fridays he plays at the bandstand instead.
  const { s } = town(1440 + 1240, { weather: "clear" });
  assert.equal(s.people[i].target, "campfire");
  assert.ok(s.people[i].at);
  const later = town(1440 + 1160, { weather: "clear" });
  later.run(230);
  assert.equal(later.s.people[i].target, "campfire");
});
test("swimming is slower than walking", () => {
  const { s, me } = town();
  // Nobody in the way.
  for (const p of s.people) if (p !== me) p.room = "away";
  const pace = (room, pos) => {
    Object.assign(me, { room, pos: pos.slice(0, 2), at: null, pose: null });
    const from = me.pos;
    steer(s, me, [0, 1], 0.1);
    return distance(from, me.pos) / 0.1;
  };
  const ashore = pace(null, [0, 11]),
    afloat_ = pace("swim", [-84, 70]);
  assert.ok(afloat_ > 0.5 && afloat_ < 1.5, "swims at " + afloat_);
  assert.ok(ashore > 2 * afloat_, `walks at ${ashore}`);
});
