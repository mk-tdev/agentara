import test from "node:test";
import assert from "node:assert/strict";
import { visitorId, spots, distance } from "../src/map.js";
import { rooms, walkable, line, roped } from "../src/rooms.js";
import {
  chambers,
  entering,
  hatch,
  ladder,
  leaving,
  air,
  floorAt,
} from "../src/caverns.js";
import {
  brink,
  descent,
  edge,
  faceAt,
  foot,
  lasts,
  line as route,
  meeting,
  onRungs,
  reach,
  spaced,
  stages,
  step,
  top,
} from "../src/cliff.js";
import { drawnAt } from "../src/terrain.js";
import { laden } from "../src/pack.js";
import { fresh, simulation } from "../server/simulation.mjs";
import { follow } from "./helpers.mjs";

function visit(pos, room = null) {
  const s = fresh(600),
    sim = simulation(s, {}),
    me = s.people[visitorId];
  s.speed = 0;
  s.sky = { ...s.sky, weather: "clear" };
  sim.command({ action: "enter" });
  Object.assign(me, { pos: [...pos], room });
  const run = (seconds, until) => {
    for (let t = 0; t < seconds * 20 && !until?.(); t++) sim.tick(0.05);
  };
  return {
    s,
    sim,
    me,
    run,
    go: (action, more) => sim.command({ action, ...more }),
  };
}

