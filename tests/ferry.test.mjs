import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import {
  ferryAt,
  boats,
  toWorld,
  toDeck,
  ashore,
  plank,
  queue,
  nextBoat,
} from "../src/crossing.js";
import { inland } from "../src/town.js";
import {
  folk,
  tourists,
  parties,
  spots,
  free,
  distance,
  visitorId,
  clear,
  route,
} from "../src/map.js";
import { fresh, simulation, upgrade } from "../server/simulation.mjs";
import { follow } from "./helpers.mjs";

test("the ferry sails smoothly, stays in deep water, and keeps its timetable", () => {
  let last = ferryAt(0);
  for (let t = 0.1; t < 2880; t += 0.1) {
    const f = ferryAt(t);
    assert.ok(distance([f.x, f.z], [last.x, last.z]) < 1.8, "jumped at " + t);
    const turn = Math.abs(Math.sin((f.a - last.a) / 2));
    assert.ok(turn < 0.03, "spun around at " + t);
    if (f.leg === "in" || f.leg === "out")
      assert.ok(inland(f.x, f.z) < -8, "aground at " + t);
    last = f;
  }
  for (const b of boats) {
    const f = ferryAt(b.arrive);
    assert.equal(f.leg, "here");
    assert.ok(distance(toWorld(f, plank), ashore) < 0.001);
    assert.equal(nextBoat(b.arrive - 1), b.arrive);
  }
  const f = ferryAt(570);
  assert.ok(distance(toDeck(f, toWorld(f, [1, 4])), [1, 4]) < 1e-9);
  assert.equal(nextBoat(1300), 1440 + boats[0].arrive);
});
test("travelers are distinct people with somewhere to go", () => {
  assert.equal(folk.length, visitorId + 1 + tourists.length);
  assert.equal(
    new Set(folk.filter(Boolean).map((p) => p.avatar)).size,
    folk.length - 1,
  );
  assert.equal(
    new Set(folk.filter(Boolean).map((p) => p.name.split(" ")[0])).size,
    folk.length - 1,
  );
  for (const p of tourists) {
    assert.ok(
      p.likes.every((k) => spots[k]),
      p.name,
    );
    assert.ok(spots[p.home], p.name);
    assert.ok(
      existsSync(`assets/people/${p.avatar.replace(/_(b|c|aged)$/, "")}.glb`),
      p.name,
    );
  }
  for (const p of parties)
    assert.ok(
      p.members.some((i) => !folk[i].minor),
      p.name,
    );
  for (const q of [...queue, ashore]) {
    assert.ok(free(q));
    follow(q, spots.plaza, route(q, spots.plaza), clear, "pier");
  }
});
test("a town saved before the ferry keeps its people and gains the travelers", () => {
  const old = fresh(700);
  old.people.length = visitorId + 1;
  old.people[3].notes = ["kept"];
  const s = upgrade(old);
  assert.equal(s, old);
  assert.equal(s.people.length, folk.length);
  assert.deepEqual(s.people[3].notes, ["kept"]);
  simulation(s, {});
});
test("passengers cannot be talked to at sea, and a missed boat means a night at the inn", () => {
  const s = fresh(560),
    sim = simulation(s, { restock: async () => ({}) }),
    i = parties[0].members[0],
    p = s.people[i];
  sim.tick(0.05);
  assert.equal(p.room, "ferry");
  sim.command({ action: "enter" });
  sim.command({ action: "talk", i });
  assert.equal(s.walkingTo, undefined);
  sim.command({ action: "leave" });
  s.speed = 4;
  while (s.time < 720) sim.tick(0.05);
  // The evening boat is about to go, and they are nowhere near it.
  s.time = boats[2].leave - 1;
  while (s.time < 1440) sim.tick(0.05);
  assert.equal(p.room, "inn");
  assert.equal(p.until, 1440 + boats[0].leave);
  while (s.time < 1440 + boats[0].leave + 45) sim.tick(0.05);
  assert.equal(p.room, "away");
});
