import test from "node:test";
import assert from "node:assert/strict";
import { fresh, simulation, nearby, upgrade } from "../server/simulation.mjs";
import { rooms, walkable, nearPerson } from "../src/rooms.js";
import { visitorId, folk, spots, distance } from "../src/map.js";

const run = (sim, done, limit) => {
  for (let n = 0; n < limit && !done(); n++) sim.tick(0.05);
  assert.ok(done(), "took too long");
};
test("walk up to someone, talk, and go for a walk together", () => {
  const s = fresh(),
    sim = simulation(s, {});
  sim.command({ action: "enter" });
  sim.command({ action: "speed", speed: 0 });
  const i = s.people.findIndex((p) => !p.room);
  sim.command({ action: "talk", i });
  run(sim, () => s.chat === i, 3000);
  assert.ok(nearby(s, i));
  assert.equal(s.time, 582);
  sim.command({ action: "invite", i });
  assert.equal(s.companion, i);
  run(sim, () => s.companion == null, 4000);
  assert.ok(nearby(s, i));
  assert.match(s.people[i].log[0].text, /Walked with you/);
});
test("meet someone indoors and walk out with them", () => {
  const s = fresh(),
    sim = simulation(s, {}),
    p = s.people[visitorId];
  s.speed = 0;
  sim.command({ action: "enter" });
  const i = s.people.findIndex((q) => q.room === "coffee");
  assert.ok(i >= 0);
  sim.command({ action: "talk", i });
  run(sim, () => s.chat === i, 3000);
  assert.equal(p.room, "coffee");
  sim.command({ action: "invite", i });
  run(sim, () => s.companion == null, 5000);
  assert.equal(p.room, null);
  assert.equal(s.people[i].room, null);
});
test("reported steps are refused through walls, over water, or too far", () => {
  const s = fresh(),
    sim = simulation(s, {}),
    p = s.people[visitorId];
  const at = () => p.pos.slice();
  sim.command({ action: "move", pos: [1.5, 12.4] });
  assert.deepEqual(at(), [1.5, 13.4], "not in town yet");
  sim.command({ action: "enter" });
  sim.command({ action: "move", pos: [1.5, 12.4], angle: 1 });
  assert.deepEqual(at(), [1.5, 12.4]);
  for (const pos of [[1.5, 40], [NaN, 0], [1], "x"]) {
    sim.command({ action: "move", pos });
    assert.deepEqual(at(), [1.5, 12.4]);
  }
  sim.command({ action: "move", pos: [1.5, 11.4], room: "coffee" });
  assert.deepEqual(at(), [1.5, 12.4]);
  p.room = "coffee";
  p.pos = rooms.coffee.entry.slice();
  const outside = [0, rooms.coffee.d / 2 + 0.5];
  assert.ok(!walkable("coffee", outside));
  sim.command({ action: "move", pos: outside, room: "coffee" });
  assert.deepEqual(at(), rooms.coffee.entry);
});
test("people in different rooms are never near each other", () => {
  const s = fresh(),
    [a, b] = s.people;
  Object.assign(a, { room: "coffee", pos: [0, 0] });
  Object.assign(b, { room: "cinema", pos: [0, 0] });
  assert.ok(!nearPerson(a, b, 5));
  b.room = "coffee";
  assert.ok(nearPerson(a, b, 5));
});
test("skip to morning works once, and keeps the date", () => {
  const s = fresh(1480),
    sim = simulation(s, {});
  sim.command({ action: "morning" });
  assert.equal(s.time, 1860);
  sim.tick(0.05);
  sim.command({ action: "morning" });
  assert.equal(s.time, 1860.025);
});
test("a save from another town plan starts afresh, a current one is kept", () => {
  const s = fresh(700);
  assert.equal(upgrade(s), s);
  const next = upgrade({ ...s, world: undefined, time: 9999 });
  assert.equal(next.time, 582);
  assert.equal(next.people.length, folk.length);
  assert.ok(distance(next.people[visitorId].pos, spots.plaza) < 20);
});
