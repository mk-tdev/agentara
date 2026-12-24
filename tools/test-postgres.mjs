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
    execFileSync(process.execPath, ["--test", "tests/society.test.mjs"], {
      stdio: "inherit",
      env: { ...process.env, PHASE2_TEST_DATABASE_URL: url + database },
    });
  } finally {
    await client.query("DROP DATABASE " + database);
  }
} finally {
  await client.end();
}
