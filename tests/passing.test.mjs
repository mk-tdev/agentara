import test from "node:test";
import assert from "node:assert/strict";
import { spots } from "../src/map.js";
import { fresh } from "../server/simulation.mjs";
import { journey, advance } from "../server/movement.mjs";

// About one meeting in 25 on the ledge below the hut used to go on for hours,
// with both hikers backing off and returning in step.
test("hikers who meet on the high trail always get past each other", () => {
  const s = fresh(700),
    [a, b] = s.people;
  s.people.forEach((p, i) => i > 1 && (p.room = "away"));
  let seed = 7932;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    near = ([x, z]) => [x + random() - 0.5, z + random() - 0.5];
  for (let n = 0; n < 150; n++) {
    for (const [p, from, to] of [
      [a, "hut", "eagle"],
      [b, "eagle", "hut"],
    ]) {
      p.room = null;
      p.pos = near(spots[from]);
      journey(p, null, near(spots[to]));
    }
    const head = random() * 200,
      pace = [0.35 + random() * 0.12, 0.35 + random() * 0.12];
    let t = 0;
    for (; t < 3000 && (a.trip || b.trip); t++) {
      if (t > head) advance(s, a, pace[0]);
      advance(s, b, pace[1]);
    }
    assert.ok(t < 3000, `meeting ${n}: still at ${a.pos} and ${b.pos}`);
  }
});
