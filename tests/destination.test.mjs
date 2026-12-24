import test from "node:test";
import assert from "node:assert/strict";
import { fresh, simulation } from "../server/simulation.mjs";
import { distance, visitorId, spots } from "../src/map.js";
import { rooms, walkable } from "../src/rooms.js";
import { guestView } from "../server/guests.mjs";
import { vacant } from "../server/movement.mjs";

test("Skip to destination completes only my current place trip and keeps the valley clock and people intact", () => {
  const s = fresh(582, 42),
    sim = simulation(s, {}),
    p = sim.primary.me;
  sim.command({ action: "enter" });
  const g = sim.attend(
    guestView(s, { id: 21, me: structuredClone(p), own: {} }),
  );
  g.command({ action: "enter" });
  for (const speed of [0, 1, 4]) {
    s.speed = speed;
    for (const i of [
      "coffee",
      "cinema",
      "park",
      "house0",
      "gym",
      "plaza",
      "summit",
      "library",
    ]) {
      sim.command({ action: "visit", i });
      assert.equal(p.trip.visit, i);
      const { route, pos } = p.trip;
      const before = structuredClone(
        s.people.filter((_, i) => i !== visitorId),
      );
      const guest = structuredClone(g.me);
      assert.equal(
        sim.command({ action: "finishVisit", route, pos: [0, 0], i: "pitch" }),
        undefined,
        i,
      );
      assert.equal(s.time, 582);
      assert.equal(s.speed, speed);
      assert.deepEqual(g.me, guest);
      assert.deepEqual(
        s.people.filter((_, i) => i !== visitorId),
        before,
      );
      assert.equal(p.room, rooms[i] ? i : null);
      assert.ok(walkable(p.room, p.pos) && vacant(s, p, p.room, p.pos));
      assert.ok(distance(p.pos, pos) < 2.6);
      assert.equal(p.trip, null);
      assert.deepEqual(p.path, []);
      assert.ok(sim.command({ action: "finishVisit", route }));
    }
  }
  g.command({ action: "visit", i: "library" });
  const at = p.pos.slice();
  assert.equal(
    g.command({ action: "finishVisit", route: g.me.trip.route }),
    undefined,
  );
  assert.deepEqual(p.pos, at);
  assert.ok(distance(p.pos, g.me.pos) >= 0.72);
});

test("Stale clicks, manual paths, pursuit and chat cannot be skipped", () => {
  const s = fresh(582, 81),
    sim = simulation(s, {}),
    p = sim.primary.me;
  sim.command({ action: "enter" });
  sim.command({ action: "visit", i: "coffee" });
  const old = p.trip.route,
    at = p.pos.slice();
  sim.command({ action: "visit", i: "library" });
  assert.ok(sim.command({ action: "finishVisit", route: old }));
  assert.equal(p.trip.visit, "library");
  sim.command({ action: "walk", pos: spots.park.slice(0, 2) });
  assert.ok(sim.command({ action: "finishVisit" }));
  sim.command({ action: "talk", i: 0 });
  assert.ok(sim.command({ action: "finishVisit", route: old }));
  assert.deepEqual(p.pos, at);
  sim.command({ action: "close" });
  sim.command({ action: "visit", i: "coffee" });
  const route = p.trip.route;
  sim.command({ action: "move", room: p.room, pos: at });
  assert.ok(sim.command({ action: "finishVisit", route }));
});
