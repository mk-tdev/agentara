import test from "node:test";
import assert from "node:assert/strict";
import { fresh, simulation } from "../server/simulation.mjs";
import {
  clear,
  distance,
  firm,
  free,
  spots,
  visitorId,
  wayfind,
} from "../src/map.js";
import { woods } from "../src/nature.js";
import { cattle, inland, pasture } from "../src/town.js";
import { drawnAt, height } from "../src/terrain.js";
import { afloat, boatNear, deepAt, fleet, swimmable } from "../src/water.js";
import { driftAt, driftLength, landable } from "../src/wonders.js";

const town = (time = 600) => {
  const s = fresh(time),
    sim = simulation(s, { restock: async () => ({}) }),
    me = s.people[visitorId];
  s.sky = { weather: "clear" };
  sim.command({ action: "enter" });
  return {
    s,
    me,
    act: (action, data) => sim.command({ action, ...data }),
    run: (t) => {
      for (let i = 0; i < t * 20; i++) sim.tick(0.05);
    },
  };
};
const north = [0, 16],
  south = [0, 520];

test("all the land around the lake joins up, on foot", () => {
  const q = 3,
    key = (a, b) => a * 10000 + b,
    seen = new Set([key(0, 5)]),
    edge = [[0, 5]];
  while (edge.length) {
    const [a, b] = edge.pop();
    for (const [u, v] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [-1, -1],
    ]) {
      const c = [a + u, b + v];
      if (Math.abs(c[0] * q) > 620 || c[1] * q < -300 || c[1] * q > 640)
        continue;
      if (seen.has(key(...c))) continue;
      if (!clear([a * q, b * q], [c[0] * q, c[1] * q])) continue;
      seen.add(key(...c));
      edge.push(c);
    }
  }
  let dry = 0,
    cut = 0;
  for (let a = -200; a <= 200; a++)
    for (let b = -95; b <= 210; b++) {
      const p = [a * q, b * q];
      // The island is reached by water.
      if (!free(p) || distance(p, [-124, 114]) < 20) continue;
      dry++;
      if (!seen.has(key(a, b))) cut++;
    }
  assert.ok(dry > 50000, "land " + dry);
  assert.ok(cut / dry < 0.002, `${cut} of ${dry} spots cut off`);
});
test("walk from the square round to the far shore and back", () => {
  for (const [a, b] of [
    [north, south],
    [south, north],
    [[-300, -50], north],
  ]) {
    const way = wayfind(a, b);
    assert.ok(way.length, `no way from ${a}`);
    assert.ok(distance(way.at(-1), b) < 0.01);
    let at = a;
    for (const p of way) {
      assert.ok(clear(at, p), `blocked before ${p}`);
      at = p;
    }
  }
});
test("the shore leaves no strip that is neither land nor water", () => {
  for (let i = 0; i < 360; i += 3) {
    const a = (i * Math.PI) / 180;
    let gap = 0;
    for (let k = 0.9; k < 1.1; k += 0.002) {
      const p = [430 * k * Math.sin(a), 278 + 230 * k * Math.cos(a)];
      if (free(p) || swimmable(p)) gap = 0;
      // Trees, houses and boats stand well back from this.
      else if (Math.abs(inland(...p)) < 6) gap++;
      assert.ok(gap * 0.7 < 6, `a barrier at ${p}`);
    }
  }
});
test("trunks in the far woods are solid, and stand on the drawn ground", () => {
  const list = woods();
  assert.ok(list.length > 10000);
  for (const [, x, z] of list.slice(0, 2000)) {
    assert.ok(!free([x, z]));
    if (Math.abs(x) > 175)
      assert.ok(Math.abs(height(x, z) - drawnAt(x, z)) < 1e-6);
  }
});
test("residents still keep to the town", () => {
  for (const p of [south, [-300, -50], [500, 300]]) {
    assert.ok(!firm(p));
  }
  assert.ok(firm(north));
});
test("swim right across the lake", () => {
  for (let z = 70; z < 500; z += 2) assert.ok(swimmable([20, z]), "at " + z);
});
test("climb into any boat from the water beside it", () => {
  for (const [i, home] of fleet.entries()) {
    const { s, me, act } = town();
    assert.ok(afloat([home.x, home.z]));
    let at = null;
    for (let k = 0; k < 24 && !at; k++) {
      const a = (k * Math.PI) / 12,
        c = [home.x + Math.sin(a) * 1.6, home.z + Math.cos(a) * 1.6];
      if (swimmable(c) && deepAt(c) > 0.3 && boatNear(s, c) === i) at = c;
    }
    assert.ok(at, "no way up to boat " + i);
    Object.assign(me, { room: "swim", pos: at });
    act("launch");
    assert.equal(me.room, "lake");
    assert.equal(me.craft, i);
    assert.deepEqual(me.pos, [home.x, home.z]);
    act("paddle", { pos: [home.x + 0.1, home.z], angle: home.a });
    assert.equal(me.pos[0], home.x + 0.1);
  }
});
test("bring a boat in anywhere on the shore, step off and walk away", () => {
  const { s, me, act, run } = town();
  for (let i = 0; i < 240; i++) {
    const a = (i * Math.PI) / 120,
      at = (k) => [430 * k * Math.sin(a), 278 + 230 * k * Math.cos(a)];
    // Straight in from open water until she grounds, past the island if need be.
    let k = 0.86;
    while (afloat(at(k + 0.001))) k += 0.001;
    if (distance(at(k), [-124, 114]) < 25) continue;
    s.craft[0] = { x: at(k)[0], z: at(k)[1], a, idle: null };
    Object.assign(me, { room: "lake", craft: 0, pos: at(k) });
    act("land");
    assert.equal(me.room, null, "stuck in the boat at " + at(k));
    const from = me.pos.slice(),
      out = Math.hypot(from[0], from[1] - 278),
      to = [
        [0, 1.2],
        [0.8, 0.8],
        [-0.8, 0.8],
      ]
        .map(([u, v]) => [
          from[0] + (from[0] * v - (from[1] - 278) * u) / out,
          from[1] + ((from[1] - 278) * v + from[0] * u) / out,
        ])
        .find((p) => clear(from, p));
    assert.ok(to, "hemmed in at " + from);
    act("move", { pos: to, angle: 0, room: null });
    assert.deepEqual(me.pos, to);
  }
  run(0.1);
});
test("the balloon comes down from anywhere, on dry land", () => {
  for (let d = 20; d < driftLength - 20; d += 60) {
    const { s, me, act, run } = town(420);
    me.pos = spots.balloon.slice(0, 2);
    act("balloon");
    assert.equal(me.room, "balloon");
    Object.assign(s.balloon, { d, at: null, y: 45 + height(...driftAt(d)) });
    run(0.1);
    act("descend");
    let t = 0;
    for (; me.room && t < 150; t++) run(1);
    assert.equal(me.room, null, "still up after two minutes from " + d);
    assert.ok(free(me.pos), "came down on " + me.pos);
    assert.ok(landable(s.balloon.at) || !s.balloon.at);
    assert.ok(t < 100, `${t} seconds to come down from ${d}`);
  }
});
test("change your mind on the way down and fly on", () => {
  const { s, me, act, run } = town(420);
  me.pos = spots.balloon.slice(0, 2);
  act("balloon");
  run(40);
  act("descend");
  run(4);
  act("burn");
  assert.equal(s.balloon.state, "fly");
  run(30);
  assert.equal(me.room, "balloon");
  assert.equal(s.balloon.at, null, "back on the breeze");
});
test("start over on the square from the middle of anything", () => {
  const from = {
    woods: ({ me }) => (me.pos = [-400, 100]),
    peak: ({ me }) => (me.pos = [70, -330]),
    swimming: ({ me }) => Object.assign(me, { room: "swim", pos: [20, 200] }),
    indoors: ({ me }) => Object.assign(me, { room: "coffee", pos: [0, 0] }),
    sledding: ({ s, me }) => {
      me.pos = spots.sled?.slice(0, 2) || me.pos;
      s.sled = { t: 1 };
    },
    riding: ({ s, me }) => {
      s.riding = true;
      me.pos = [-90, -60];
    },
    cycling: ({ s, me }) => {
      s.biking = true;
      me.pos = [-200, 0];
    },
    boating: ({ s, me, act }) => {
      Object.assign(me, { room: "swim", pos: [fleet[0].x + 1.5, fleet[0].z] });
      act("launch");
      for (let z = fleet[0].z; z < 200; z += 5)
        act("paddle", { pos: [fleet[0].x, z], angle: 0 });
      assert.ok(s.craft[0].z > 190);
    },
    flying: ({ me, act, run }) => {
      me.pos = spots.balloon.slice(0, 2);
      act("balloon");
      run(20);
      assert.equal(me.room, "balloon");
    },
    talking: ({ s }) => (s.chat = 3),
  };
  for (const [k, go] of Object.entries(from)) {
    const w = town(620);
    go(w);
    w.act("restart");
    assert.equal(w.me.room, null, k);
    assert.ok(distance(w.me.pos, spots.plaza) < 9, k + " to " + w.me.pos);
    assert.ok(free(w.me.pos), k);
    assert.ok(!w.s.riding && !w.s.biking && !w.s.sled && w.s.chat == null, k);
    assert.equal(w.s.craft[0].z, fleet[0].z, "the boat goes home");
    w.run(1);
    assert.equal(w.me.room, null, k);
    assert.ok(distance(w.me.pos, spots.plaza) < 9, k);
  }
});

test("walk in at the pasture gate and out on the far side", () => {
  const { x, z, w } = pasture,
    west = [x - w / 2 - 3, z],
    east = [x + w / 2 + 3, z];
  for (const side of [west, east])
    assert.ok(clear(side, [side[0] + (side === west ? 6 : -6), z]));
  assert.ok(!clear([x, z], [x, z - 20]), "the fence still stands");
  for (const [kind, u, v] of cattle) assert.ok(!free([u, v]), kind);
});
