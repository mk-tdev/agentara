import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import {
  sessions,
  inactivity,
  guestIdle,
  mainIdle,
} from "../server/sessions.mjs";
import { gateway, visitorRoute } from "../server/models.mjs";
import { welcome } from "../server/dialogue.mjs";
import { profiles } from "../src/map.js";

test("ten concurrent reservations, automatic expiry and no stale link reuse", async () => {
  let now = 0;
  const closed = new Set();
  const pool = sessions({
    now: () => now,
    launch: ({ id }) => {
      const worker = new EventEmitter();
      worker.terminate = async () => {
        closed.add(id);
        worker.emit("exit", 1);
      };
      queueMicrotask(() => worker.emit("message", { port: 8000 }));
      return worker;
    },
  });
  const results = await Promise.allSettled(
    Array.from({ length: 11 }, () => pool.create()),
  );
  assert.equal(results[10].reason.status, 429);
  assert.equal(pool.count, 10);
  const a = results[0].value,
    b = results[1].value;
  assert.notEqual(a.owner, b.owner);
  assert.notEqual(a.bridge, b.bridge);
  assert.equal(guestIdle, 20 * 60000);
  now = guestIdle - 1;
  a.worker.emit("message", "activity");
  now++;
  b.worker.emit("message", "activity");
  await pool.sweep();
  assert.equal(pool.count, 1);
  assert.equal(closed.size, 9);
  assert.equal(pool.find(a.id), a);
  assert.equal(pool.find(b.id), undefined);
  const c = await pool.create();
  assert.notEqual(c.id, b.id);
  now += guestIdle - 1;
  assert.equal(pool.find(a.id), undefined);
  assert.equal(pool.find(c.id), c);
  await pool.close();
  assert.equal(pool.count, 0);
});

test("a failed launch releases its reservation", async () => {
  const pool = sessions({
    launch() {
      throw Error("no connection");
    },
  });
  await assert.rejects(pool.create(), /no connection/);
  assert.equal(pool.count, 0);
});

test("activity at the main deadline cannot skip an overdue pause", () => {
  let now = 0,
    pauses = 0;
  assert.equal(mainIdle, 10 * 60000);
  const clock = inactivity(
    mainIdle,
    () => pauses++,
    () => now,
  );
  now = mainIdle - 1;
  clock.touch();
  now += mainIdle;
  clock.touch();
  assert.equal(pauses, 1);
  now += mainIdle;
  assert.equal(clock.check(), true);
  clock.check();
  assert.equal(pauses, 2);
});

test("paused gateway cannot reserve a call, and guest pilot never subsidizes the other 45", async () => {
  const pilot = { provider: "openai", model: "gpt-4.1-nano" };
  const env = {
    guestWorld: true,
    canSpend: () => false,
    OPENAI_API_KEY: "test-key",
    PHASE2_DAILY_USD: "5",
  };
  assert.equal(visitorRoute({ pilot }, 16, env), pilot);
  assert.equal(visitorRoute({ pilot }, 0, env).provider, "local");
  const g = gateway(null, { town: pilot }, env, () =>
    assert.fail("unexpected model call"),
  );
  assert.equal((await g.ask(0, "hello", {})).via, "local");
  assert.equal(g.used, 0);
  for (let i = 0; i < profiles.length; i++)
    for (const question of ["hi", "home", "work", "coffee", "walk"]) {
      const text = welcome(i, question);
      assert.ok(text);
      assert.doesNotMatch(text, /undefined|null/);
    }
});
