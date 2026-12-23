import { publicSpots } from "../src/town.js";
import { seatNear } from "../src/seats.js";
import test from "node:test";
import assert from "node:assert/strict";
import {
  visitorId,
  spots,
  distance,
  free,
  profiles,
  clear,
} from "../src/map.js";
import { gatherings, castFrom, bite, species, lit } from "../src/gatherings.js";
import { seats } from "../src/seats.js";
import { afloat } from "../src/water.js";
import { cove } from "../src/town.js";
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
test("the logs and the fishing rail can be reached, without crowding", () => {
  for (const [key, g] of Object.entries(gatherings))
    g.stations.forEach((a, i) => {
      assert.ok(free(a.pos), key + i);
      for (const b of g.stations.slice(i + 1))
        assert.ok(distance(a.pos, b.pos) > 0.75, key);
    });
  assert.ok(gatherings.campfire.room < gatherings.campfire.stations.length);
});
test("cast, wait for a bite, land a fish and let it go", () => {
  const { s, sim, me, act } = town();
  me.pos = spots.jetty.slice(0, 2);
  me.angle = 0;
  act("cast");
  assert.equal(s.fishing.state, "wait");
  assert.equal(me.pose, "fish");
  assert.ok(afloat(s.fishing.at));
  act("cast");
  while (s.fishing.state === "wait") sim.tick(0.05);
  // Left alone, it gets away, and the line stays in the water.
  while (s.fishing.state === "bite") sim.tick(0.05);
  assert.equal(s.fishing.state, "wait");
  while (s.fishing.state === "wait") sim.tick(0.05);
  act("reel");
  assert.equal(s.fishing.state, "landed");
  assert.equal(s.catches.length, 1);
  assert.ok(species.some((f) => f.kind === s.catches[0].kind));
  act("cast");
  assert.equal(s.fishing.state, "wait");
  act("reel");
  assert.equal(s.fishing, null);
  assert.equal(me.pose, null);
  assert.equal(s.catches.length, 1);
});
test("walking off, sitting elsewhere or leaving puts the rod away", () => {
  const { s, sim, me, act } = town();
  me.pos = spots.jetty.slice(0, 2);
  act("cast");
  act("move", { pos: [me.pos[0], me.pos[1] - 1], angle: 0, room: null });
  sim.tick(0.05);
  assert.equal(s.fishing, null);
  assert.equal(me.pose, null);
  act("cast");
  assert.ok(s.fishing);
  act("leave");
  sim.tick(0.05);
  assert.equal(s.fishing, null);
  me.pos = spots.plaza.slice(0, 2);
  act("enter");
  act("cast");
  assert.equal(s.fishing, null, "no fishing in the square");
});
test("fish from a seat on the edge of any pier", () => {
  for (const seat of seats.filter((q) => q.name.startsWith("the edge"))) {
    const spot = castFrom({
      pos: [seat.at[0], seat.at[1] - 0.9],
      at: seat.at,
      angle: seat.angle,
    });
    if (Math.abs(seat.at[0]) > 40) assert.ok(spot, String(seat.at));
  }
  assert.ok(bite(() => 0.999).kind === "Gustav");
});
test("a few people spend the evening at the fire, with room for you", () => {
  const { s, sim, me, act } = town(1105);
  s.speed = 4;
  const came = new Set();
  let most = 0;
  while (s.time < 1330) {
    sim.tick(0.05);
    const there = s.people.flatMap((p, i) =>
      i < visitorId && p.target === "campfire" && p.at ? [i] : [],
    );
    there.forEach((i) => came.add(i));
    most = Math.max(most, there.length);
  }
  assert.ok(came.size >= 4, "only " + came.size + " came");
  assert.ok(most >= 2 && most <= gatherings.campfire.room, "at once: " + most);
  assert.ok([...came].every((i) => !profiles[i].child));
  me.pos = spots.campfire.slice(0, 2);
  act("sit");
  for (const st of gatherings.campfire.stations)
    if (!me.at) {
      me.pos = st.pos.slice();
      act("sit");
    }
  assert.ok(me.at, "no seat left");
  assert.equal(
    s.people.filter((p) => p.at && distance(p.at, me.at) < 0.3).length,
    1,
  );
  while (s.time < 1440 + 90) sim.tick(0.05);
  assert.ok(
    s.people.every((p, i) => i >= visitorId || p.target !== "campfire"),
    "somebody never went home",
  );
  assert.ok(!lit(200));
});
test("go rowing with a neighbor and bring them back", () => {
  const { s, sim, me, act } = town();
  const i = profiles.findIndex((p) => !p.minor),
    p = s.people[i];
  const meet = () => {
    Object.assign(me, { room: null, pos: spots.sea.slice(0, 2) });
    Object.assign(p, {
      room: null,
      pos: [me.pos[0] + 1, me.pos[1]],
      at: null,
      pose: null,
      trip: null,
      path: [],
    });
    act("talk", { i });
    sim.tick(0.05);
    assert.equal(s.chat, i);
  };
  meet();
  act("row", { i });
  assert.equal(s.companion, i);
  for (let n = 0; s.passenger == null && n < 6000; n++) sim.tick(0.05);
  assert.equal(s.passenger, i);
  assert.equal(s.companion, null);
  assert.equal(me.room, "lake");
  assert.equal(p.room, "lake");
  const [x, z] = me.pos;
  act("paddle", { pos: [x, z + 3], angle: 0 });
  sim.tick(0.05);
  assert.deepEqual(p.pos, me.pos);
  act("talk", { i });
  assert.equal(s.chat, i, "chat on the water");
  act("close");
  assert.equal(s.passenger, i);
  act("paddle", { pos: [x, z], angle: 0 });
  act("land");
  assert.equal(s.passenger, null);
  for (const q of [me, p]) {
    assert.equal(q.room, null);
    assert.ok(free(q.pos));
  }
  assert.ok(distance(me.pos, p.pos) > 0.7);
  assert.match(p.log[0].text, /lake with you/);
  // Leaving the street view sets your guest ashore rather than adrift.
  meet();
  act("row", { i });
  for (let n = 0; s.passenger == null && n < 6000; n++) sim.tick(0.05);
  act("leave");
  assert.equal(s.passenger, null);
  assert.equal(p.room, null);
  assert.ok(free(p.pos));
});
test("children stay ashore, and boats keep clear of the cove marker", () => {
  const { s, me, act, sim } = town();
  const i = profiles.findIndex((p) => p.child);
  Object.assign(s.people[i], {
    room: null,
    pos: [1, 12],
    trip: null,
    path: [],
  });
  me.pos = [2, 12];
  act("talk", { i });
  sim.tick(0.05);
  act("row", { i });
  assert.equal(s.companion ?? null, null);
  assert.ok(!afloat(cove.buoy));
  assert.ok(
    !clear(
      [cove.sign[0] - 1, cove.sign[1] + 2],
      [cove.sign[0] + 1, cove.sign[1] + 2],
    ),
  );
});

test("a taken log never keeps you from sitting at the fire", () => {
  const me = { pos: publicSpots.campfire.slice(0, 2), room: null },
    logs = gatherings.campfire.stations;
  for (let free = 0; free < logs.length; free++) {
    const others = logs.flatMap(({ at }, i) =>
      i === free ? [] : [{ pos: at, at, room: null }],
    );
    const seat = seatNear({ people: [me, ...others] }, me);
    assert.deepEqual(seat?.at, logs[free].at);
  }
});
