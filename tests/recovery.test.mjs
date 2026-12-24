import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { postgres } from "../server/postgres.mjs";
import { openStore } from "../server/store.mjs";
import { fresh, simulation, purchaseText } from "../server/simulation.mjs";
import { society } from "../server/society.mjs";
import { resetWorld } from "../server/rebirth.mjs";
import { rooms, counter } from "../src/rooms.js";
import { visitorId } from "../src/map.js";

function till(room) {
  return rooms[room].stations.find(({ pos }) => counter({ pos, room }, room))
    .pos;
}

test("paid orders survive a lost response, interrupted checkpoint and repeated reloads", async (t) => {
  const url = process.env.PHASE2_TEST_DATABASE_URL;
  if (url) assert.match(new URL(url).pathname, /^\/check_[0-9a-f]{20}$/);
  const db = url ? await postgres(url) : new PGlite();
  assert.equal(
    (await db.query("SELECT to_regclass('town') AS t")).rows[0].t,
    null,
  );
  const actor = 16,
    minute = 622,
    latte = crypto.randomUUID(),
    pass = crypto.randomUUID();
  // Pre-2A save with an already settled order. Adding the recovery table
  // must not replay existing transactions, reset wallets or erase history.
  const saved = fresh(620);
  saved.people[0].log.unshift({ i: 0, text: "Bought a latte", t: 600 });
  await db.exec(`
    CREATE TABLE town(id int PRIMARY KEY, data jsonb NOT NULL);
    CREATE TABLE allowance_cycle(id int PRIMARY KEY, week int NOT NULL);
    INSERT INTO allowance_cycle VALUES(1,0);
    CREATE TABLE wallets(id int PRIMARY KEY, cents int NOT NULL CHECK(cents>=0));
    INSERT INTO wallets VALUES(1,9550);
    CREATE TABLE sales(id text PRIMARY KEY,buyer int REFERENCES wallets,price int,at_minute int);
    INSERT INTO sales VALUES('existing-order',1,450,600);
    CREATE TABLE chats(id serial PRIMARY KEY,resident int,message text,reply text,at_minute int,guest int NOT NULL DEFAULT 0);
    INSERT INTO chats(resident,message,reply,at_minute) VALUES(0,'Hello','Good morning',600);
  `);
  await db.query("INSERT INTO town VALUES(1,$1)", [JSON.stringify(saved)]);
  let room = "coffee";
  const store = await openStore(
    null,
    () => ({ room, pos: till(room), time: minute }),
    db,
  );
  t.after(() => store.close());
  const original = Object.assign(await store.load(), await store.balances());
  assert.deepEqual(original.people, JSON.parse(JSON.stringify(saved.people)));
  assert.equal(original.wallets[0], 9550);
  assert.equal((await store.history(0))[0].reply, "Good morning");
  assert.deepEqual(await store.pendingOrders(), []);
  const before = await society(original, db, store, false, {});
  await before.save();
  // The cashier commits, then the process disappears before seeing either reply.
  await store.buy(actor, latte);
  room = "gym";
  assert.match((await store.buy(actor, latte, room)).error, /already/);
  await store.buy(actor, pass, room);
  assert.equal((await store.buy(actor, pass, room)).repeat, true);
  assert.equal(
    (await store.buy(actor, crypto.randomUUID(), room)).admitted,
    true,
  );
  assert.equal((await store.pendingOrders()).length, 2);
  const load = async (api = store) => {
    const s = Object.assign(await store.load(), await store.balances());
    const a = await society(s, db, api, false, {});
    return { s, a };
  };
  const broken = await load({
    ...store,
    async save(...args) {
      await store.save(...args);
      throw Error("interrupted checkpoint");
    },
  });
  await assert.rejects(broken.a.save(), /interrupted checkpoint/);
  assert.equal((await store.pendingOrders()).length, 2);
  assert.equal((await store.load()).people[actor].purchases, undefined);

  for (let n = 0; n < 2; n++) {
    const { s, a } = await load();
    assert.equal(s.time, original.time);
    assert.equal(
      s.people[0].log.filter((e) => e.text === "Bought a latte").length,
      1,
    );
    const p = s.people[actor];
    assert.deepEqual(p.pos, original.people[actor].pos);
    assert.deepEqual(p.purchases, { coffee: 0, gym: 0 });
    assert.equal(s.wallets[actor], 10000 - 450 - 1400);
    assert.equal(s.cafe.milk, original.cafe.milk - 1);
    assert.equal(s.vendors.gym.remaining, original.vendors.gym.remaining - 1);
    await a.save();
    assert.deepEqual(await store.pendingOrders(), []);
    for (const place of ["coffee", "gym"]) {
      const text = purchaseText(place);
      assert.equal(
        p.log.filter((e) => e.text === text && e.t === minute).length,
        1,
      );
      const { rows } = await db.query(
        "SELECT minute FROM pilot_events WHERE actor=$1 AND detail->>'text'=$2",
        [actor, text],
      );
      assert.deepEqual(rows, [{ minute }]);
    }
  }
  // Normal completion acknowledges only the orders included in this checkpoint.
  const { s, a } = await load();
  const sim = simulation(s, store, a);
  room = "coffee";
  const id = crypto.randomUUID();
  await sim.order(17, id);
  await sim.order(17, id);
  await store.buy(visitorId, crypto.randomUUID());
  await store.buy(18, crypto.randomUUID());
  await a.save();
  assert.deepEqual(
    (await store.pendingOrders()).map((o) => o.actor),
    [18],
  );
  assert.equal(
    s.people[17].log.filter((e) => e.text === "Bought a latte").length,
    1,
  );
  // Leave an unapplied receipt in the disposable PostgreSQL dump for restoration.
  if (url) return;
  for (const scope of ["lives", "all"]) {
    const next = await load();
    await resetWorld(db, store, next.a, {
      scope,
      generation: next.a.generation,
      confirm: "RESET VALLEY",
    });
    assert.deepEqual(await store.pendingOrders(), []);
    assert.equal((await store.balances()).wallets[actor], 10000);
    if (scope === "lives") await store.buy(actor, crypto.randomUUID());
  }
});
