import test from "node:test";
import assert from "node:assert/strict";
import { visitingDays } from "./helpers.mjs";

test("from day 1: travelers come ashore, sleep under a roof, and catch their boat", () => {
  const seen = visitingDays(0);
  for (const i of [51, 52, 53, 54, 55, 56])
    assert.ok(seen.home.has(i), "never got home: " + i);
  assert.ok(seen.bunk.has(57), "nobody slept at the hut");
  assert.ok(seen.inn.size, "nobody slept at the inn");
});
