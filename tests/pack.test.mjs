import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { makePack, laden } from "../src/pack.js";
import { cabinPlan } from "../src/wonders.js";

test("the backpack is on when you walk, and off in the water or a seat", () => {
  for (const p of [{}, { room: "ferry" }, { room: "bakery" }, { pose: "run" }])
    assert.ok(laden(p), JSON.stringify(p));
  for (const p of [
    { seated: true },
    { pose: "sleep" },
    { sled: true },
    { room: "swim" },
    { room: "sauna" },
    { room: "lake" },
    { room: "cable" },
  ])
    assert.ok(!laden(p), JSON.stringify(p));
});
test("it hangs behind the shoulders whichever way you face", () => {
  const pack = makePack(),
    scene = new T.Scene();
  for (const a of [0, 1.2, -2.5]) {
    const root = new T.Group(),
      bones = {};
    root.position.set(40, 3, -20);
    root.rotation.y = a;
    for (const [n, x, y] of [
      ["L_UpperArm", 0.17, 1.42],
      ["R_UpperArm", -0.17, 1.42],
      ["L_Thigh", 0.1, 0.92],
      ["R_Thigh", -0.1, 0.92],
    ]) {
      bones[n] = new T.Object3D();
      bones[n].position.set(x, y, 0);
      root.add(bones[n]);
    }
    scene.add(root);
    pack.wear({ root, bones, tall: 1.76 });
    assert.ok(pack.all.visible && pack.all.parent === root);
    const { x, y, z } = pack.all.position;
    assert.ok(Math.abs(x) < 0.001 && z < -0.08 && z > -0.12, `${x} ${z}`);
    assert.ok(y > 1.2 && y < 1.35);
  }
});
test("in the cable car, knees and feet stay inside the cabin", () => {
  const { wide, long, seat, bag, face } = cabinPlan,
    // Seated, the toes reach well under a meter ahead of the hips.
    toes = [seat[0] + Math.sin(face) * 0.8, 0, seat[2] + Math.cos(face) * 0.8];
  for (const [x, , z] of [seat, toes, bag])
    assert.ok(Math.abs(x) < wide / 2 && Math.abs(z) < long / 2, `${x} ${z}`);
});
