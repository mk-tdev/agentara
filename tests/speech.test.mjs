import test from "node:test";
import assert from "node:assert/strict";
import { folk } from "../src/tourists.js";
import { sounds, tones, voiceFor } from "../src/speech.js";

const v = (name, localService = true, lang = "en-US") => ({
    name,
    lang,
    localService,
  }),
  windows = [
    v("Microsoft David - English (United States)"),
    v("Microsoft Mark - English (United States)"),
    v("Microsoft Zira - English (United States)"),
    v("Google Deutsch", false, "de-DE"),
    v("Google US English", false),
    v("Google UK English Female", false, "en-GB"),
    v("Google UK English Male", false, "en-GB"),
  ],
  edge = [
    ...windows.slice(0, 3),
    v("Microsoft Ana Online (Natural) - English (United States)", false),
    v("Microsoft Aria Online (Natural) - English (United States)", false),
    v("Microsoft Jenny Online (Natural) - English (United States)", false),
    v("Microsoft Guy Online (Natural) - English (United States)", false),
  ],
  mac = [
    v("Albert"),
    v("Daniel", true, "en-GB"),
    v("Karen", true, "en-AU"),
    v("Samantha"),
  ],
  people = folk.map((p, i) => [p, i]).filter(([p]) => p);

test("women and girls never get a man's voice, nor men a woman's", () => {
  for (const voices of [windows, edge, mac])
    for (const [p, i] of people) {
      const { voice, pitch } = voiceFor(p, i, voices);
      const like =
        p.child || ["woman", "girl"].includes(p.gender) ? "woman" : "man";
      assert.equal(sounds(voice), like, p.name + " got " + voice.name);
      assert.ok(voice.lang.startsWith("en"));
      if (like === "woman") assert.ok(pitch >= 0.95, p.name + " too deep");
    }
});

test("female names are not read as male", () => {
  assert.equal(sounds(v("Google UK English Female")), "woman");
  assert.equal(sounds(v("Google UK English Male")), "man");
});

test("children sound younger than grown women, and natural voices win", () => {
  const at = (name) => people.find(([p]) => p.name === name);
  const pitch = (name) => voiceFor(...at(name), windows).pitch;
  assert.ok(pitch("Leo Silva") > pitch("Camila Silva") + 0.2);
  assert.match(voiceFor(...at("Mia Keller"), edge).voice.name, /Ana/);
  assert.match(voiceFor(...at("Anna Keller"), edge).voice.name, /Aria|Jenny/);
});

test("with only a man's voice, women are left to pitch", () => {
  const only = [windows[0]];
  for (const [p, i] of people.filter(([p]) => p.gender === "woman")) {
    const { voice, pitch } = voiceFor(p, i, only);
    assert.equal(voice, null);
    assert.ok(pitch > 1.1);
  }
  assert.equal(voiceFor(...people[0], []).voice, null);
});

test("every temperament has a tone", () => {
  for (const [p] of people) assert.ok(tones[p.mood], p.name + ": " + p.mood);
});
