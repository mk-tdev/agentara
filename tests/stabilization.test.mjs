import assert from "node:assert/strict";
import { test } from "node:test";
import { randomBytes } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { openStore } from "../server/store.mjs";
import { visitorId } from "../src/map.js";
import { rooms, counter } from "../src/rooms.js";
import { fresh, simulation } from "../server/simulation.mjs";
import { visits } from "../server/visits.mjs";
import { society } from "../server/society.mjs";
import { credentials, rotateVault } from "../server/credentials.mjs";

async function setup(t) {
  const db = new PGlite();
  const pos = rooms.coffee.stations.find(({ pos }) =>
    counter({ room: "coffee", pos }, "coffee"),
  ).pos;
  const store = await openStore(
    null,
    () => ({ room: "coffee", pos, time: 582 }),
    db,
  );
  t.after(() => store.close());
  const s = Object.assign(fresh(582, 251), await store.balances());
  const a = await society(s, db, store, false, {});
  await a.save();
  return { store, s, a, db };
}
test("lost guest receipt, re-entry, double delivery, weekly and stock rollover", async (t) => {
  const { store, s, a, db } = await setup(t);
  const sim = simulation(s, store, a),
    guests = visits({ s, sim, store, open: true });
  const g = await guests.find("one");
  const id = crypto.randomUUID();
  await store.buy(visitorId, id, "coffee", g.id);
  await guests.sweep(0);
  const again = await guests.find("one");
  assert.equal(again.id, g.id);
  assert.equal(again.player.me.log[0].text, "Bought a latte");
  assert.equal((await store.buy(visitorId, id, "coffee", g.id)).repeat, true);
  const other = await guests.find("two");
  assert.equal(other.player.me.log.length, 0);
  await guests.keep(again);
  assert.equal((await store.pendingGuest(again.id)).length, 0);
  await guests.sweep(0);
  assert.equal((await guests.find("one")).player.me.log.length, 1);
  await store.renew(582 + 10080);
  await store.restock(582 + 10080);
  await store.buy(visitorId, crypto.randomUUID(), "coffee", g.id);
  const after = await store.renew(582 + 10080);
  assert.equal(after.purses[g.id], 9550);
  assert.equal((await store.restock(582 + 10080)).cafe.milk, 15);
  await db.transaction(store.seed);
  assert.equal((await store.balances()).purses[g.id], 9550);
});
test("startup retires interrupted work once, preserves valid holds and reserved spend", async (t) => {
  const { db, s, store } = await setup(t);
  const { minds } = (await db.query("SELECT minds FROM pilot_state")).rows[0];
  minds.plans = [
    {
      id: 1,
      status: "invited",
      pair: [0, 1],
      at: 730,
      sent: 440,
      pendingTurn: true,
    },
    { id: 2, status: "confirmed", pair: [2, 3], at: 810, where: "park" },
    { id: 3, status: "travelling", pair: [4, 5], at: 480, where: "park" },
  ];
  minds.dialogues = [
    { id: "broken", pending: true, count: 1, pair: [6, 7], said: [] },
  ];
  await db.query("UPDATE pilot_state SET minds=$1", [JSON.stringify(minds)]);
  await db.exec(
    "INSERT INTO pilot_spend VALUES(current_date,1.25,false); INSERT INTO pilot_calls(day,actor,status,provider,model,topic) VALUES(current_date,0,'pending','openai','fixture','leisure')",
  );
  for (let i = 0; i < 2; i++) {
    const next = await society(s, db, store, false, {});
    assert.deepEqual(
      next.overview().plans.map((p) => p.status),
      ["expired", "confirmed", "missed"],
    );
    assert.equal(next.overview().dialogues.length, 0);
    await next.save();
  }
  assert.equal(
    (await db.query("SELECT status FROM pilot_calls")).rows[0].status,
    "interrupted",
  );
  assert.equal(
    (await db.query("SELECT usd::float8 AS usd FROM pilot_spend")).rows[0].usd,
    1.25,
  );
  assert.equal(
    (
      await db.query(
        "SELECT id FROM pilot_events WHERE detail->>'conversation'='broken'",
      )
    ).rows.length,
    2,
  );
});
test("vault rotation rolls back on a wrong key and verifies the replacement", async (t) => {
  const { db } = await setup(t);
  const key = () => randomBytes(32).toString("base64");
  const a = key(),
    b = key(),
    vault = (k) => credentials(db, { PHASE2_VAULT_KEY: k });
  await (await vault(a)).change("openai", "fixture-credential");
  await assert.rejects(rotateVault(db, key(), b));
  assert.equal((await vault(a)).get("openai"), "fixture-credential");
  assert.equal(await rotateVault(db, a, b), 1);
  await assert.rejects(vault(a));
  assert.equal((await vault(b)).get("openai"), "fixture-credential");
});
