// Diagnostic only. This uses the test runner's disposable database.
// The permanent world's session lock and guest temp tables stay unchanged.
import assert from "node:assert/strict";
import pg from "pg";
import { postgres } from "../server/postgres.mjs";
import { initialize } from "../server/control.mjs";

const url = process.env.PHASE2_TEST_DATABASE_URL;
assert.match(
  url ?? "",
  /^postgresql:\/\/agentara:[^@]*@127\.0\.0\.1:55432\/check_[0-9a-f]{20}$/,
);
const db = await postgres(url);
const config = {
  connectionString: url,
  options: "-c search_path=agentara -c statement_timeout=15000",
};
const write = new pg.Pool({ ...config, max: 4 });
const read = new pg.Pool({ ...config, max: 2 });
const now = () => performance.now();
const p95 = (values) =>
  Number(
    values
      .sort((a, b) => a - b)
      [Math.ceil(values.length * 0.95) - 1].toFixed(3),
  );
try {
  await initialize(db);
  await db.exec(`INSERT INTO pilot_events(actor,minute,detail)
 SELECT i%50, i/7, jsonb_build_object('kind','capacity','text','synthetic entry '||i)
 FROM generate_series(0,99999) AS i`);
  await db.exec("ANALYZE pilot_events");
  console.log((await db.query("SHOW server_version")).rows[0].server_version);
  for (const pass of [1, 2])
    for (const pooled of [false, true]) {
      const waiting = [],
        writes = [],
        pages = [];
      const start = now();
      for (let batch = 0; batch < 60; batch++) {
        await Promise.all(
          Array.from({ length: 12 }, async (_, k) => {
            const t = now(),
              writing = k < 8;
            const run = async (client) => {
              waiting.push(now() - t);
              if (writing)
                await client.query(
                  "INSERT INTO pilot_events (actor,minute,detail) VALUES ($1,$2,$3)",
                  [
                    (batch + k) % 50,
                    144000 + batch,
                    JSON.stringify({
                      kind: "pressure",
                      text: "synthetic entry",
                    }),
                  ],
                );
              else {
                const page = await client.query(
                  "SELECT id,minute,detail FROM pilot_events WHERE actor=$1 ORDER BY id DESC LIMIT 50",
                  [(batch + k) % 50],
                );
                assert.equal(page.rows.length, 50);
              }
            };
            if (!pooled) await db.transaction(run);
            else {
              const client = await (writing ? write : read).connect();
              try {
                await client.query("BEGIN");
                await run(client);
                await client.query("COMMIT");
              } catch (e) {
                await client.query("ROLLBACK");
                throw e;
              } finally {
                client.release();
              }
            }
            (writing ? writes : pages).push(now() - t);
          }),
        );
      }
      const ms = now() - start;
      const result = await db.query(
        "DELETE FROM pilot_events WHERE minute>=144000",
      );
      assert.equal(result.rowCount, 480);
      console.log(
        JSON.stringify({
          pass,
          pooled,
          ms,
          waitAndBegin: p95(waiting),
          write: p95(writes),
          read: p95(pages),
        }),
      );
    }
} finally {
  await Promise.all([read.end(), write.end(), db.close()]);
}
