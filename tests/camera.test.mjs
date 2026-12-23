import test from "node:test";
import assert from "node:assert/strict";
import { height, sheet, drawnAt, skim, rise } from "../src/terrain.js";

test("the drawn ground matches the sheet of triangles at every corner", () => {
  const { xs, zs, tops } = sheet();
  for (let j = 0; j < zs.length; j += 7)
    for (let i = 0; i < xs.length; i += 7)
      assert.ok(
        Math.abs(drawnAt(xs[i], zs[j]) - tops[j * xs.length + i]) < 0.01,
      );
});
test("the overview camera never ends up inside a mountain", () => {
  let worst = 0;
  for (let x = -1040; x <= 1040; x += 6.3)
    for (let z = -1180; z <= 980; z += 6.3) {
      const eye = skim(x, z);
      worst = Math.max(worst, drawnAt(x, z) - height(x, z));
      // Clear of the ground, with room for the near edge of the picture.
      for (const [u, w] of [
        [0, 0],
        [0.3, 0],
        [-0.3, 0],
        [0, 0.3],
        [0, -0.3],
      ])
        assert.ok(eye - drawnAt(x + u, z + w) > 0.5, `${x} ${z}`);
      assert.ok(eye > 1);
    }
  assert.ok(worst > 1.1, "the old rule was not enough: " + worst);
});
test("far off, it looks over a slope and not into it", () => {
  let raised = 0;
  for (let k = 0; k < 400; k++) {
    const x = -600 + ((k * 137) % 1200),
      z = -900 + ((k * 251) % 1100),
      a = k * 0.7,
      dir = [Math.sin(a) * 0.99, -0.12, Math.cos(a) * 0.99],
      y = skim(x, z),
      up = rise([x, y, z], dir, 90);
    raised += up > 0;
    for (let t = 3; t <= 90; t += 3)
      assert.ok(
        y + up + dir[1] * t > drawnAt(x + dir[0] * t, z + dir[2] * t) + 1.9,
      );
  }
  assert.ok(raised > 50);
  assert.equal(rise([0, 200, 100], [0, -0.1, 1], 90), 0, "clear over the lake");
});
