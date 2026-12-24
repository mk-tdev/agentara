// Only invoked via tools/test-postgres.mjs with its own throwaway DB.
// Hold the result between commit and acknowledgement, then stop the child.
import { once } from "node:events";
import { fork } from "node:child_process";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { postgres } from "../server/postgres.mjs";
import { fresh, simulation } from "../server/simulation.mjs";
import { society } from "../server/society.mjs";
import { openStore } from "../server/store.mjs";
import { control } from "../server/control.mjs";
import { rooms } from "../src/rooms.js";
const url = process.env.PHASE2_TEST_DATABASE_URL;
assert.match(
  url ?? "",
  /^postgresql:\/\/agentara:[^@]*@127\.0\.0\.1:55432\/check_[0-9a-f]{20}$/,
);
const [step, key] = process.argv.slice(2);
async function session() {
  const db = await postgres(url);
  let state;
  const store = await openStore(
    null,
    (i) =>
      step === "charge" && i === 49
        ? { room: "coffee", pos: rooms.coffee.entry, time: state.time }
        : { ...state.people[i], time: state.time },
    db,
  );
  state = (await store.load()) ?? fresh(582, 4267);
  Object.assign(state, await store.balances(), { speed: 2 });
  const a = await society(state, db, store, false, { PHASE2_DAILY_USD: "0" });
  return { db, store, state, a };
}
async function notify(data) {
  process.send(data);
  await new Promise(() => setInterval(() => {}, 5000));
}
if (step) {
  const { a, store, state } = await session();
  if (step === "commitment") {
    const sim = simulation(state, store, a);
    for (let n = 0; n < 600; n++) {
      sim.tick(1);
      const plan = a.overview().plans.find((p) => p.status === "confirmed");
      if (plan) {
        await a.save();
        await notify({ step, id: plan.id, at: plan.at, minute: state.time });
      }
    }
    throw Error("No spontaneous commitment in the test window");
  }
  if (step === "charge") {
    await store.buy(49, key);
    await notify({ step });
  }
  if (step === "prompt") {
    const result = await a.editPrompt({
      actor: 49,
      part: "voice",
      body: null,
      revision: 0,
    });
    assert.equal(result.revision, 1);
    await notify({ step });
  }
  if (step === "checkpoint") {
    const before = state.time;
    state.time++;
    // The checkpoint has written its rows but is still inside the transaction.
    await a.save(() => notify({ step, before }));
  }
} else {
  const receipt = randomUUID();
  for (const kind of ["commitment", "charge", "prompt", "checkpoint"]) {
    const child = fork(new URL(import.meta.url), [kind, receipt], {
      env: { PHASE2_TEST_DATABASE_URL: url },
    });
    const exited = once(child, "exit");
    const msg = await Promise.race([once(child, "message"), exited]);
    child.kill("SIGKILL");
    const [, signal] = await exited;
    assert.equal(signal, "SIGKILL");
    const [result] = msg;
    assert.equal(result.step, kind);
    for (let round = 0; round < 2; round++) {
      const { db, a, state, store } = await session();
      try {
        if (kind === "commitment") {
          assert.equal(state.time, result.minute);
          const plans = a.overview().plans.filter((x) => x.id === result.id);
          assert.equal(plans.length, 1);
          assert.equal(plans[0].at, result.at);
          assert.equal(plans[0].status, "confirmed");
        } else if (kind === "charge") {
          assert.equal((await store.buy(49, receipt)).repeat, true);
          assert.equal(
            (
              await db.query("SELECT count(*)::int n FROM sales WHERE id=$1", [
                receipt,
              ])
            ).rows[0].n,
            1,
          );
          assert.equal((await store.balances()).wallets[49], 9550);
        } else if (kind === "prompt") {
          assert.equal(a.inspect(49).fields.voice.revision, 1);
          assert.ok(
            (
              await control(
                db,
                {
                  action: "savePrompt",
                  actor: 49,
                  part: "voice",
                  revision: 0,
                  body: null,
                },
                a,
              )
            ).error,
          );
        } else assert.equal(state.time, result.before);
        await a.save();
        assert.equal((await store.pendingOrders()).length, 0);
        assert.equal(a.overview().used, 0);
      } finally {
        await store.close();
      }
    }
    console.log(kind, "recovered twice");
  }
}
