import test from "node:test";
import assert from "node:assert/strict";
import { rooms, doors, line, pathIn } from "../src/rooms.js";
import { follow } from "./helpers.mjs";

test("every seat, bed and counter can be reached from the door", () => {
  assert.ok(doors.length >= 38);
  for (const k of doors) {
    const { entry, stations } = rooms[k];
    assert.ok(stations.length, k);
    for (const { pos, label } of stations)
      for (const [a, b] of [
        [entry, pos],
        [pos, entry],
      ])
        follow(a, b, pathIn(k, a, b), (p, q) => line(k, p, q), `${k} ${label}`);
  }
});

test("sleepers lie along the bed, head to the pillow", () => {
  let n = 0;
  for (const [key, room] of Object.entries(rooms))
    for (const t of room.stations.filter((t) => t.pose === "sleep")) {
      const bed = room.items.find(
        (o) => ["bed", "bunk"].includes(o.type) && o.x === t.at[0],
      );
      assert.ok(bed, key);
      assert.equal(t.angle, bed.a, "lying across the bed in " + key);
      n++;
    }
  assert.ok(n > 40);
});
