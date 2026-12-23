import test from "node:test";
import { hull, clearance } from "../src/water.js";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import * as T from "three";
import { free, underfoot, visitorId } from "../src/map.js";
import { bounds } from "../src/town.js";

import { kinds } from "../src/sound.js";
import { fleet, craft } from "../src/water.js";

import { makeCraft } from "../src/craft.js";

test("every kind of ground has a footstep", () => {
  const seen = new Set();
  for (let x = bounds.west; x < bounds.east; x += 1.5)
    for (let z = bounds.north; z < bounds.south; z += 1.5)
      if (free([x, z])) seen.add(underfoot(x, z));
  assert.ok(seen.size >= 5);
  for (const k of seen) assert.ok(kinds[k], "no sound for " + k);
});
test("every sound the town asks for exists", () => {
  for (const f of readdirSync("src"))
    for (const [, k] of readFileSync("src/" + f, "utf8").matchAll(
      /\bcue\(\s*"(\w+)"/g,
    ))
      assert.ok(kinds[k], `${f} asks for ${k}`);
});
// Row and paddle with a stand-in for the water that writes down what it feels.
function trip(kind) {
  const felt = { splash: 0, touch: 0, drop: 0 },
    stir = { hull() {} };
  for (const k in felt) stir[k] = () => felt[k]++;
  const any = new Proxy({}, { get: () => new T.MeshBasicMaterial() }),
    materials = { timber: any.a, metal: any.a, hull: any.a },
    boats = makeCraft(new T.Scene(), materials, stir),
    i = fleet.findIndex((f) => f.kind === kind),
    me = { room: "lake", craft: i, pos: [0, 200], angle: 0 },
    s = { people: [], craft: craft() },
    ferry = { x: 900, z: 900, a: 0, way: 0 },
    c = boats.list[i],
    reach = kind === "kayak" ? 1.12 : 1.95,
    v = new T.Vector3();
  s.people[visitorId] = me;
  const run = (seconds, input) => {
    let low = 9,
      high = -9;
    for (let t = 0; t < seconds; t += 1 / 60) {
      boats.drive(me, kind, input, 1 / 60, false, ferry, []);
      boats.update(s, 1 / 60, t, ferry);
      c.blades[0].localToWorld(v.set(reach, 0, 0));
      low = Math.min(low, v.y);
      high = Math.max(high, v.y);
    }
    return { low, high };
  };
  return { felt, run, me, boats, s, ferry };
}
for (const kind of ["rowboat", "kayak"])
  test(`${kind} blades go under, splash and come out again`, () => {
    const { felt, run, me } = trip(kind);
    run(1, null);
    felt.splash = felt.drop = 0;
    run(2, [0, -1]);
    const { low, high } = run(5, [0, -1]);
    assert.ok(low < -0.08 && low > -0.4, "lowest " + low);
    assert.ok(high > 0.12, "highest " + high);
    assert.ok(felt.splash >= 5, "splashes " + felt.splash);
    assert.ok(felt.drop > 40, "drops " + felt.drop);
    assert.ok(me.pos[1] > 206, "went " + me.pos[1]);
  });
test("boats are solid from bow to stern, whichever way they meet", () => {
  for (const [a, dx] of [
    [0, 0],
    [0, 0.9],
    [Math.PI / 2, 0],
    [Math.PI / 2, 1.8],
    [2.3, 1],
  ]) {
    const { me, boats, ferry } = trip("rowboat"),
      other = hull("kayak", dx, 208, a),
      gap = () => clearance(hull("rowboat", ...me.pos, me.angle), [other]);
    let near = 99;
    const row = (n, input) => {
      for (let i = 0; i < n; i++) {
        boats.drive(me, "rowboat", input, 1 / 60, false, ferry, [other]);
        near = Math.min(near, gap());
      }
    };
    row(1500, [0, -1]);
    assert.ok(near > 0 && near < 0.3, `${a} ${dx}: came within ${near}`);
    // Swinging the bow around does not cut through it either.
    row(300, [1, 0]);
    row(300, [-1, 0]);
    assert.ok(near > 0, `${a} ${dx}: swung within ${near}`);
    row(900, [0, 1]);
    assert.ok(gap() > 1.5, "could back away");
  }
});
