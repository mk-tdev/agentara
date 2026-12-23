import test from "node:test";
import assert from "node:assert/strict";
import { visitorId, spots, distance, free } from "../src/map.js";
import { rooms, walkable } from "../src/rooms.js";
import { seats, seatNear } from "../src/seats.js";
import { fleet, afloat, landfall, boatNear, onDeck } from "../src/water.js";
import { boats, ashore, places } from "../src/crossing.js";
import { benches } from "../src/town.js";
import { fresh, simulation } from "../server/simulation.mjs";
const town = (time = 600) => {
  const s = fresh(time),
    sim = simulation(s, { restock: async () => ({}) });
  sim.command({ action: "enter" });
  return {
    s,
    sim,
    me: s.people[visitorId],
    act: (action, more) => sim.command({ action, ...more }),
  };
};
test("every seat has somewhere to stand within reach", () => {
  for (const seat of seats.filter((q) => q.room !== "ferry")) {
    let ok = false;
    for (let r = 0.4; r < 1.7 && !ok; r += 0.15)
      for (let i = 0; i < 24 && !ok; i++)
        ok = walkable(seat.room, [
          seat.at[0] + r * Math.sin(i * 0.2618),
          seat.at[1] + r * Math.cos(i * 0.2618),
        ]);
    assert.ok(ok, `${seat.name} at ${seat.at} in ${seat.room}`);
  }
  for (const seat of seats.filter((q) => q.stand && q.room === "ferry"))
    assert.ok(onDeck(seat.stand));
});
test("sit on a bench, stay put, and get up by walking off", () => {
  const { s, me, act } = town();
  const [x, z] = benches[4];
  me.pos = [x, z + 1.1];
  assert.ok(free(me.pos));
  act("sit");
  assert.equal(me.pose, "sit");
  assert.equal(me.angle, 0);
  act("sit");
  act("move", { pos: [x, z + 1.3], angle: 0, room: null });
  assert.equal(me.at, null);
  act("sit");
  act("stand");
  assert.equal(me.pose, null);
  me.pos = spots.plaza.slice(0, 2);
  act("sit");
  assert.equal(me.at, null);
  assert.ok(s.inside);
});
test("nobody shares a chair", () => {
  const { s, me, act } = town();
  me.room = "coffee";
  const j = rooms.coffee.stations.findIndex((t) => t.at),
    seat = rooms.coffee.stations[j];
  // Clear the room first.
  for (const p of s.people)
    if (p !== me && (p.target === "coffee" || p.room === "coffee"))
      Object.assign(p, {
        target: "plaza",
        room: null,
        at: null,
        station: null,
      });
  me.pos = seat.pos.slice();
  assert.equal(seatNear(s, me).station, j);
  Object.assign(s.people[3], { room: "coffee", target: "coffee", station: j });
  assert.notEqual(seatNear(s, me)?.station, j);
  s.people[3].target = null;
  act("sit");
  assert.equal(me.station, j);
  assert.equal(me.target, "coffee");
});
test("take each boat out and step ashore again", () => {
  for (const [i, home] of fleet.entries()) {
    const { s, me, act } = town();
    assert.ok(afloat([home.x, home.z]), "aground at " + i);
    const dock = landfall([home.x, home.z]);
    // Some lie at anchor, out of reach of the shore.
    if (!dock) continue;
    me.pos = dock;
    assert.equal(boatNear(s, me.pos), i);
    act("launch");
    assert.equal(me.room, "lake");
    act("visit", { i: "coffee" });
    act("door");
    assert.equal(me.trip, null);
    let [x, z] = me.pos;
    while (z < 260) act("paddle", { pos: [x, (z += 2)], angle: 0 });
    assert.deepEqual(me.pos, [x, z]);
    act("paddle", { pos: [x, z + 40], angle: 0 });
    act("paddle", { pos: [NaN, z], angle: 0 });
    assert.equal(me.pos[1], z);
    act("land");
    assert.equal(me.room, "lake", "no stepping off mid-lake");
    while (z > home.z) act("paddle", { pos: [x, (z -= 2)], angle: Math.PI });
    act("land");
    assert.equal(me.room, null);
    assert.ok(free(me.pos));
  }
});
test("boats left on a far beach come home", () => {
  const { s, sim, me, act } = town();
  me.pos = landfall([fleet[1].x, fleet[1].z]);
  act("launch");
  const i = me.craft;
  me.pos = [70, 55];
  act("paddle", { pos: [70, 54.6], angle: 0 });
  act("land");
  assert.equal(s.craft[i].x, 70);
  me.pos = spots.plaza.slice(0, 2);
  s.time += 50;
  sim.tick(0.05);
  assert.equal(s.craft[i].x, fleet[i].x);
});
test("ride the ferry across, sit at the stern, and come back", () => {
  const { s, sim, me, act } = town(boats[0].arrive - 5);
  me.pos = ashore.slice();
  act("board");
  assert.equal(me.room, null, "no boat yet");
  s.time = boats[0].arrive + 2;
  act("board");
  assert.equal(me.room, "ferry");
  assert.ok(onDeck(me.pos));
  act("sit");
  assert.equal(me.at[1], -7.5);
  s.speed = 4;
  while (s.time < boats[0].leave + 5) sim.tick(0.05);
  act("disembark");
  assert.equal(me.room, "ferry", "no jumping overboard");
  assert.ok(me.at);
  while (s.time < boats[0].leave + 45) sim.tick(0.05);
  act("disembark");
  assert.equal(me.room, null, "a look round the far shore");
  assert.ok(free(me.pos) && me.pos[1] > 470);
  act("board");
  assert.equal(me.room, "ferry", "and back aboard");
  act("disembark", { town: true });
  assert.equal(me.room, null);
  assert.ok(distance(me.pos, ashore) < 5);
  assert.ok(places.every((p) => onDeck(p) || p[1] > 6));
});
test("chat with a fellow passenger without getting up", () => {
  const { s, sim, me, act } = town(boats[0].arrive + 1);
  me.pos = ashore.slice();
  act("board");
  act("sit");
  const i = visitorId + 1;
  Object.assign(s.people[i], { room: "ferry", pos: [me.pos[0], -6], at: null });
  act("talk", { i });
  assert.equal(s.chat, i);
  assert.ok(me.at);
  act("visit", { i: "coffee" });
  sim.tick(0.05);
  assert.equal(me.room, "ferry");
});
test("leaving the street view and coming back keeps you in your boat", () => {
  const { sim, me, act } = town();
  me.pos = landfall([fleet[0].x, fleet[0].z]);
  act("launch");
  act("leave");
  sim.tick(0.05);
  act("enter");
  sim.tick(0.05);
  assert.equal(me.room, "lake");
  const other = simulation(sim && town().s, {});
  assert.ok(other);
});
