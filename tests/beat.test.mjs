import test from "node:test";
import assert from "node:assert/strict";
import { metronome } from "../src/sight.js";

// A screen with its own beat, and a picture that takes `cost` to make. When
// one is late, the screen's next chance to ask is a whole beat further on.
function screen(hz, cost, seconds) {
  const beat = metronome(),
    period = 1000 / hz,
    gaps = [];
  let drawn = 0;
  for (let now = 1000; now < 1000 + seconds * 1000;) {
    let took = 0;
    if (beat.due(now)) {
      took = cost(now);
      beat.took(took);
      gaps.push([now, now - drawn]);
      drawn = now;
    }
    now += period * Math.max(1, Math.ceil(took / period));
  }
  return { beat, gaps: gaps.slice(1) };
}
// How many pictures came after a different wait than the one before.
const uneven = (gaps) =>
  gaps.filter(([, g], i) => i && Math.abs(g - gaps[i - 1][1]) > 4).length /
  gaps.length;

test("a quick machine draws on every beat of its screen", () => {
  for (const hz of [60, 120, 144]) {
    const { beat, gaps } = screen(hz, () => 4, 20);
    assert.equal(beat.every, 1);
    assert.ok(gaps.every(([, g]) => Math.abs(g - 1000 / hz) < 0.5));
  }
});
test("a machine that only sometimes keeps up settles on a steady beat", () => {
  let k = 0;
  const { beat, gaps } = screen(60, () => (k++ % 2 ? 13 : 21), 30),
    settled = gaps.filter(([at]) => at > 4000);
  assert.equal(beat.every, 2);
  assert.ok(uneven(settled) < 0.05, "uneven " + uneven(settled));
  assert.ok(settled.every(([, g]) => g < 34));
});
test("the quicker beat comes back once the work gets lighter", () => {
  const { beat } = screen(60, (now) => (now < 8000 ? 24 : 5), 60);
  assert.equal(beat.every, 1);
});
test("coming back to the page is not mistaken for slowness", () => {
  const beat = metronome();
  let now = 1000;
  for (let k = 0; k < 40; k++) {
    for (let i = 0; i < 8; i++) beat.due((now += 1000 / 60));
    beat.due((now += 5000));
  }
  assert.equal(beat.every, 1);
});
