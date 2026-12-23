import test from "node:test";
import assert from "node:assert/strict";
import { free, spots, route, distance, visitorId } from "../src/map.js";
import { height } from "../src/terrain.js";
import { boards, cable, roads, sunkenBell } from "../src/town.js";
import { trees } from "../src/nature.js";
import {
  half,
  ropeAt,
  cabinAt,
  cabinCount,
  driftLength,
  landable,
  driftAt,
  flyable,
  painting,
  soaking,
} from "../src/wonders.js";
import { auroraAt, cloudSeaAt, windAt } from "../src/almanac.js";
import { books } from "../src/library.js";
import { constellations, starsOf } from "../src/stars.js";
import { fresh, simulation } from "../server/simulation.mjs";

function town(time = 600, weather = "clear", season = "summer") {
  const s = fresh(time),
    sim = simulation(s, { restock: async () => ({}) }),
    me = s.people[visitorId],
    act = (action, data) => sim.command({ action, ...data });
  s.sky = { weather, season };
  act("enter");
  const go = (p, angle = 0) => {
    me.pos = p.slice(0, 2);
    me.angle = angle;
  };
  // Run the town until something is true, and say how long it took.
  const until = (done, most) => {
    let t = 0;
    while (!done() && t < most) {
      sim.tick(0.1);
      t += 0.1;
    }
    assert.ok(done(), `nothing after ${most} s`);
    return t;
  };
  return { s, sim, me, act, go, until };
}
const meadow = [-44, 24];

