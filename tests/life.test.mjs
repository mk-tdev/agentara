import test from "node:test";
import assert from "node:assert/strict";
import { fresh, simulation } from "../server/simulation.mjs";
import { walkable } from "../src/rooms.js";
import { profiles, visitorId } from "../src/map.js";

test("over two days everyone works, sleeps at home and stays on walkable ground", () => {
  const s = fresh(),
    sim = simulation(s, { restock: async () => ({}) }),
    jobs = new Set(),
    beds = new Set();
  s.speed = 4;
  for (let t = 0; t < 28800; t++) {
    sim.tick(0.05);
    for (let i = 0; i < visitorId; i++) {
      const p = s.people[i];
      if (!walkable(p.room, p.pos))
        assert.fail(`${profiles[i].name} at ${p.pos} in ${p.room}, tick ${t}`);
      if (p.last === profiles[i].work) jobs.add(i);
      if (p.pose === "sleep") {
        assert.equal(p.room, profiles[i].home, profiles[i].name);
        beds.add(i);
      }
    }
  }
  const missing = (set, list) =>
    list.filter((i) => !set.has(i)).map((i) => profiles[i].name);
  const all = [...profiles.keys()];
  assert.deepEqual(missing(beds, all), []);
  assert.deepEqual(
    missing(
      jobs,
      all.filter((i) => profiles[i].work),
    ),
    [],
  );
});
