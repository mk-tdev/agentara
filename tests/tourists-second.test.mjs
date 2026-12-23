import test from "node:test";
import assert from "node:assert/strict";
import { visitingDays } from "./helpers.mjs";

test("from day 2: travelers come ashore, sleep under a roof, and catch their boat", () => {
  const seen = visitingDays(1);
  for (const i of [57, 58]) assert.ok(seen.home.has(i), "never got home: " + i);
  assert.ok(seen.bunk.has(59), "nobody slept at the hut");
  assert.ok(seen.inn.size, "nobody slept at the inn");
});
