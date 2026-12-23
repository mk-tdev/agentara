import test from "node:test";
import assert from "node:assert/strict";
import { free } from "../src/map.js";
import { bearHomes, roads, warnings } from "../src/town.js";
import { trees } from "../src/nature.js";
import { height } from "../src/terrain.js";
const gap = (x, z, list) =>
  Math.min(...list.map((p) => Math.hypot(p[0] - x, p[1] - z)));
const trail = ["trail", "falls", "link"].flatMap((k) => roads[k].line);
test("warning signs stand on dry land, clear of the path and of each other", () => {
  assert.ok(warnings.length >= 10);
  warnings.forEach(([kind, x, z], i) => {
    const name = `${kind} sign at ${x}, ${z}`;
    assert.ok(height(x, z) > 0, name + " is in the water");
    assert.ok(gap(x, z, trail) > 1, name + " blocks the trail");
    assert.ok(!free([x, z]), name + " can be walked through");
    const others = warnings.filter((_, j) => j !== i).map((w) => w.slice(1, 3));
    assert.ok(gap(x, z, others) > 3, name + " is crowded");
    assert.ok(
      gap(
        x,
        z,
        trees.map((t) => [t[1], t[2]]),
      ) > 0.8,
      name + " is inside a tree",
    );
  });
});
test("bears live off the trail, in sight of it, with a sign on the way", () => {
  const signs = warnings.filter((w) => w[0] === "bear").map((w) => w.slice(1));
  for (const [x, z] of bearHomes) {
    const d = gap(x, z, trail);
    assert.ok(d > 12 && d < 35, `bear home ${x}, ${z} is ${d} m off the trail`);
    assert.ok(gap(x, z, signs) < 60, `no sign near ${x}, ${z}`);
    assert.ok(z < -85, "too close to the houses");
  }
});
