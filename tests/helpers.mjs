import assert from "node:assert/strict";
import { distance, visitorId, folk, spots, profiles } from "../src/map.js";
import { high, dusk } from "../src/hikes.js";
import { walkable, rooms } from "../src/rooms.js";
import { eventAt, upcoming } from "../src/almanac.js";
import { fresh, simulation } from "../server/simulation.mjs";
// Follow a route leg by leg and check that nothing stands in the way.
export function follow(start, goal, path, clear, label) {
  let p = start;
  for (const q of path) {
    assert.ok(clear(p, q), label + " is blocked");
    p = q;
  }
  assert.ok(distance(p, goal) < 0.01, label + " stops short");
}
// Walk the visitor from the square to each door, in, and out again.
export function visitAll(keys) {
  for (const k of keys) {
    const s = fresh(),
      sim = simulation(s, {}),
      p = s.people[visitorId];
    s.speed = 0;
    sim.command({ action: "enter" });
    sim.command({ action: "visit", i: k });
    for (let n = 0; p.trip && n < 8000; n++) sim.tick(0.05);
    assert.equal(p.room, k);
    sim.command({ action: "door" });
    assert.equal(p.room, null, k);
    assert.ok(distance(p.pos, spots[k]) < 1.9, k);
  }
}
// Two days of town life, watching who goes up the mountain and when.
export function mountainDays(day) {
  const s = fresh(582 + 1440 * day),
    sim = simulation(s, { restock: async () => ({}) }),
    reached = new Set();
  s.speed = 4;
  for (let t = 0; t < 28800; t++) {
    sim.tick(0.05);
    if (t % 20) continue;
    const minute = s.time % 1440;
    s.people.slice(0, visitorId).forEach((p, i) => {
      if (high.has(p.last) && !p.trip) reached.add(p.last);
      if (minute > dusk + 75 || minute < 300)
        assert.ok(
          p.room || p.pos[1] > -156,
          `${profiles[i].name} at ${p.pos} at minute ${minute | 0}`,
        );
    });
  }
  return reached;
}
// Follow every traveler for a day and a half, from one morning boat onward.
export function visitingDays(day) {
  const s = fresh(545 + 1440 * day),
    sim = simulation(s, { restock: async () => ({}) }),
    seen = {
      ashore: new Set(),
      home: new Set(),
      bunk: new Set(),
      inn: new Set(),
    };
  s.speed = 4;
  for (let t = 0; t < 21600; t++) {
    sim.tick(0.05);
    const minute = s.time % 1440;
    for (let i = visitorId + 1; i < folk.length; i++) {
      const p = s.people[i],
        who = `${folk[i].name} at ${p.pos} in ${p.room}, minute ${minute | 0}`;
      if (["away", "ferry", "inn"].includes(p.room)) {
        if (p.room === "inn") seen.inn.add(i);
        if (p.room === "away" && seen.ashore.has(i)) seen.home.add(i);
        continue;
      }
      seen.ashore.add(i);
      assert.ok(walkable(p.room, p.pos), who);
      if (p.pose === "sleep") {
        assert.equal(p.room, "hut", who);
        seen.bunk.add(i);
      }
      if (minute > 60 && minute < 300) assert.ok(p.room, "outdoors: " + who);
      assert.ok(s.time < p.until + 1, "missed the boat: " + who);
    }
  }
  return seen;
}

// Skip to an event the way a player would, and count who turns up.
export function turnout(e) {
  const s = fresh(700),
    sim = simulation(s, { restock: async () => ({}) });
  s.sky = { weather: "clear" };
  sim.command({ action: "enter" });
  sim.command({ action: "skip", key: e.key });
  const next = upcoming(s.time)[0];
  assert.equal(next.key, e.key);
  assert.ok(next.at - s.time <= 21);
  s.speed = 4;
  for (let i = 0; i < (e.key === "race" ? 25 : 45) * 20; i++) sim.tick(0.05);
  assert.ok(eventAt(s.time, e.key), e.key + " " + (s.time % 1440));
  return s.people.filter(
    (p, i) =>
      i !== visitorId &&
      p.room !== "away" &&
      distance(p.pos, spots[e.place]) < 60 &&
      (p.room || null) === (rooms[e.place] ? e.place : null),
  ).length;
}

// The safety check that every spoken line passes through. Fakes answer it
// here, so that tests can count and inspect what residents say themselves.
export const screening = (options) =>
  /Classify only the current side/.test(options.body);
export const cleared = {
  ok: true,
  json: async () => ({
    choices: [{ message: { content: "ALLOW" } }],
    usage: { prompt_tokens: 0, completion_tokens: 0 },
  }),
};
