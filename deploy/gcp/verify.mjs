// Run on stdin in the app container. No credential, token or text is printed.
// Authorize read-only inspection without waking inference or joining the town.
import http from "node:http";
import assert from "node:assert/strict";
import pg from "pg";
import { createHash } from "node:crypto";
const { PHASE2_OWNER_TOKEN: token, PHASE2_DATABASE_URL: dbUrl } = process.env;
// A release may give residents new names, and the valley's history follows.
// Old and new names count as the same here. Every other word must match.
const renamed =
  /(?<![\p{L}\p{N}])(?:Arjun Singh|Arjun|Singh|Muthu|Theo Martin|Theo|Martin|Sathish)(?![\p{L}\p{N}])/gu;
const unnamed = (row) =>
  JSON.stringify(row, (_, v) =>
    typeof v === "string" ? v.replace(renamed, "·") : v,
  );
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
assert.equal((await request({ action: "overview" })).status, 401);
const login = await request({ action: "login", token });
assert.equal(login.status, 200);
const { data, status } = await request({ action: "overview" }, login.cookie);
if (process.env.VERIFY_SOCIETY === "1") {
  assert.ok(data.community);
  for (const field of ["messages", "trips", "favors", "items"])
    assert.ok(Array.isArray(data.community[field]));
  assert.ok(data.community.visits);
}
if (process.env.VERIFY_OBSERVATION === "1") {
  assert.equal((await request({ action: "observe" })).status, 401);
  if (process.env.VERIFY_RECONNECT !== "1")
    assert.equal(data.telemetry.streams, 0);
  for (const action of ["observe", "compare", "export", "routing"]) {
    const check = await request({ action, actor: 16 }, login.cookie);
    assert.equal(check.status, 200);
    if (action === "export")
      assert.ok(Object.values(check.data.metrics).every(Number.isInteger));
    if (action === "export" && process.env.VERIFY_COMMITMENTS === "1") {
      for (const metric of ["attended", "finished", "missed", "cancelled"])
        assert.ok(Number.isInteger(check.data.metrics[metric]));
    }
    if (action === "routing") assert.equal(check.data.tasks.length, 5);
    if (action === "observe") assert.ok(Array.isArray(check.data.events));
  }
  const accounting = await request(
    { action: "observe", costs: true },
    login.cookie,
  );
  assert.equal(accounting.status, 200);
  assert.ok(Array.isArray(accounting.data.totals));
}
if (process.env.VERIFY_OPERATIONS === "1") {
  for (const action of ["operations", "versions", "promptHistory"]) {
    assert.equal((await request({ action })).status, 401);
    const result = await request(
      { action, actor: 49, part: "identity" },
      login.cookie,
    );
    assert.equal(result.status, 200);
    if (action === "operations") {
      assert.ok(result.data.checkpoint);
      assert.ok(Array.isArray(result.data.rows));
    } else if (action === "versions") {
      assert.equal(result.data.versions[0].version, data.version);
      assert.deepEqual(result.data.versions[0].settings, data.settings);
    } else assert.ok(Array.isArray(result.data.revisions));
  }
}
if (process.env.VERIFY_LIVING_MINDS === "1") {
  assert.ok(data.attention);
  for (const actor of data.ids) {
    const mind = await request({ action: "mind", actor }, login.cookie);
    assert.equal(mind.status, 200);
    assert.ok(mind.data.ambitions.goal);
    assert.ok(Array.isArray(mind.data.journal.evidence));
    if (process.env.VERIFY_OPERATIONS === "1")
      assert.ok(Array.isArray(mind.data.reviews));
  }
}
await request({ action: "logout" }, login.cookie);
assert.equal(status, 200);
assert.equal((await request({ action: "overview" }, login.cookie)).status, 401);
assert.equal(data.ids.length, 50);
assert.equal(data.speed, 0);
assert.equal(data.guestCount, 0);
if (process.env.VERIFY_RECONNECT === "1") {
  // Ordinary main-world browser streams reconnect to the same saved world.
  // Temporary worlds cannot survive shutdown. Always require zero above.
  console.error(
    "Connected main pages",
    data.guests.length,
    "inside",
    data.guests.filter((g) => g.inside).length,
  );
  assert.ok(data.guests.every((g) => g.with == null));
  console.error(
    "Open interactions",
    data.guests.filter((g) => g.with != null).length,
  );
} else assert.equal(data.guests.length, 0);
if (process.env.VERIFY_DEPLOY !== "1") {
  assert.equal(data.money.budget, 5);
  assert.ok(data.credentials.openai !== "missing");
}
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
  ]) {
    const { rows } = await db.query(
      "SELECT to_jsonb(t)::text AS row FROM " + table + " t ORDER BY 1",
    );
    hash.update(table);
    for (const r of rows) hash.update(r.row);
  }
  for (const table of ["pilot_prompts", "pilot_events", "chats"]) {
    const { rows } = await db.query(
      "SELECT to_jsonb(t) AS row FROM " + table + " t",
    );
    hash.update(table);
    for (const r of rows.map((r) => unnamed(r.row)).sort()) hash.update(r);
  }
  hash.update(JSON.stringify(data.plans.map((p) => [p.id, p.status, p.at])));
  if (process.env.VERIFY_DEPLOY === "1") {
    hash.update(JSON.stringify([data.money.budget, data.credentials]));
  }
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
