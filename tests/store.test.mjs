import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fresh } from "../server/simulation.mjs";
import { openStore } from "../server/store.mjs";
import { speak, plan } from "../server/dialogue.mjs";
import { visitorId, profiles } from "../src/map.js";
import { rooms, counter } from "../src/rooms.js";

const id = () => crypto.randomUUID();
const sum = (list) => list.reduce((a, b) => a + b);
// A spot inside the shop from which the counter can be reached.
const till = (room) => {
  const s = rooms[room].stations.find((s) =>
    counter({ room, pos: s.pos }, room),
  );
  assert.ok(s, room);
  return { room, pos: s.pos };
};
test("replies, chat history and the saved town survive a restart", async () => {
  const dir = await mkdtemp(join(tmpdir(), "agentara-test-")),
    s = fresh();
  let store = await openStore(dir, () => ({}));
  try {
    const message = "My name is Robin",
      reply = await speak(0, s, message, [], "");
    await store.record(0, message, reply, s.time);
    await store.save(s);
    await store.close();
    store = await openStore(dir, () => ({}));
    const next = await store.load(),
      history = await store.history(0);
    assert.equal(history[0].message, message);
    const answer = await speak(
      0,
      next,
      "Do you remember my name?",
      history,
      "",
    );
    assert.match(answer, /Robin/);
    assert.deepEqual(await store.history(1), []);
  } finally {
    await store.close();
    await rm(dir, { recursive: true });
  }
});
test("the café checks distance, retries, money, and who gets the last milk", async () => {
  let where = { room: null, pos: [1.5, 13.4] };
  const store = await openStore("memory://", () => ({ ...where, time: 585 }));
  try {
    const before = sum((await store.balances()).wallets),
      order = id();
    assert.match((await store.buy(visitorId, order)).error, /closer/);
    where = till("coffee");
    for (const r of await Promise.all([
      store.buy(visitorId, order),
      store.buy(visitorId, order),
    ]))
      assert.equal(r.wallets[visitorId], 2550);
    for (let n = 0; n < 5; n++) await store.buy(visitorId, id());
    assert.match((await store.buy(visitorId, id())).error, /money/);
    // Sixteen cups in all: six are gone, nine more leaves one.
    const adults = profiles.flatMap((p, i) => (p.minor ? [] : [i]));
    for (let n = 0; n < 9; n++) await store.buy(adults[n], id());
    const last = await Promise.all(
      adults.slice(9, 11).map((i) => store.buy(i, id())),
    );
    assert.equal(last.filter((r) => r.error).length, 1);
    const { cafe, wallets } = await store.balances();
    assert.equal(cafe.milk, 0);
    assert.equal(cafe.revenue, 7200);
    assert.equal(sum(wallets) + cafe.revenue, before);
  } finally {
    await store.close();
  }
});
test("shift pay, gym passes, repeat orders and restocking", async () => {
  const where = till("gym");
  let time = 600;
  const store = await openStore("memory://", () => ({ ...where, time }));
  try {
    const before = (await store.balances()).wallets[29];
    assert.equal((await store.pay(29, 0)).wallets[29], before + 2500);
    assert.equal((await store.pay(29, 0)).paid, false);
    const order = id(),
      sale = await store.buy(visitorId, order, "gym"),
      left = sale.wallets[visitorId],
      stock = sale.vendors.gym.remaining;
    assert.ok(left < 3000);
    assert.equal((await store.buy(visitorId, order, "gym")).repeat, true);
    time += 1440;
    assert.equal((await store.restock()).vendors.gym.remaining, stock + 1);
    const again = await store.buy(visitorId, id(), "gym");
    assert.equal(again.admitted, true);
    assert.equal(again.wallets[visitorId], left);
    time += 7 * 1440;
    const renewed = await store.buy(visitorId, id(), "gym");
    assert.equal(renewed.wallets[visitorId], left - (3000 - left));
    assert.match(
      (await store.buy(visitorId, id(), "cinema")).error,
      /entrance/,
    );
  } finally {
    await store.close();
  }
});
test("OpenAI replies use memories, and plans must name a real place", async (t) => {
  const s = fresh();
  s.wallets = Array(visitorId + 1).fill(3000);
  let text = "Good morning, Robin!";
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    assert.equal(url, "https://api.openai.com/v1/responses");
    calls.push(JSON.parse(opts.body));
    return Response.json({
      output: [{ content: [{ type: "output_text", text }] }],
    });
  });
  assert.equal(await speak(0, s, "My name is Robin", [], "test-key"), text);
  assert.match(calls[0].instructions, /Robin/);
  assert.equal(calls[0].store, false);
  text = "sea";
  assert.equal(await plan(0, s, "test-key"), "sea");
  text = "an invented location";
  assert.equal(await plan(0, s, "test-key"), null);
});
