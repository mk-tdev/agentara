// Only use this project's local Docker service. Never accept deployment credentials.
import pg from "pg";
import { readFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
const password = (await readFile(".pilot/db-password", "utf8")).trim();
const url =
  "postgresql://agentara:" + encodeURIComponent(password) + "@127.0.0.1:55432/";
const client = new pg.Client(url + "valley");
await client.connect();
const database = "check_" + randomBytes(10).toString("hex");
try {
  await client.query("CREATE DATABASE " + database);
  try {
    execFileSync(
      process.execPath,
      ["--pressure", "--crash", "--pool-check"].includes(process.argv[2])
        ? ["tools/" + process.argv[2].slice(2) + ".mjs"]
        : process.argv[2] === "--legacy"
          ? ["tools/import-check.mjs", ...process.argv.slice(3)]
          : [
              "--test",
              process.argv.includes("--sessions")
                ? "tools/session-check.mjs"
                : process.argv.includes("--recovery")
                  ? "tests/recovery.test.mjs"
                  : "tests/society.test.mjs",
            ],
      {
        stdio: "inherit",
        env: { ...process.env, PHASE2_TEST_DATABASE_URL: url + database },
      },
    );
    if (process.argv.includes("--recovery")) {
      const { rehearse } = await import("./restore-check.mjs");
      await rehearse(client, url, database);
    }
  } finally {
    await client.query("DROP DATABASE " + database);
  }
} finally {
  await client.end();
}
