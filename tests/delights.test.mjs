import test from "node:test";
import { portraitOf } from "../src/residents.js";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import {
  visitorId,
  spots,
  distance,
  free,
  ice,
  onRink,
  route,
  clear,
  profiles,
} from "../src/map.js";
import { rink, porch, isle, wreck, sledRun, campfire } from "../src/town.js";
import { swimmable, afloat, deepAt } from "../src/water.js";
import { eventAt, birthdays, seasons, upcoming } from "../src/almanac.js";
import { seats, seatNear } from "../src/seats.js";
import {
  patches,
  finds,
  forageNear,
  ripe,
  slide,
  sledAt,
  sledLength,
  skater,
  stable,
  frozen,
  breathingSpot,
  instrumentNear,
  crisp,
  crust,
  kneads,
} from "../src/delights.js";
import { looks, profiles as folkList } from "../src/residents.js";
import { height } from "../src/terrain.js";
import { fresh, simulation } from "../server/simulation.mjs";
const town = (time = 600, sky = { weather: "clear" }) => {
  const s = fresh(time),
    sim = simulation(s, { restock: async () => ({}) });
  s.sky = sky;
  sim.command({ action: "enter" });
  return {
    s,
    me: s.people[visitorId],
    act: (action, more) => sim.command({ action, ...more }),
    run: (n) => {
      for (let i = 0; i < n * 20; i++) sim.tick(0.05);
    },
  };
};
const winter = { weather: "clear", season: "winter" };
test("the cove freezes in winter, bears you, and thaws", () => {
  const { s, me, act, run } = town(700, winter);
  run(0.1);
  assert.ok(ice.on);
  assert.ok(free([rink.x, rink.z]));
  assert.ok(!swimmable([rink.x, rink.z + 2]) && !afloat([rink.x, rink.z + 2]));
  me.pos = [rink.x, rink.z];
  // Ice is quick underfoot, and there is a way back to town.
  act("move", { pos: [rink.x, rink.z - 0.5], angle: 0, room: null });
  assert.equal(me.pos[1], rink.z - 0.5);
  assert.ok(route(me.pos, spots.plaza).length);
  act("season", { season: "summer" });
  run(0.2);
  assert.ok(!ice.on && !me.room && free(me.pos), "left standing on water");
});
test("you can walk from the grass onto the ice in small steps", () => {
  const { me, act, run } = town(700, winter);
  run(0.1);
  me.pos = [rink.x, spots.rink[1] - 1];
  for (let k = 0; k < 40; k++)
    act("move", { pos: [rink.x, me.pos[1] + 0.2], angle: 0, room: null });
  assert.ok(onRink(...me.pos), `stopped at ${me.pos}`);
  // The thaw catches nobody on the strip between, either.
  me.pos = [rink.x, spots.rink[1] + 1.4];
  act("season", { season: "summer" });
  run(0.2);
  assert.ok(free(me.pos), `stuck at ${me.pos}`);
});
test("skaters stay on the ice, and come back to shore", () => {
  for (let k = 0; k < 5; k++)
    for (let t = 0; t < 200; t += 0.7) {
      const [x, z] = skater(k, t);
      assert.ok(onRink(x, z, 0.4));
    }
  const { s, act, run } = town(700, winter);
  s.speed = 4;
  let most = 0;
  for (let i = 0; i < 50; i++) {
    run(2);
    const on = s.people.filter((p) => p.pose === "skate");
    most = Math.max(most, on.length);
  }
  assert.ok(most >= 1, "nobody skated");
  act("season", { season: "spring" });
  run(2);
  s.people.forEach((p) => {
    assert.notEqual(p.pose, "skate");
    assert.ok(p.room || free(p.pos) || p.trip, "stranded at " + p.pos);
  });
});
test("ride the horse out, leave it, and find it home again", () => {
  const { s, me, act, run } = town(700);
  s.vendors = { stables: { expires: 700 + 1440 } };
  act("mount");
  assert.equal(s.riding, false);
  assert.ok(free([stable.x, stable.z]));
  assert.ok(route([stable.x, stable.z], spots.falls).length > 3);
  me.pos = [stable.x, stable.z + 1.2];
  assert.ok(free(me.pos));
  act("mount");
  assert.ok(s.riding);
  act("move", { pos: [me.pos[0] - 1, me.pos[1] + 0.4], angle: 0, room: null });
  run(0.1);
  assert.ok(distance([s.horse.x, s.horse.z], me.pos) < 0.01);
  act("visit", { i: "coffee" });
  assert.equal(s.riding, false, "horses stay out of the café");
  assert.ok(distance([s.horse.x, s.horse.z], me.pos) > 0.9);
  act("close");
  me.pos = spots.beach.slice(0, 2);
  s.speed = 4;
  run(25);
  assert.notEqual(s.horse.x, stable.x, "it waits a good while for you");
  run(110);
  assert.equal(s.horse.x, stable.x);
});
test("something to pick in every season, and it grows back", () => {
  for (const f of finds)
    assert.ok(patches.filter((p) => p.kind === f.key).length >= 4, f.key);
  for (const p of patches) {
    assert.ok(free(p.at), p.id);
    assert.ok(clear(p.at, [p.at[0] + 1, p.at[1]]), p.id);
  }
  for (const season of seasons) {
    const { s, me, act } = town(700, { weather: "clear", season });
    const p = patches.find((q) =>
      finds.some((f) => f.key === q.kind && f.season === season),
    );
    me.pos = p.at.slice();
    assert.equal(forageNear(s, me)?.id, p.id);
    act("forage");
    act("forage");
    assert.equal(s.pressed[p.kind].n, 1);
    assert.ok(!ripe(s, p));
    s.time += 2900;
    assert.ok(ripe(s, p));
  }
});
test("sled to the bottom of the hill", () => {
  let last = -1;
  for (let t = 0; t < 14; t += 0.05) {
    assert.ok(slide(t) >= last - 1e-9 && slide(t) - last < 1.2);
    last = slide(t);
    assert.ok(free(sledAt(last)), "something in the way at " + last);
  }
  assert.ok(last > sledLength - 0.05);
  assert.ok(height(...sledRun.from) - height(...sledRun.to) > 10);
  const { s, me, act, run } = town(700);
  me.pos = sledRun.from.slice();
  act("sled");
  assert.equal(s.sled, null, "no snow, no sled");
  act("season", { season: "winter" });
  act("sled");
  assert.ok(s.sled);
  run(3);
  // Nothing interrupts it halfway.
  act("move", { pos: [me.pos[0] + 1, me.pos[1]], angle: 0, room: null });
  act("visit", { i: "coffee" });
  assert.ok(s.sled);
  run(10);
  assert.equal(s.sled, null);
  assert.equal(me.pose, null);
  assert.ok(distance(me.pos, sledRun.to) < 1);
});
test("a snowman stands until the thaw", () => {
  const { s, me, act, run } = town(700, winter);
  me.pos = [spots.park[0], spots.park[1] - 4];
  for (let i = 0; i < 16 && !s.snowmen.length; i++) {
    me.angle = i * 0.4;
    act("snowman");
  }
  assert.equal(s.snowmen.length, 1);
  act("snowman");
  assert.equal(s.snowmen.length, 1, "one on top of another");
  act("season", { season: "spring" });
  run(0.1);
  assert.equal(s.snowmen.length, 0);
});
test("tea on the porch slows the valley down", () => {
  const { s, me, act, run } = town(700);
  me.pos = [porch.bench[0], porch.bench[1] + 0.9];
  assert.ok(free(me.pos));
  act("sit");
  act("tea");
  let from = s.time;
  run(10);
  const before = s.time - from;
  run(5);
  from = s.time;
  run(10);
  assert.ok(s.time - from < before * 0.5);
  assert.equal(instrumentNear(me), "guitar");
  act("stand");
  run(0.1);
  assert.equal(s.tea, null);
});
test("a piano in the church, and quiet places to breathe", () => {
  const { s, me, act } = town(700);
  Object.assign(me, { room: "church", pos: [4.3, -6.1] });
  act("sit");
  assert.equal(instrumentNear(me), "piano");
  act("play");
  assert.equal(s.playing, "piano");
  act("stand");
  assert.equal(s.playing, null);
  for (const [at, name] of [
    [isle.bench, "island"],
    [spots.summit, "summit"],
  ]) {
    const seat = seats.find((q) => !q.room && distance(q.at, at) < 4.5);
    assert.equal(breathingSpot({ at: seat.at }), name);
  }
});
test("grill the catch, and bake with Karim", () => {
  const { s, me, act, run } = town(1440 + 1200);
  s.fishing = { state: "landed", fish: { kind: "perch", cm: 24 }, left: 9 };
  act("keep");
  act("keep");
  assert.equal(s.basket.length, 1);
  s.fishing = { state: "landed", fish: { kind: "Gustav", cm: 131 }, left: 9 };
  act("keep");
  assert.equal(s.basket.length, 1, "not Gustav");
  s.fishing = null;
  const seat = seatNear(s, { ...me, pos: [campfire.x - 2, campfire.z] });
  me.pos = seat.at.slice(0, 2);
  act("sit");
  act("grill");
  assert.ok(s.toast?.fish);
  act("eat");
  assert.ok(s.toast, "nobody eats it raw");
  run(18);
  assert.equal(crisp(s.toast.t), "done");
  act("eat");
  assert.equal(s.grilled.done, 1);

  const day = town(560),
    k = profiles.findIndex((p) => p.name === "Karim Haddad");
  Object.assign(day.me, { room: "bakery", pos: [-1, -1.2] });
  Object.assign(day.s.people[k], { room: "bakery", pos: [-1.7, -3.1] });
  day.s.people[k].wait = 500;
  day.s.people[k].trip = null;
  for (let i = 0; i <= kneads; i++) day.act("bake");
  assert.equal(day.s.bake.step, "shape");
  day.act("bake", { shape: "braid" });
  day.run(15);
  assert.equal(crust(day.s.bake.t), "golden");
  day.act("bake");
  assert.equal(day.s.loaves.golden, 1);
});
test("everyone has one birthday a year, and cake is served to them", () => {
  const all = Array.from({ length: 28 }, (_, d) => birthdays(d * 1440)).flat();
  assert.equal(new Set(all).size, 50);
  assert.equal(all.length, 50);
  const { s, act, run } = town(700);
  act("skip", { key: "birthday" });
  s.speed = 4;
  run(35);
  assert.ok(eventAt(s.time, "birthday"));
  const [who] = birthdays(s.time);
  assert.equal(s.people[who].target, "supper");
});
test("chairs come out for the concert only", () => {
  const { s, me, act, run } = town(700);
  const chair = seats.find((q) => q.during === "concert");
  me.pos = [chair.at[0], chair.at[1] + 0.7];
  assert.ok(free(me.pos));
  assert.notEqual(seatNear(s, me)?.during, "concert");
  act("skip", { key: "concert" });
  s.speed = 4;
  run(35);
  const on = s.people.filter((p) => p.target === "concert" && p.at).length;
  assert.ok(on >= 5, on + " in the audience");
  for (const name of ["Kwame Mensah", "Lars Berg", "Samuel Okafor"]) {
    const p = s.people[profiles.findIndex((q) => q.name === name)];
    assert.equal(p.target, "concert", name);
  }
});
test("the wreck lies where a swimmer can look down on it", () => {
  assert.ok(swimmable(wreck) && deepAt(wreck) > 2.5 && deepAt(wreck) < 6);
});
test("characters to choose from are no resident's double", () => {
  assert.equal(new Set(looks.map((l) => l.avatar)).size, looks.length);
  for (const g of ["man", "woman"])
    assert.equal(looks.filter((l) => l.gender === g).length, 8);
  looks.forEach(({ avatar }, k) => {
    assert.ok(
      existsSync(`assets/people/${avatar.replace(/_b$/, "")}.glb`),
      avatar,
    );
    assert.ok(existsSync(`assets/people/${avatar}_body.webp`), avatar);
    assert.ok(existsSync("." + portraitOf(k)), avatar);
    // Ferry passengers come and go, and may share a face with a visitor.
    assert.ok(
      folkList.every((p) => p.tourist || p.avatar !== avatar),
      avatar,
    );
  });
  const { s, act } = town();
  act("look", { avatar: looks[3].avatar });
  assert.equal(s.look, 3);
  act("look", { avatar: "../secret" });
  assert.equal(s.look, 3);
});
