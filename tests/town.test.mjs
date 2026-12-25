import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { profiles, spots, free, clear, route, visitorId } from "../src/map.js";
import { blocks, products, shore } from "../src/town.js";
import { rooms } from "../src/rooms.js";
import { places } from "../src/places.js";
import { height } from "../src/terrain.js";
import { follow } from "./helpers.mjs";

test("fifty residents, of every age, each a different person", () => {
  assert.equal(profiles.length, 50);
  assert.equal(visitorId, 50);
  for (const field of ["name", "avatar", "story", "goal"])
    assert.equal(new Set(profiles.map((p) => p[field])).size, 50, field);
  const ages = profiles.map((p) => p.age);
  for (const [from, to] of [
    [0, 12],
    [13, 19],
    [20, 39],
    [40, 64],
    [65, 100],
  ])
    assert.ok(
      ages.filter((a) => a >= from && a <= to).length >= 3,
      `ages ${from} to ${to}`,
    );
});
test("every resident has a real home, workplace, haunts and relationships", () => {
  profiles.forEach((p, i) => {
    assert.ok(rooms[p.home], p.name);
    assert.ok(!p.work || spots[p.work], p.name);
    assert.ok(p.likes.length && p.likes.every((k) => spots[k]), p.name);
    assert.ok(
      p.family.every((j) => j !== i && profiles[j].home === p.home),
      p.name,
    );
    assert.ok(
      p.ties.every((t) => t.i !== i && profiles[t.i] && t.note),
      p.name,
    );
    const base = p.avatar.replace(/_(b|aged)$/, "");
    assert.ok(existsSync(`assets/people/${base}.glb`), base);
  });
  for (const key of new Set(profiles.map((p) => p.home))) {
    const adults = profiles.filter((p) => p.home === key && !p.minor);
    assert.ok(adults.length, key + " has no adult");
    const beds = rooms[key].stations.filter((s) => s.pose === "sleep").length;
    assert.ok(beds >= profiles.filter((p) => p.home === key).length, key);
  }
});
test("every place has a name and a description", () => {
  for (const k of Object.keys(spots)) {
    assert.ok(places[k].title, k);
    assert.ok(places[k].about, k);
  }
  for (const k of Object.keys(products))
    assert.ok(rooms[k] || ["market", "stables"].includes(k), k);
});
test("buildings stand on dry land and do not overlap", () => {
  const corners = (b) =>
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([i, j]) => {
      const x = (i * b.w) / 2,
        z = (j * b.d) / 2;
      return [
        b.x + x * Math.cos(b.a) + z * Math.sin(b.a),
        b.z - x * Math.sin(b.a) + z * Math.cos(b.a),
      ];
    });
  const shapes = blocks.map(corners);
  // Two rectangles are apart if some edge direction separates them.
  const apart = (p, q) =>
    [p, q].some((shape) =>
      [0, 1].some((e) => {
        const n = [
          shape[e + 1][0] - shape[e][0],
          shape[e + 1][1] - shape[e][1],
        ];
        const span = (s) => s.map((c) => c[0] * n[0] + c[1] * n[1]);
        return (
          Math.max(...span(p)) < Math.min(...span(q)) ||
          Math.max(...span(q)) < Math.min(...span(p))
        );
      }),
    );
  blocks.forEach((b, i) => {
    if (b.key !== "boathouse")
      for (const [x, z] of shapes[i]) assert.ok(z < shore(x), b.key);
    for (let j = i + 1; j < blocks.length; j++)
      assert.ok(apart(shapes[i], shapes[j]), b.key + " meets " + blocks[j].key);
  });
});
test("every place can be reached on foot, there and back", () => {
  for (const a of ["plaza", "pier", "lookout"])
    for (const b of Object.keys(spots)) {
      assert.ok(free(spots[b]), b);
      assert.ok(Number.isFinite(height(spots[b][0], spots[b][1])), b);
      const there = route(spots[a], spots[b]);
      follow(spots[a], spots[b], there, clear, `${a} to ${b}`);
      const back = route(spots[b], spots[a]);
      follow(spots[b], spots[a], back, clear, `${b} to ${a}`);
    }
});
