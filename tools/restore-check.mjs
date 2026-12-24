// Only the synthetic fixture created by tools/test-postgres.mjs. The archive
// stays in memory and the restore target must be a new, disposable database.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { postgres } from "../server/postgres.mjs";
import { openStore } from "../server/store.mjs";
import { society } from "../server/society.mjs";

function docker(command, args, input) {
  return execFileSync(
    "docker",
    ["compose", "exec", "-T", "db", command, "-U", "agentara", ...args],
    { input, maxBuffer: 32 * 1024 * 1024 },
  );
}

async function inventory(db) {
  const { rows } = await db.query(
    "SELECT tablename FROM pg_tables WHERE schemaname='agentara' ORDER BY tablename",
  );
  const tables = {};
  for (const { tablename } of rows) {
    assert.match(tablename, /^[a-z_]+$/);
    const result = await db.query(
      'SELECT to_jsonb(t) AS entry FROM "' +
        tablename +
        '" t ORDER BY to_jsonb(t)::text',
    );
    tables[tablename] = result.rows;
  }
  return tables;
}

export async function rehearse(admin, base, source) {
  assert.match(source, /^check_[0-9a-f]{20}$/);
  assert.equal(new URL(base).host, "127.0.0.1:55432");
  const target = "check_" + randomBytes(10).toString("hex");
  const original = await postgres(base + source);
  let baseline, archive;
  try {
    baseline = await inventory(original);
    assert.equal(baseline.pending_resident_orders.length, 1);
    archive = docker("pg_dump", ["-Fc", "-n", "agentara", source]);
  } finally {
    await original.close();
  }
  const started = Date.now();
  await admin.query("CREATE DATABASE " + target);
  try {
    docker(
      "pg_restore",
      ["--exit-on-error", "--single-transaction", "-d", target],
      archive,
    );
    const db = await postgres(base + target);
    let store;
    try {
      assert.deepEqual(await inventory(db), baseline);
      store = await openStore(
        null,
        () => {
          throw Error("Unexpected order during restore");
        },
        db,
      );
      const s = Object.assign(await store.load(), await store.balances());
      const a = await society(s, db, store, false, {});
      assert.equal(a.enabled.size, 50);
      assert.equal(s.wallets[18], 9550);
      assert.equal(s.people[18].log[0].text, "Bought a latte");
      assert.equal(s.time, 620);
      await a.save();
      assert.deepEqual(await store.pendingOrders(), []);
      const { rows } = await db.query(
        "SELECT count(*)::int AS n FROM pilot_events WHERE actor=18 AND detail->>'text'='Bought a latte'",
      );
      assert.equal(rows[0].n, 1);
      assert.equal(
        (await db.query("SELECT * FROM pilot_calls")).rows.length,
        0,
      );
      console.log(
        "Restored %d tables and verified 50 residents and one pending purchase in %d ms.",
        Object.keys(baseline).length,
        Date.now() - started,
      );
      // Terminate only the rehearsal writer in the newly created restore
      // database. The next owner must be able to acquire the lease.
      const pid = (await db.query("SELECT pg_backend_pid() AS pid")).rows[0]
        .pid;
      const disconnected = new Promise((resolve) => db.onLost(resolve));
      const ended = await admin.query(
        "SELECT pg_terminate_backend(pid) AS ok FROM pg_stat_activity WHERE datname=$1 AND pid=$2",
        [target, pid],
      );
      assert.equal(ended.rows[0].ok, true);
      await Promise.race([
        disconnected,
        new Promise((_, reject) =>
          setTimeout(
            () => reject(Error("Lost connection was not detected")),
            5000,
          ).unref(),
        ),
      ]);
      await assert.rejects(db.query("SELECT 1"), /connection lost/);
      const newOwner = await postgres(base + target);
      try {
        assert.equal(
          (
            await newOwner.query(
              "SELECT count(*)::int AS n FROM pending_resident_orders",
            )
          ).rows[0].n,
          0,
        );
      } finally {
        await newOwner.close();
      }
      console.log("Writer loss detected. Replacement acquired the lease.");
    } finally {
      if (store) await store.close();
      else await db.close();
    }
  } finally {
    await admin.query("DROP DATABASE " + target);
  }
}
