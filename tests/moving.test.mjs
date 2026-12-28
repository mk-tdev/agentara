import test from "node:test";
import assert from "node:assert/strict";
import { makeOutbox } from "../src/outbox.js";
import { steer, retrace, onFoot } from "../server/movement.mjs";
import { inMouth, entering, den } from "../src/caverns.js";
import { doorNear } from "../src/rooms.js";
import { height } from "../src/terrain.js";
import { distance, spots, visitorId } from "../src/map.js";

const alone = (pos, room = null) => {
  const people = [];
  people[visitorId] = { pos, room, angle: 0, path: [] };
  for (let i = 0; i < visitorId; i++)
    people[i] = { pos: [0, 60], room: "away", path: [] };
  return { s: { people, time: 600 }, me: people[visitorId] };
};
const later = () => {
  let go;
  return [new Promise((r) => (go = r)), () => go()];
};

test("a door is knocked on after the steps that led to it, and is never lost", async () => {
  const sent = [],
    [first, arrive] = later();
  const box = makeOutbox(async (name) => {
    sent.push(name);
    if (sent.length === 1) await first;
  });
  box.send("move", { room: null, pos: [0, 0] });
  box.send("move", { room: null, pos: [1, 0] });
  box.send("move", { room: null, pos: [2, 0] });
  const door = box.send("door");
  const last = box.send("move", { room: null, pos: [3, 0] });
  assert.equal(box.unsettled(), true);
  arrive();
  await Promise.all([door, last]);
  assert.deepEqual(sent, ["move", "move", "door", "move"]);
});

test("a run over a slow line ends where it ended", async () => {
  const { s, me } = alone([1.5, 13.4]),
    { s: far, me: there } = alone([1.5, 13.4]);
  const box = makeOutbox(async (_, data) => {
    retrace(far, there, data.via, data.pos);
  });
  // Five seconds of running, and not one word gets through until the end.
  for (let i = 0; i < 100; i++) {
    steer(s, me, [0, 1], 0.05, true);
    box.trail.step(null, me.pos);
  }
  assert.ok(distance(me.pos, [1.5, 13.4]) > 25);
  await box.send("move", { room: null, pos: me.pos });
  assert.deepEqual(there.pos, me.pos);
  assert.equal(box.trail.steps.length, 0);
});

test("nobody is carried off to a place they did not walk to", () => {
  const { s, me } = alone([1.5, 13.4]);
  assert.equal(retrace(s, me, undefined, [1.5, 40]), false);
  assert.equal(retrace(s, me, [[1.5, 40], "x", [NaN, 1]], [1.5, 41]), false);
  assert.deepEqual(me.pos, [1.5, 13.4]);
});

test("steps that failed to send go along with the next ones", async () => {
  let up = false;
  const got = [];
  const box = makeOutbox(async (_, data) => {
    if (!up) throw Error("offline");
    got.push(data.via);
  });
  box.trail.step(null, [0, 0]);
  await box.send("move", { room: null, pos: [0, 0] }).catch(() => {});
  box.trail.step(null, [0, 2]);
  up = true;
  await box.send("move", { room: null, pos: [0, 2] });
  assert.deepEqual(got, [
    [
      [0, 0],
      [0, 2],
    ],
  ]);
});

test("walking is slower than running", () => {
  const go = (run) => {
    const { s, me } = alone([1.5, 13.4]);
    for (let i = 0; i < 20; i++) steer(s, me, [0, 1], 0.05, run);
    return distance(me.pos, [1.5, 13.4]);
  };
  assert.ok(Math.abs(go(false) - onFoot.walk) < 0.1);
  assert.ok(Math.abs(go(true) - onFoot.run) < 0.2);
});

test("the way into the cave is a door wherever you step into it", () => {
  for (const x of [-1.5, -0.7, 0, 0.7, 1.5])
    for (const z of [0.1, 0.8, 1.6, 2.4]) {
      const pos = [den.x + x, den.z - z];
      assert.ok(inMouth(pos) && entering(pos, Math.PI));
      assert.equal(doorNear({ pos, room: null }), "cave");
    }
  assert.ok(!entering(spots.cave, Math.PI));
});

test("the rock over the cave cannot be walked up", () => {
  for (const x of [46, 48, 52, 54]) {
    const { s, me } = alone([x, -224]),
      from = height(...me.pos);
    for (let i = 0; i < 200; i++) steer(s, me, [0, -1], 0.05, true);
    assert.ok(height(...me.pos) - from < 6, `${x}: ${me.pos}`);
  }
});

test("old news does not pull you back to where you were", async () => {
  let time = 0;
  const heard = [];
  const box = makeOutbox(
    async (_, data) => void heard.push(data.n),
    () => time,
    () => 1000,
  );
  assert.equal(box.stale(0), false);
  await box.send("move", { room: null, pos: [0, 0] });
  await box.send("move", { room: null, pos: [1, 0] });
  assert.ok(heard[1] > heard[0]);
  // Both arrived, but what the server says next was written before the second.
  time = 3000;
  assert.equal(box.unsettled(), false);
  assert.equal(box.stale(heard[0]), true);
  assert.equal(box.stale(heard[1]), false);
  // Silence for long enough, and the server's word stands.
  time = 20000;
  assert.equal(box.stale(heard[0]), false);
});

test("a report that was lost is known to be lost until one gets through", async () => {
  let up = false;
  const box = makeOutbox(async () => {
    if (!up) throw Error("offline");
  });
  await box.send("move", { room: null, pos: [0, 0] }).catch(() => {});
  assert.equal(box.lost(), true);
  up = true;
  await box.send("move", { room: null, pos: [0, 0] });
  assert.equal(box.lost(), false);
});
