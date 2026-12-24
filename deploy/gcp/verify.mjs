// Run on stdin in the app container. No credential, token or text is printed.
// Authorize read-only inspection without waking inference or joining the town.
import http from "node:http";
import assert from "node:assert/strict";
import pg from "pg";
import { createHash } from "node:crypto";
const { PHASE2_OWNER_TOKEN: token, PHASE2_DATABASE_URL: dbUrl } = process.env;
function request(action, cookie = "") {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: "127.0.0.1",
        port: 4174,
        path: "/control",
        method: "POST",
        headers: { "content-type": "application/json", cookie },
        signal: AbortSignal.timeout(8000),
      },
      (res) => {
        let body = "";
        res.on("data", (chunk) => (body += chunk));
        res.on("error", reject);
        res.on("end", () => {
          try {
            resolve({
              status: res.statusCode,
              cookie: res.headers["set-cookie"]?.[0]?.split(";")[0],
              data: JSON.parse(body),
            });
          } catch {
            reject(Error("Invalid app response"));
          }
        });
      },
    );
    req.on("error", reject);
    req.end(JSON.stringify(action));
  });
}
const login = await request({ action: "login", token });
assert.equal(login.status, 200);
const { data, status } = await request({ action: "overview" }, login.cookie);
await request({ action: "logout" }, login.cookie);
assert.equal(status, 200);
assert.equal((await request({ action: "overview" }, login.cookie)).status, 401);
assert.equal(data.ids.length, 50);
assert.equal(data.speed, 0);
assert.equal(data.guestCount, 0);
assert.equal(data.guests.length, 0);
assert.equal(data.money.budget, 5);
assert.ok(data.credentials.openai !== "missing");
const db = new pg.Client({ connectionString: dbUrl });
await db.connect();
try {
  await db.query("BEGIN READ ONLY");
  await db.query("SET LOCAL search_path TO agentara");
  const {
    rows: [summary],
  } = await db.query(`SELECT
 (SELECT count(*) FROM pilot_events) AS events,
 (SELECT count(*) FROM pilot_calls) AS calls,
 (SELECT count(*) FROM pilot_calls WHERE status='pending') AS pending,
 (SELECT sum(cents) FROM wallets) AS cents,
 (SELECT data->>'time' FROM town WHERE id=1) AS minute`);
  assert.equal(summary.pending, "0");
  assert.equal(Number(summary.minute), data.time);
  const hash = createHash("sha256");
  for (const table of [
    "wallets",
    "purchases",
    "sales",
    "vendors",
    "cafe",
    "pilot_spend",
    "pilot_routes",
    "pilot_credentials",
    "pilot_prompts",
    "pilot_events",
    "chats",
  ]) {
    const { rows } = await db.query(
      "SELECT to_jsonb(t)::text AS row FROM " + table + " t ORDER BY 1",
    );
    hash.update(table);
    for (const r of rows) hash.update(r.row);
  }
  hash.update(JSON.stringify(data.plans.map((p) => [p.id, p.status, p.at])));
  await db.query("COMMIT");
  console.log(
    JSON.stringify({
      ...summary,
      accountingAndHistory: hash.digest("hex"),
      paused: true,
      residents: 50,
    }),
  );
} finally {
  await db.end();
}
