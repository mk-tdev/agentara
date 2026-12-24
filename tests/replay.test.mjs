import { test } from "node:test";
import assert from "node:assert/strict";
import { experiment } from "../tools/replay.mjs";
test("a mid-minute checkpoint preserves the order of arrivals, purchases and decisions", async () => {
  const run = await experiment({
    seed: 55,
    ticks: 4065,
    commands: [{ at: 0, input: { action: "speed", speed: 4 } }],
  });
  const replay = await experiment(run.tape, 4051);
  assert.deepEqual(replay, run);
});
test("seed, ordered commands and recorded model choices survive reload without provider access", async () => {
  const commands = [
    { at: 0, input: { action: "speed", speed: 2 } },
    { at: 0, input: { action: "speed", speed: 4 } },
    { at: 28, input: { action: "enter" } },
    { at: 40, input: { action: "leave" } },
  ];
  const run = await experiment({
    seed: 12442,
    commands,
    ticks: 450,
    hybrid: true,
  });
  assert.ok(run.tape.answers.length > 0);
  assert.doesNotMatch(JSON.stringify(run), /fixture-only/);
  const repeated = await experiment(
    JSON.parse(JSON.stringify(run.tape)),
    221,
    () => {
      throw Error("Replay must not make model calls");
    },
  );
  assert.deepEqual(repeated, run);
});
