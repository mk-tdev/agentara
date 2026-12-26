import test from "node:test";
import assert from "node:assert/strict";
import { placesIn, timeIn, readTag } from "../server/promises.mjs";
import { spots } from "../src/map.js";
import { meet } from "./visitor-helpers.mjs";

test("places and times are read the way people write them", () => {
  assert.deepEqual(placesIn("the bandstand, then the Public Library"), [
    "stage",
    "library",
  ]);
  assert.deepEqual(placesIn("Let's sit on the long bench"), ["supper"]);
  assert.deepEqual(placesIn("Lakeside Park"), ["park"]);
  assert.deepEqual(placesIn("nothing in particular"), []);
  assert.equal(timeIn("today 17:30", 600), 1050);
  assert.equal(timeIn("tomorrow 9 AM", 600), 1980);
  assert.equal(timeIn("meet me at 4", 600), 960);
  assert.equal(timeIn("in 30 minutes", 600), 630);
  assert.equal(timeIn("a nice day", 600), undefined);
  assert.deepEqual(readTag("[MEET Town Pier | today 18:00] See you there."), {
    act: "MEET",
    terms: "Town Pier | today 18:00",
    text: "See you there.",
  });
});
test("saying let's go changes where they go, and they stay with the visitor", async (t) => {
  const v = await meet(t, 0, () => "Yes, let's go to the bandstand.");
  assert.equal(
    await v.a.chat(0, "Come to the bandstand with me?", []),
    "Yes, let's go to the bandstand.",
  );
  assert.equal(v.asked.length, 2, "a promise without a tag is questioned once");
  assert.ok(v.asked[1].problem);
  assert.equal(v.trip().route[0], "stage");
  v.s.chat = null;
  await v.run(
    () => v.at("stage") && !v.p.trip,
    () => assert.notEqual(v.p.target, "library"),
  );
  v.me.pos = [v.p.pos[0] + 1, v.p.pos[1]];
  // Greeting them on arrival is company, not an interruption.
  v.s.chat = 0;
  await v.run(() => v.trip().status === "together");
  v.s.chat = null;
  const met = v.s.time;
  await v.run(() => v.s.time > met + 20);
  assert.ok(v.at("stage"), "they do not walk off the moment you meet");
  await v.run(() => v.trip().ended != null);
  assert.equal(v.trip().status, "completed");
});
test("a later meeting is kept, and the truth of a missed one is remembered", async (t) => {
  const v = await meet(t, 0, (input, n) =>
    n === 1
      ? "[MEET the bandstand | today 11:30] Half past eleven at the bandstand."
      : "I waited for you.",
  );
  await v.a.chat(0, "Meet me at the bandstand at 11:30?", []);
  assert.equal(v.trip().status, "confirmed");
  v.s.chat = null;
  v.me.pos = [...spots.beach.slice(0, 2)];
  await v.run(() => v.s.time >= 690);
  assert.ok(v.at("stage"), "there on time");
  await v.run(() => v.trip().ended != null);
  assert.equal(v.trip().status, "missed");
  assert.ok(v.s.time > 690 + 39);
  assert.match(v.a.visible(v.s).word.text, /I waited at the bandstand/);
  while (v.a.busy) await new Promise((r) => setTimeout(r, 5));
  v.stand();
  await v.a.chat(0, "Why weren't you there?", []);
  assert.match(
    v.asked.at(-1).visitor.lastAgreement,
    /I waited at the bandstand until .* you did not come/,
  );
});
test("someone at work says so instead of promising", async (t) => {
  const i = 1; // On shift at the workshop until twenty past three.
  const v = await meet(t, i, () => "[GO the bandstand] Sure, follow me!");
  const reply = await v.a.chat(i, "Come to the bandstand?", []);
  assert.match(reply, /can’t.*working at Keller Workshop until 3:20 PM/);
  assert.match(v.asked[0].together.freeNow, /^No/);
  assert.equal(v.trip(), undefined);
  assert.equal(v.a.walkOffer(i), null);
});
