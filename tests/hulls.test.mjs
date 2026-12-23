import test from "node:test";
import assert from "node:assert/strict";
import {
  fleet,
  hulls,
  gapTo,
  fend,
  lidAt,
  berth,
  swimmable,
} from "../src/water.js";
import { craft, plunge, wade } from "../src/water.js";
import { ferryAt } from "../src/crossing.js";
import { free, spots } from "../src/map.js";
import { beached } from "../src/town.js";
import { moorage, inside } from "../src/craft.js";

const lake = (time = 700) => ({ time, craft: craft() });
const nearest = (at, list) => Math.min(...list.map((h) => gapTo(h, at).d));

test("nobody can swim through a boat, from any side", () => {
  const list = hulls(lake());
  assert.equal(list.length, 13);
  let met = 0;
  for (const h of list.slice(0, -1))
    for (let k = 0; k < 24; k++) {
      const a = (k * Math.PI) / 12,
        dir = [-Math.sin(a), -Math.cos(a)];
      let at = [h.x + Math.sin(a) * 6, h.z + Math.cos(a) * 6];
      if (!swimmable(at) || nearest(at, list) < berth) continue;
      for (let i = 0; i < 400; i++) {
        const next = [at[0] + dir[0] * 0.05, at[1] + dir[1] * 0.05];
        if (!swimmable(next)) break;
        const to = fend(next, list, at);
        assert.ok(Math.hypot(to[0] - at[0], to[1] - at[1]) < 0.3, "no leaps");
        at = to;
        const d = nearest(at, list);
        assert.ok(d > berth - 0.01, `${h.x} from ${k}: ${d}`);
        if (d < berth + 0.05) met++;
      }
    }
  assert.ok(met > 1000, "touched the boats " + met);
});
test("bow and stern count as much as the middle", () => {
  const list = hulls(lake()).filter((h) => swimmable([h.x, h.z]));
  assert.equal(list.length, fleet.length + 1);
  for (const h of list)
    for (const p of h.rim) {
      const at = [h.x + (p[0] - h.x) * 0.95, h.z + (p[1] - h.z) * 0.95];
      assert.ok(gapTo(h, at).d < 0);
      assert.ok(nearest(fend(at, [h]), [h]) > berth - 0.01);
    }
});
test("the ferry shoulders a swimmer aside and never runs over them", () => {
  const f = ferryAt(790);
  let at = [f.x + 1, f.z];
  for (let t = 790; t < 800; t += 0.01) {
    const list = hulls(lake(t));
    at = fend(at, list);
    assert.ok(swimmable(at) && nearest(at, list) > berth - 0.01, "at " + t);
  }
  assert.ok(Math.hypot(at[0] - f.x - 1, at[1] - f.z) > 1);
});
test("a diver passes beneath, and cannot come up through the planks", () => {
  const list = hulls(lake()),
    h = list[3];
  assert.ok(lidAt([h.x, h.z], list) < -0.8);
  assert.equal(lidAt([h.x + 9, h.z], list), -0.55);
  assert.ok(swimmable([h.x, h.z]), "the town agrees");
});
test("jumping in and wading in never land on a boat", () => {
  const list = hulls(lake());
  for (const k of ["dock", "jetty", "beach"]) {
    const me = { pos: spots[k].slice(0, 2), angle: 0 };
    let to = wade(me);
    for (let i = 0; i < 60 && !to; i++) {
      me.pos[1] += 0.4;
      to = plunge(me);
    }
    assert.ok(to, k);
    assert.ok(nearest(to, list) > 0, k);
  }
});
test("boats pulled up on the grass are solid too", () => {
  for (const [x, z, a, , l] of beached)
    for (const k of [-l / 2 + 0.2, 0, l / 2 - 0.2])
      assert.ok(!free([x + Math.sin(a) * k, z + Math.cos(a) * k]));
});
test("boats at their moorings stay dry inside as they rock", () => {
  for (const [, , , , l] of beached) {
    const { L, wide, floor } = moorage(l),
      // The deepest the swell takes them, and how far that dips each edge.
      heave = 0.02 - 0.022,
      pitch = 0.014 * (L / 2),
      roll = 0.032 * inside(0.4, wide, floor.y);
    assert.ok(floor.y + heave - Math.max(pitch, roll) > 0.02, "length " + l);
    assert.ok(floor.short < 0.1, "boards reach both ends");
  }
});
