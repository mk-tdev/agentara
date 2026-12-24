// Import a consistent copy, never the original PGlite directory. Target must
// be an empty database behind the PostgreSQL owner lock. No secrets or
// browser access tokens are transferable between installations.
import { PGlite } from "@electric-sql/pglite";
import { cp, mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { folk, profiles, visitorId } from "../src/map.js";
import { world, upgrade } from "../server/simulation.mjs";
import { seedWorld } from "../server/entropy.mjs";
import { openStore } from "../server/store.mjs";
import { weekAt } from "../server/allowance.mjs";
import { society } from "../server/society.mjs";
import { postgres } from "../server/postgres.mjs";

const keys = {
  town: "id",
  wallets: "id",
  cafe: "id",
  vendors: "place",
  sales: "id",
  purchases: "id",
  wages: "resident,day",
  chats: "id",
  guests: "id",
};
const ensure = (ok, message) => {
  if (!ok) throw Error("Legacy import: " + message);
};
async function extract(db) {
  const data = {};
  for (const [table, order] of Object.entries(keys)) {
    const present = (await db.query("SELECT to_regclass($1) AS name", [table]))
      .rows[0].name;
    if (!present && table === "guests") {
      data.guests = [{ id: 0, name: null, data: null, token: null }];
      continue;
    }
    ensure(present, "missing " + table);
    data[table] = (
      await db.query("SELECT * FROM " + table + " ORDER BY " + order)
    ).rows;
  }
  const s = data.town[0]?.data;
  ensure(
    data.town.length === 1 &&
      s?.world === world &&
      upgrade(s) === s &&
      Number.isFinite(s.time),
    "incompatible town or clock",
  );
  ensure(
    profiles.length === 50 &&
      visitorId === 50 &&
      s.people.length === folk.length,
    "unexpected resident slots",
  );
  const wallets = new Set(data.wallets.map((w) => w.id)),
    guests = new Set(data.guests.map((g) => g.id));
  for (const [i, p] of s.people.entries()) {
    ensure(
      p &&
        Array.isArray(p.pos) &&
        Array.isArray(p.log) &&
        p.links &&
        wallets.has(i === visitorId ? 0 : i + 1),
      "missing slot or wallet " + i,
    );
    for (const key of Object.keys(p.links))
      ensure(
        /^g\d+$/.test(key)
          ? guests.has(+key.slice(1))
          : Number.isInteger(+key) && !!s.people[+key],
        "unknown relationship",
      );
  }
  for (const g of data.guests) {
    g.token = null;
    ensure(!g.id || wallets.has(1000 + g.id), "guest wallet");
  }
  for (const c of data.chats) {
    c.guest ??= 0;
    ensure(
      !!folk[c.resident] && guests.has(c.guest),
      "unknown chat participant",
    );
  }
  for (const e of [...data.sales, ...data.purchases, ...data.wages])
    ensure(wallets.has(e.buyer ?? e.resident), "unknown account");
  for (const k of Object.keys(s))
    ensure(
      !/^(?:.*api_?key|credential|token|secret|password)$/i.test(k),
      "unexpected credential field",
    );
  const fingerprint = createHash("sha256")
    .update(JSON.stringify([folk.map((p) => p?.name), data]))
    .digest("hex");
  s.speed = 0;
  s.inside = false;
  s.chat = null;
  seedWorld(s, parseInt(fingerprint.slice(0, 8), 16));
  return { data, fingerprint };
}

export async function readCopy(path) {
  ensure(
    (await readFile(join(path, "PG_VERSION"), "utf8")).trim().match(/^\d+$/),
    "missing PGlite snapshot",
  );
  const temp = await mkdtemp(join(tmpdir(), "agentara-copy-"));
  try {
    const copy = join(temp, "data");
    await cp(path, copy, {
      recursive: true,
      verbatimSymlinks: true,
      filter: async (name) => {
        const { lstat } = await import("node:fs/promises");
        ensure(!(await lstat(name)).isSymbolicLink(), "unsupported symlink");
        return true;
      },
    });
    const db = new PGlite(copy);
    try {
      return await extract(db);
    } finally {
      await db.close();
    }
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}

export async function migrate(url, source) {
  const { data, fingerprint } = source;
  const db = await postgres(url);
  let store;
  try {
    const { rows } = await db.query(
      "SELECT tablename FROM pg_tables WHERE schemaname=current_schema()",
    );
    if (rows.some((r) => r.tablename === "legacy_import")) {
      ensure(
        (await db.query("SELECT source FROM legacy_import")).rows[0]?.source ===
          fingerprint,
        "different source, refusing overwrite",
      );
      return false;
    }
    ensure(!rows.length, "target must be empty");
    store = await openStore(
      null,
      () => {
        throw Error("No live commands during import");
      },
      db,
    );
    await db.transaction(async (tx) => {
      // Only the fresh schema created above has been seeded.
      await tx.exec(
        "TRUNCATE town,wallets,cafe,vendors,sales,purchases,wages,chats,guests",
      );
      for (const [table, order] of Object.entries(keys)) {
        const records = data[table];
        for (let start = 0; start < records.length; start += 250) {
          const batch = records.slice(start, start + 250);
          const cols = Object.keys(batch[0]);
          ensure(
            cols.every((c) => /^[a-z_]+$/.test(c)),
            "unexpected column",
          );
          const fields = cols.join(",");
          await tx.query(
            "INSERT INTO " +
              table +
              " (" +
              fields +
              ") SELECT " +
              fields +
              " FROM jsonb_populate_recordset(NULL::" +
              table +
              ",$1::jsonb)",
            [JSON.stringify(batch)],
          );
        }
        const actual = (
          await tx.query("SELECT * FROM " + table + " ORDER BY " + order)
        ).rows;
        ensure(
          actual.length === records.length &&
            actual.every((r, i) =>
              Object.keys(records[i]).every((k) =>
                isDeepStrictEqual(r[k], records[i][k]),
              ),
            ),
          "verification failed for " + table,
        );
      }
      for (const table of ["guests", "chats"])
        await tx.exec(
          "SELECT setval(pg_get_serial_sequence('" +
            table +
            "','id'),coalesce(max(id),0)+1,false) FROM " +
            table,
        );
      const t = data.town[0].data.time;
      await tx.query(
        "UPDATE allowance_cycle SET week=$1,stock_day=$2 WHERE id=1",
        [weekAt(t), Math.floor(t / 1440)],
      );
      await tx.exec("CREATE TABLE legacy_import(source text PRIMARY KEY)");
      await tx.query("INSERT INTO legacy_import VALUES($1)", [fingerprint]);
    });
    const s = Object.assign(await store.load(), await store.balances());
    const live = await society(s, db, store, false, {});
    ensure(
      live.enabled.size === 50 && !live.overview().used,
      "import must start offline",
    );
    await live.save();
    return true;
  } finally {
    if (store) await store.close();
    else await db.close();
  }
}
