import test from "node:test";
import assert from "node:assert/strict";
import { profiles } from "../src/map.js";
import { meet } from "./visitor-helpers.mjs";

test("plans can change: a new idea replaces the old, and dropping it frees them", async (t) => {
  const lines = [
    "[MEET Pebble Beach | today 12:00] Noon at the beach.",
    "[GO the bandstand, Public Library] Bandstand first, then the library.",
    "[DROP] Another time, then.",
  ];
  const v = await meet(t, 0, (_, n) => lines[n - 1]);
  await v.a.chat(0, "Beach at noon?", []);
  await v.a.chat(0, "Actually, bandstand now and then the library?", []);
  const trips = v.a.overview().community.trips;
  assert.deepEqual(
    trips.map((p) => p.status),
    ["meeting", "replaced"],
  );
  assert.equal(v.asked[1].together.promise.place, "Pebble Beach");
  assert.ok(v.a.walkOffer(0));
  v.sim.command({ action: "invite", i: 0 });
  await v.run(() => v.s.companion == null);
  assert.ok(v.at("stage"));
  await v.run(() => v.trip().index === 1);
  assert.equal(v.trip().where, "library");
  // Walk indoors side by side as well.
  v.s.chat = 0;
  v.me.pos = [v.p.pos[0] + 1, v.p.pos[1]];
  v.sim.command({ action: "invite", i: 0 });
  await v.run(() => v.s.companion == null);
  assert.equal(v.p.room, "library");
  assert.equal(v.me.room, "library");
  await v.run(() => v.trip().status === "together");
  v.s.chat = 0;
  await v.a.chat(0, "I have to go.", []);
  assert.equal(v.trip().status, "cancelled");
});
test("rain moves the meeting indoors and they send word", async (t) => {
  const v = await meet(t, 0, () => "[GO the bandstand] Come on, then.");
  await v.a.chat(0, "Bandstand?", []);
  v.s.chat = null;
  v.s.sky = { weather: "rain" };
  await v.run(() => v.trip().word);
  assert.match(v.a.visible(v.s).word.text, /raining\. I’ll be at/);
  await v.run(() => v.p.room === v.trip().where);
});
test("scripted residents keep their word too, and children stay put", async (t) => {
  const v = await meet(t, 0, () => "", { offline: true });
  assert.match(
    v.a.localChat(0, "Let's go to the bandstand", "Hello.", v.s),
    /Yes, let’s\. The bandstand/,
  );
  v.s.chat = null;
  await v.run(() => v.at("stage") && !v.p.trip);
  while (v.a.busy) await new Promise((r) => setTimeout(r, 5));
  v.stand();
  assert.equal(v.a.localChat(0, "Nice weather", "Hello.", v.s), "Hello.");
  const child = profiles.findIndex((p) => p.minor);
  assert.match(
    v.a.localChat(child, "Come with me to the pier", "Hello.", v.s),
    /already have a plan|not allowed/,
  );
});
