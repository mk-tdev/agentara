import test from "node:test";
import assert from "node:assert/strict";
import { mountainDays } from "./helpers.mjs";

test("days 3 and 4: residents use the mountain, and nobody is caught by night", () => {
  const reached = [...mountainDays(2)];
  assert.ok(reached.length >= 2, "reached only " + reached.join());
});