test("the new places can be walked to, and their boards are off the path", () => {
  for (const k of ["spring", "balloon", "cablecar", "cabletop"]) {
    assert.ok(free(spots[k]), k + " is blocked");
    const way = route(spots.plaza.slice(0, 2), spots[k]);
    assert.ok(way.length && distance(way.at(-1), spots[k]) < 0.01, k);
  }
  const paths = Object.values(roads).filter((r) => r.kind === "dirt");
  for (const [title, , x, z] of boards) {
    assert.ok(!free([x, z]), title + " can be walked through");
    for (const r of paths)
      for (const p of r.line)
        assert.ok(distance(p, [x, z]) > r.width / 2, title + " is in the way");
    for (const t of trees)
      assert.ok(distance([t[1], t[2]], [x, z]) > 0.8, title + " is in a tree");
  }
});
test("cabins stay clear of the ground all the way up", () => {
  for (let u = 0.02; u < 0.985; u += 0.002) {
    const x = cable.from[0] + (cable.to[0] - cable.from[0]) * u,
      z = cable.from[1] + (cable.to[1] - cable.from[1]) * u;
    assert.ok(ropeAt(u) - 3.55 - height(x, z) > 1.2, "too low at " + u);
  }
  // Cabins on the same side never bunch up.
  for (let t = 0; t < 2 * half; t += 1.7)
    for (let i = 0; i < cabinCount; i++) {
      const a = cabinAt(t, i),
        b = cabinAt(t, (i + 1) % cabinCount);
      assert.ok(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) > 2.2);
    }
});
test("ride the cable car up, and back down", () => {
  const { me, act, go, until } = town();
  for (const [from, to] of [
    ["cablecar", "cabletop"],
    ["cabletop", "cablecar"],
  ]) {
    go(spots[from]);
    until(() => (act("cable"), me.room === "cable"), 30);
    assert.equal(me.pose, "sit");
    const t = until(() => !me.room, 120);
    assert.ok(t > 60, "that was no ride");
    assert.ok(free(me.pos));
    assert.ok(distance(me.pos, spots[to]) < 5, "stepped out at " + me.pos);
  }
});
test("the balloon rises, drifts round and lands back in its meadow", () => {
  assert.ok(landable(driftAt(0)));
  assert.ok(driftLength > 500);
  const { s, me, act, go, until } = town(420);
  go(spots.balloon);
  act("balloon");
  assert.equal(me.room, "balloon");
  let top = 0;
  until(() => {
    if (me.room)
      top = Math.max(top, s.balloon.y - Math.max(0, height(...me.pos)));
    return !me.room;
  }, 600);
  assert.ok(top > 25 && top < 160, "rose to " + top);
  assert.ok(free(me.pos));
  assert.ok(distance(me.pos, spots.balloon) < 12);
});
test("the balloon stays down in the dark and in the rain", () => {
  assert.equal(flyable(1380, { weather: "clear" }), false);
  assert.equal(flyable(720, { weather: "rain" }), false);
  assert.equal(flyable(420, { weather: "clear" }), true);
  const { me, act, go } = town(1380);
  go(spots.balloon);
  act("balloon");
  assert.equal(me.room, null);
});
test("take the bicycle, ride it, and leave it where you stop", () => {
  const { s, me, act, go } = town();
  go([s.bike.x + 0.8, s.bike.z]);
  act("cycle");
  assert.ok(s.biking);
  go([-13.3, 40.2]);
  act("park");
  assert.ok(!s.biking);
  assert.ok(distance([s.bike.x, s.bike.z], me.pos) < 2.5);
  assert.ok(free(me.pos));
});
test("sleep in the tent and wake with the sun", () => {
  const { s, me, act, go } = town(1300);
  go(meadow);
  act("camp");
  assert.ok(s.tent);
  act("crawl");
  assert.equal(me.target, "tent");
  act("sleep");
  assert.equal(Math.round(s.time), 1440 + 390);
  act("stand");
  assert.ok(free(me.pos));
  act("strike");
  assert.ok(!s.tent);
});
test("a painting takes its time, and stops if you walk away", () => {
  const { s, act, go, until } = town();
  go(meadow);
  act("easel", { angle: 1 });
  assert.ok(s.easel);
  until(() => s.easel.t >= painting, painting + 5);
  act("pack");
  assert.ok(!s.easel);
});
test("slip into the hot spring, and climb out dry-shod", () => {
  const { me, act, go } = town(1330, "clear", "winter");
  go(spots.spring);
  act("sit");
  assert.ok(soaking(me));
  const rim = height(...spots.spring);
  assert.ok(Math.abs(me.at[2] - rim) < 1.6, "the water is not on its ledge");
  act("stand");
  assert.ok(!soaking(me));
  assert.ok(free(me.pos));
});
test("stars are traced once, lying down, on a clear night", () => {
  const { s, me, act, go } = town(1380);
  go(meadow);
  act("trace", { key: "plough" });
  assert.ok(!s.traced?.plough, "traced standing up");
  act("gaze");
  assert.equal(me.target, "stars");
  act("trace", { key: "plough" });
  act("trace", { key: "nonsense" });
  assert.deepEqual(Object.keys(s.traced), ["plough"]);
  for (const k in constellations) {
    assert.ok(constellations[k].name && constellations[k].note, k);
    assert.ok(starsOf(constellations[k]).length > 3, k);
  }
  const cloudy = town(1380, "rain");
  cloudy.go(meadow);
  cloudy.act("gaze");
  assert.notEqual(cloudy.me.target, "stars");
});
test("books are borrowed at the library and read sitting down", () => {
  const { s, me, act, go } = town();
  for (const k in books) assert.ok(books[k].pages.length >= 4, k);
  act("borrow", { book: "bear" });
  assert.ok(!s.book, "borrowed from the street");
  me.room = "library";
  go([0, -1]);
  act("borrow", { book: "bear" });
  assert.equal(s.book, "bear");
  act("read");
  assert.ok(!s.reading, "read standing up");
});
test("the old bell lies deep, away from the piers", () => {
  assert.ok(height(...sunkenBell) < -4);
});
test("northern lights are for winter nights, clouds below for mornings", () => {
  assert.ok(auroraAt(1380, { season: "winter", weather: "clear" }) > 0.5);
  assert.equal(auroraAt(1380, { season: "summer", weather: "clear" }), 0);
  assert.ok(cloudSeaAt(420, { season: "autumn", weather: "mist" }) > 0.5);
  assert.equal(cloudSeaAt(1380, { season: "autumn", weather: "clear" }), 0);
  // The wind turns slowly: a sailor must never see it jump.
  for (let t = 0; t < 2880; t += 1) {
    const a = windAt(t),
      b = windAt(t + 1),
      d = Math.atan2(Math.sin(b.a - a.a), Math.cos(b.a - a.a));
    assert.ok(Math.abs(d) < 0.12, "wind jumps at " + t);
  }
});