test("every chamber of the cave can be walked to, and has a roof", () => {
  const from = rooms.cave.entry.slice(0, 2);
  assert.ok(walkable("cave", from));
  for (const c of chambers) {
    let to = null;
    for (let r = 0; r < 5 && !to; r += 0.4)
      for (let a = 0; a < 16 && !to; a++) {
        const p = [c.x + Math.sin(a * 0.4) * r, c.z + Math.cos(a * 0.4) * r];
        if (walkable("cave", p)) to = p;
      }
    follow(
      from,
      to,
      rooms.cave.route(from, to),
      (a, b) => line("cave", a, b),
      c.key,
    );
    const y = floorAt(...to);
    assert.ok(air(to[0], y + 1.9, to[1]) > 0, c.key + " is too low");
  }
});
test("chambers are noted once, when you first stand in them", () => {
  const { s, me, run } = visit(rooms.cave.entry.slice(0, 2), "cave");
  for (const c of [chambers[0], chambers[3], chambers[0]]) {
    me.pos = [c.x + c.rx * 0.5, c.z];
    run(0.2);
  }
  assert.deepEqual(Object.keys(s.delved).sort(), ["glow", "lake"]);
});
test("the ladder joins the last chamber to the mountain", () => {
  const { me, go } = visit(ladder, "cave");
  go("ladder");
  assert.equal(me.room, null);
  assert.ok(distance(me.pos, hatch) < 0.1 && walkable(null, me.pos));
  go("ladder");
  assert.equal(me.room, "cave");
  assert.ok(walkable("cave", me.pos));
});
test("walking into the mouth goes in, and only that way around", () => {
  assert.ok(entering([50, -225.6], Math.PI));
  assert.ok(!entering([50, -225.6], 0));
  assert.ok(!entering(spots.cave, Math.PI));
  assert.ok(leaving([0, 36.3], 0));
  assert.ok(!leaving(rooms.cave.entry, Math.PI));
  // Wherever the walk triggers it, the door is within reach.
  for (const x of [48.7, 50, 51.3])
    assert.ok(distance([x, -225.4], spots.cave) < 1.98);
});
test("torch, umbrella and helmet come out and go back", () => {
  const { s, go, run } = visit(spots.plaza);
  go("torch");
  go("helmet");
  go("umbrella", { open: true });
  assert.deepEqual([s.torch, s.helmet, s.brolly], [true, true, true]);
  go("torch");
  go("helmet");
  go("umbrella", { open: false });
  assert.deepEqual([s.torch, s.helmet, s.brolly], [false, false, false]);
  // Out of the rain, whether it opens by itself is up to the weather again.
  run(0.2);
  assert.equal(s.brolly, null);
});
test("the ferrata goes up the rock without a gap", () => {
  let last = faceAt(0);
  assert.ok(distance([last.x, last.z], foot) < 0.2);
  for (let d = 0.5; d <= reach; d += 0.5) {
    const p = faceAt(d);
    assert.ok(
      Math.hypot(p.x - last.x, p.y - last.y, p.z - last.z) < 0.6,
      "at " + d,
    );
    if (!p.bridge)
      assert.ok(
        Math.abs(p.y - drawnAt(p.x, p.z)) < 0.5,
        "off the rock at " + d,
      );
    last = p;
  }
  const end = faceAt(reach);
  assert.ok(distance([end.x, end.z], top) < 0.3);
  assert.ok(end.y - faceAt(0).y > 150);
});
test("nobody stands upright on the steep parts of the ferrata", () => {
  for (let d = 0.8; d <= reach - 0.8; d += 0.1) {
    const p = faceAt(d),
      a = faceAt(d - 0.8),
      b = faceAt(d + 0.8),
      slope = Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z));
    if (!a.bridge && !b.bridge && slope > 0.66)
      assert.ok(onRungs(p), "standing on a slab at " + d.toFixed(1));
  }
  // Rungs are set on whole steps of the route, where hands look for them.
  const n = spaced / step;
  assert.ok(Math.abs(n - Math.round(n)) < 1e-9);
  assert.ok(route.some(onRungs));
});
test("you climb it, change your mind, and are lowered to the foot", () => {
  const { s, me, go, run } = visit(foot);
  go("ferrata");
  assert.equal(me.room, "ferrata");
  assert.ok(s.helmet && roped(me));
  go("helmet");
  assert.ok(s.helmet, "the helmet stays on");
  run(5);
  assert.equal(s.ferrata.d, 0, "nothing moves until you do");
  go("climb", { go: 1 });
  run(20);
  assert.ok(s.ferrata.d > 20);
  go("climb", { go: 0 });
  const held = s.ferrata.d;
  run(5);
  assert.equal(s.ferrata.d, held);
  go("lower");
  run(30, () => !me.room);
  assert.equal(me.room, null);
  assert.ok(distance(me.pos, foot) < 3 && walkable(null, me.pos));
  assert.ok(!s.climbs);
});
test("the whole ferrata comes out on the meadow, and counts", () => {
  const { s, me, go, run } = visit(foot);
  go("ferrata");
  go("climb", { go: 1, quick: true });
  run(130, () => !me.room);
  assert.equal(me.room, null);
  assert.ok(distance(me.pos, top) < 3 && walkable(null, me.pos));
  assert.equal(s.climbs, 1);
});
test("each drop in the canyon ends where the next begins", () => {
  stages.forEach((d, i) => {
    const end = descent(i, lasts(i));
    if (i + 1 < stages.length) {
      const next = edge(i + 1);
      assert.ok(
        Math.hypot(end.x - next.x, end.y - next.y, end.z - next.z) < 0.35,
        "after drop " + (i + 1),
      );
    }
    let last = descent(i, 0);
    for (let t = 0.05; t < d.down; t += 0.05) {
      const p = descent(i, t);
      assert.ok(
        Math.hypot(p.x - last.x, p.y - last.y, p.z - last.z) < 1.4,
        `${i} ${t}`,
      );
      last = p;
    }
  });
});
test("nine drops from the meadow to the pool, one at a time", () => {
  const { s, me, go, run } = visit(meeting);
  go("canyon");
  assert.equal(me.room, "canyon");
  for (let i = 0; i < stages.length; i++) {
    run(2);
    assert.deepEqual([s.canyon.i, s.canyon.go], [i, false]);
    go("drop");
    run(30, () => !s.canyon?.go);
  }
  assert.equal(me.room, null);
  assert.ok(distance(me.pos, meeting) < 3 && walkable(null, me.pos));
  assert.equal(s.descents, 1);
});
test("you can climb out before any drop", () => {
  for (let i = 0; i < stages.length; i++) {
    const { s, me, go } = visit(brink);
    go("canyon");
    s.canyon.i = i;
    const at = edge(i);
    me.pos = [at.x, at.z];
    go("bail");
    assert.equal(me.room, null, "pool " + i);
    assert.ok(walkable(null, me.pos), "pool " + i);
  }
});
test("starting over works from the rope, and thunder keeps you off it", () => {
  for (const [at, what] of [
    [foot, "ferrata"],
    [brink, "canyon"],
  ]) {
    const { s, me, go, run } = visit(at);
    s.sky = { ...s.sky, weather: "storm" };
    assert.match(go(what), /thunder/);
    assert.equal(me.room, null);
    s.sky = { ...s.sky, weather: "clear" };
    go(what);
    assert.equal(me.room, what);
    go("restart");
    run(0.2);
    assert.equal(me.room, null);
    assert.deepEqual([s.ferrata, s.canyon], [null, null]);
    assert.ok(distance(me.pos, spots.plaza) < 20);
  }
});
test("leaving the valley from the rope sets you down", () => {
  for (const [at, what] of [
    [foot, "ferrata"],
    [brink, "canyon"],
  ]) {
    const { me, go, run } = visit(at);
    go(what);
    go("leave");
    run(40);
    assert.equal(me.room, null, what);
  }
});
test("the backpack stays behind in the canyon", () => {
  assert.ok(laden({ room: "ferrata" }));
  assert.ok(!laden({ room: "canyon" }));
});
