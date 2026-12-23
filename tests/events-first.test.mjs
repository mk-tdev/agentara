import test from "node:test";
import assert from "node:assert/strict";
import { events } from "../src/almanac.js";
import { turnout } from "./helpers.mjs";

test("skip ahead to every other event, from the first, and find people there", () => {
  for (const e of events.filter((_, i) => i % 2 === 0)) {
    const near = turnout(e);
    assert.ok(near >= 6, `${near} people at ${e.key}`);
  }
});
