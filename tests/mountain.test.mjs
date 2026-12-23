import test from "node:test";
import assert from "node:assert/strict";
import { fresh, simulation } from "../server/simulation.mjs";
import { spots, route, clear, visitorId, profiles } from "../src/map.js";
import { height } from "../src/terrain.js";
import {
  hikes,
  checkpoints,
  elevation,
  feasible,
  minutes,
} from "../src/hikes.js";
import { places } from "../src/places.js";
import { follow } from "./helpers.mjs";

test("the trails climb steadily from checkpoint to checkpoint", () => {
  const summit = hikes.find((h) => h.key === "summit");
  const climb = summit.stops.map((s) => s.y);
  assert.deepEqual(
    climb,
    climb.toSorted((a, b) => a - b),
  );
  assert.ok(elevation("summit") > 300);
  for (const { name, line, stops, profile } of hikes) {
    assert.ok(
      stops.every((s) => places[s.key].about),
      name,
    );
    // Grade over ten meters of path. The rock steps at the top may be steeper.
    for (let i = 10; i < line.length; i++) {
      const run = profile[i][0] - profile[i - 10][0];
      if (run < 7) continue;
      const rise = Math.abs(height(...line[i]) - height(...line[i - 10]));
      const steps = name === "Summit Trail" && i > line.length - 118;
      assert.ok(
        rise / run < (steps ? 0.8 : 0.6),
        `${name} at ${line[i]}: ${(rise / run).toFixed(2)}`,
      );
    }
  }
});
test("every pair of checkpoints is connected on foot", () => {
  for (const a of checkpoints)
    for (const b of checkpoints)
      if (a !== b)
        follow(
          spots[a],
          spots[b],
          route(spots[a], spots[b]),
          clear,
          `${a} to ${b}`,
        );
});
test("walking to the summit collects the stamps along the way", () => {
  const s = fresh(),
    sim = simulation(s, {}),
    p = s.people[visitorId];
  s.speed = 0;
  sim.command({ action: "enter" });
  sim.command({ action: "visit", i: "summit" });
  for (let n = 0; p.trip && n < 12000; n++) sim.tick(0.05);
  assert.ok(
    Math.hypot(p.pos[0] - spots.summit[0], p.pos[1] - spots.summit[1]) < 2,
  );
  assert.deepEqual(Object.keys(s.stamps), [
    "trailhead",
    "clearing",
    "lookout",
    "eagle",
    "hut",
    "summit",
  ]);
});
test("hikers leave enough daylight to get home, and small children stay low", () => {
  const theo = profiles.find((p) => p.name === "Theo Martin"),
    leo = profiles.find((p) => p.name === "Leo Silva"),
    from = spots.plaza;
  assert.ok(feasible(theo, from, "summit", 480));
  assert.ok(!feasible(theo, from, "summit", 960));
  assert.ok(!feasible(theo, from, "summit", 200));
  assert.ok(!feasible(leo, from, "summit", 480));
  assert.ok(minutes(from, spots.summit) > 2 * minutes(from, spots.falls));
});
