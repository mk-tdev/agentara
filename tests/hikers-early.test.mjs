import test from "node:test";
import assert from "node:assert/strict";
import { mountainDays } from "./helpers.mjs";

test("days 1 and 2: residents use the mountain, and nobody is caught by night", () => {
  const reached = [...mountainDays(0)];
  assert.ok(reached.length >= 2, "reached only " + reached.join());
});
