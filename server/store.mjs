import { PGlite } from "@electric-sql/pglite";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { z } from "zod";
import { weekAt } from "./allowance.mjs";
import { products } from "../src/town.js";
import { counter } from "../src/rooms.js";
import { folk, visitorId } from "../src/map.js";

export async function openStore(path, locate, database) {
  const db = database ?? new PGlite(path);
  await db.exec(`
 CREATE TABLE IF NOT EXISTS town(id int PRIMARY KEY, data jsonb NOT NULL);
 CREATE TABLE IF NOT EXISTS wallets(id int PRIMARY KEY, cents int NOT NULL CHECK(cents>=0));
 CREATE TABLE IF NOT EXISTS cafe(id int PRIMARY KEY, milk int CHECK(milk>=0), beans int CHECK(beans>=0), revenue int);
 CREATE TABLE IF NOT EXISTS sales(id text PRIMARY KEY,buyer int REFERENCES wallets, price int, at_minute int);
 CREATE TABLE IF NOT EXISTS vendors(place text PRIMARY KEY, remaining int CHECK(remaining>=0), revenue int DEFAULT 0);
 CREATE TABLE IF NOT EXISTS purchases(id text PRIMARY KEY,place text REFERENCES vendors,buyer int REFERENCES wallets,price int,at_minute int,expires int);
 CREATE INDEX IF NOT EXISTS pass_index ON purchases(place,buyer,expires);
 CREATE TABLE IF NOT EXISTS wages(resident int REFERENCES wallets,day int,cents int,PRIMARY KEY(resident,day));
 CREATE TABLE IF NOT EXISTS chats(id serial PRIMARY KEY, resident int, message text, reply text, at_minute int);
 CREATE TABLE IF NOT EXISTS guests(id serial PRIMARY KEY, token text UNIQUE, name text, data jsonb, created timestamptz NOT NULL DEFAULT now(), seen timestamptz NOT NULL DEFAULT now());
 ALTER TABLE chats ADD COLUMN IF NOT EXISTS guest int NOT NULL DEFAULT 0;
 `);
  // Wallet 0 is the visitor's, so it stays put if the population changes.
  // Visitors after the first keep theirs well clear of the roster.
  const walletId = (i, guest) =>
    i === visitorId ? (guest ? 1000 + guest : 0) : i + 1;
  if (database)
    await db.exec(
      "CREATE TABLE IF NOT EXISTS allowance_cycle(id int PRIMARY KEY, week int NOT NULL)",
    );
  async function settleWeek(tx, time) {
    const { rows } = await tx.query(
      `INSERT INTO allowance_cycle(id,week) VALUES(1,$1)
      ON CONFLICT(id) DO UPDATE SET week=excluded.week WHERE allowance_cycle.week < excluded.week RETURNING week`,
      [weekAt(time)],
    );
    if (rows.length) await tx.exec("UPDATE wallets SET cents=10000");
  }
  async function seed(tx) {
    await tx.exec("INSERT INTO cafe VALUES(1,16,20,0) ON CONFLICT DO NOTHING");
    await tx.exec("INSERT INTO guests(id) VALUES(0) ON CONFLICT DO NOTHING");
    await tx.query("INSERT INTO wallets VALUES(0,$1) ON CONFLICT DO NOTHING", [
      database ? 10000 : 3000,
    ]);
    for (const [i, who] of folk.entries()) {
      if (!who) continue;
      const { child, minor } = who;

      await tx.query(
        "INSERT INTO wallets VALUES($1,$2) ON CONFLICT DO NOTHING",
        [
          walletId(i),
          database
            ? 10000
            : child
              ? 300 + ((i * 97) % 500)
              : minor
                ? 1800
                : 4200 + ((i * 739) % 8200),
        ],
      );
    }
    for (const [place, { stock }] of Object.entries(products))
      await tx.query(
        "INSERT INTO vendors(place,remaining) VALUES($1,$2) ON CONFLICT DO NOTHING",
        [place, stock],
      );
    if (database) {
      const time =
        (await tx.query("SELECT data->>'time' AS t FROM town WHERE id=1"))
          .rows[0]?.t ?? 582;
      await settleWeek(tx, Number(time));
    }
  }
  await db.transaction(seed);
  async function balances(tx = db) {
    const {
      rows: [cafe],
    } = await tx.query("SELECT * FROM cafe");
    const { rows } = await tx.query("SELECT id,cents FROM wallets");
    const purse = new Map(rows.map((r) => [r.id, r.cents]));
    const vendors = Object.fromEntries(
      (await tx.query("SELECT * FROM vendors")).rows.map((r) => [r.place, r]),
    );
    const passes = (
      await tx.query(
        "SELECT place,buyer,MAX(expires) as expires FROM purchases WHERE (buyer=0 OR buyer>1000) AND expires IS NOT NULL GROUP BY place,buyer",
      )
    ).rows;
    const guestPasses = {};
    for (const { place, buyer, expires } of passes)
      if (buyer) (guestPasses[buyer - 1000] ??= {})[place] = expires;
      else vendors[place].expires = expires;
    return {
      cafe,
      vendors,
      wallets: folk.map((_, i) => purse.get(walletId(i))),
      purses: Object.fromEntries(
        rows.flatMap((r) => (r.id > 1000 ? [[r.id - 1000, r.cents]] : [])),
      ),
      passes: guestPasses,
    };
  }
  const mcp = new McpServer({ name: "agentara-town", version: "1.0.0" });
  const result = (value) => ({
    content: [{ type: "text", text: JSON.stringify(value) }],
  });
  mcp.registerTool(
    "buy_latte",
    {
      description: "Order at the Lakeside Café counter",
      inputSchema: {
        buyer: z
          .number()
          .int()
          .min(0)
          .max(folk.length - 1),
        order: z.string().uuid(),
        guest: z.number().int().positive().optional(),
      },
    },
    async ({ buyer, order, guest }) => {
      return result(
        await db.transaction(async (tx) => {
          const { rows } = await tx.query("SELECT * FROM sales WHERE id=$1", [
            order,
          ]);
          if (rows.length)
            return rows[0].buyer === walletId(buyer, guest)
              ? { ...(await balances(tx)), repeat: true }
              : { error: "Order already taken" };
          const { pos, time, room } = locate(buyer, guest);
          if (!counter({ pos, room }, "coffee"))
            return { error: "Walk closer to the Lakeside Café" };
          const { cafe, wallets, purses } = await balances(tx),
            funds = guest ? purses[guest] : wallets[buyer];
          if (!cafe.beans || !cafe.milk)
            return { error: "Out of lattes until tomorrow" };
          if (!(funds >= 450)) return { error: "Not enough money for a latte" };
          await tx.query("UPDATE wallets SET cents=cents-450 WHERE id=$1", [
            walletId(buyer, guest),
          ]);
          await tx.exec(
            "UPDATE cafe SET milk=milk-1,beans=beans-1,revenue=revenue+450",
          );
          await tx.query("INSERT INTO sales VALUES($1,$2,450,$3)", [
            order,
            walletId(buyer, guest),
            Math.floor(time),
          ]);
          return balances(tx);
        }),
      );
    },
  );
  mcp.registerTool(
    "buy_local",
    {
      description:
        "Purchase at a town business or check in using an active pass.",
      inputSchema: {
        buyer: z
          .number()
          .int()
          .min(0)
          .max(folk.length - 1),
        order: z.string().uuid(),
        guest: z.number().int().positive().optional(),
        place: z.enum(Object.keys(products)),
      },
    },
    async ({ buyer, order, place, guest }) =>
      result(
        await db.transaction(async (tx) => {
          const account = walletId(buyer, guest),
            { price, days } = products[place];
          const prior = (
            await tx.query("SELECT buyer,place FROM purchases WHERE id=$1", [
              order,
            ])
          ).rows[0];
          if (prior)
            return prior.buyer === account && prior.place === place
              ? { ...(await balances(tx)), repeat: true }
              : { error: "Order already used" };
          const { pos, time, room } = locate(buyer, guest),
            minute = Math.floor(time);
          if (!counter({ pos, room }, place))
            return { error: "Walk to the entrance first" };
          if (
            days &&
            (
              await tx.query(
                "SELECT 1 FROM purchases WHERE buyer=$1 AND place=$2 AND expires>$3",
                [account, place, minute],
              )
            ).rows.length
          )
            return { ...(await balances(tx)), admitted: true };
          const { vendors, wallets, purses } = await balances(tx),
            funds = guest ? purses[guest] : wallets[buyer];
          if (!vendors[place].remaining) return { error: "Sold out for today" };
          if (!(funds >= price)) return { error: "Not enough money" };
          await tx.query("UPDATE wallets SET cents=cents-$1 WHERE id=$2", [
            price,
            account,
          ]);
          await tx.query(
            "UPDATE vendors SET remaining=remaining-1,revenue=revenue+$1 WHERE place=$2",
            [price, place],
          );
          await tx.query("INSERT INTO purchases VALUES($1,$2,$3,$4,$5,$6)", [
            order,
            place,
            account,
            price,
            minute,
            days ? (Math.floor(minute / 1440) + days) * 1440 : null,
          ]);
          return balances(tx);
        }),
      ),
  );
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "agentara", version: "1.0.0" });
  await mcp.connect(b);
  await client.connect(a);
  return {
    balances,
    seed,
    renew: database
      ? (time) =>
          db.transaction(async (tx) => {
            await settleWeek(tx, time);
            return balances(tx);
          })
      : undefined,
    async pay(i, day) {
      if (database) return { ...(await balances()), paid: false };
      const id = walletId(i);
      return db.transaction(async (tx) => {
        const { rows } = await tx.query(
          "INSERT INTO wages VALUES($1,$2,2500) ON CONFLICT DO NOTHING RETURNING cents",
          [id, day],
        );
        if (rows.length)
          await tx.query("UPDATE wallets SET cents=cents+2500 WHERE id=$1", [
            id,
          ]);
        return { ...(await balances(tx)), paid: !!rows.length };
      });
    },
    async buy(buyer, order, place = "coffee", guest) {
      const response = await client.callTool({
        name: place === "coffee" ? "buy_latte" : "buy_local",
        arguments: {
          buyer,
          order,
          ...(guest ? { guest } : {}),
          ...(place === "coffee" ? {} : { place }),
        },
      });
      if (response.isError) throw Error("Order failed");
      return JSON.parse(response.content[0].text);
    },
    async load() {
      return (await db.query("SELECT data FROM town WHERE id=1")).rows[0]?.data;
    },
    async save(data, tx = db) {
      await tx.query(
        "INSERT INTO town VALUES(1,$1) ON CONFLICT(id) DO UPDATE SET data=excluded.data",
        [JSON.stringify(data)],
      );
    },
    // Visitors are known by a random token in their own browser. Only its hash
    // is kept. Number 0 is the visitor held in the town's own record.
    async guest(token, claim = false) {
      const known = (
        await db.query("SELECT id,name,data FROM guests WHERE token=$1", [
          token,
        ])
      ).rows[0];
      if (known) return known;
      if (claim) {
        const { rows } = await db.query(
          "UPDATE guests SET token=$1 WHERE id=0 AND token IS NULL RETURNING id,name,data",
          [token],
        );
        if (rows.length) return rows[0];
      }
      return db.transaction(async (tx) => {
        const row = (
          await tx.query(
            "INSERT INTO guests(token) VALUES($1) RETURNING id,name,data",
            [token],
          )
        ).rows[0];
        await tx.query(
          "INSERT INTO wallets VALUES($1,$2) ON CONFLICT DO NOTHING",
          [walletId(visitorId, row.id), database ? 10000 : 3000],
        );
        return row;
      });
    },
    async saveGuest(id, name, data) {
      await db.query(
        "UPDATE guests SET name=$2,data=$3,seen=now() WHERE id=$1",
        [id, name ?? null, data ? JSON.stringify(data) : null],
      );
    },
    async record(i, message, reply, time, guest = 0) {
      await db.query(
        "INSERT INTO chats(resident,message,reply,at_minute,guest) VALUES($1,$2,$3,$4,$5)",
        [i, message, reply, Math.floor(time), guest],
      );
    },
    async history(i, guest = 0) {
      return (
        await db.query(
          "SELECT message,reply,at_minute FROM chats WHERE resident=$1 AND guest=$2 ORDER BY id DESC LIMIT 16",
          [i, guest],
        )
      ).rows.reverse();
    },
    async restock() {
      await db.transaction(async (tx) => {
        await tx.exec("UPDATE cafe SET milk=16,beans=20");
        for (const [place, { stock }] of Object.entries(products))
          await tx.query("UPDATE vendors SET remaining=$1 WHERE place=$2", [
            stock,
            place,
          ]);
      });
      return balances();
    },
    async close() {
      await client.close();
      await mcp.close();
      await db.close();
    },
  };
}
