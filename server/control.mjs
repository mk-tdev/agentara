import { providers } from "../src/pilot.js";
import { today } from "./today.mjs";

export async function initialize(db) {
  await db.exec(`
 CREATE TABLE IF NOT EXISTS pilot_state(id int PRIMARY KEY, minds jsonb NOT NULL, overview jsonb NOT NULL, saved_at timestamptz NOT NULL DEFAULT now());
 CREATE TABLE IF NOT EXISTS pilot_events(id bigserial PRIMARY KEY, actor int NOT NULL, minute int NOT NULL, detail jsonb NOT NULL);
 CREATE INDEX IF NOT EXISTS pilot_history ON pilot_events(actor,id DESC);
 CREATE INDEX IF NOT EXISTS pilot_messages ON pilot_events(id DESC) WHERE detail->>'kind' IN ('message','visitor');
 CREATE INDEX IF NOT EXISTS pilot_conversation_notes ON pilot_events(id DESC) WHERE detail->>'conversation' IS NOT NULL AND detail->>'kind'<>'message';
 CREATE TABLE IF NOT EXISTS pilot_routes(id int PRIMARY KEY, version int NOT NULL DEFAULT 0, settings jsonb NOT NULL);
 INSERT INTO pilot_routes(id,settings) VALUES(1,'{}') ON CONFLICT DO NOTHING;
 CREATE TABLE IF NOT EXISTS pilot_usage(day date PRIMARY KEY, calls int NOT NULL);
 CREATE TABLE IF NOT EXISTS pilot_credentials(provider text PRIMARY KEY, sealed text NOT NULL);
 CREATE TABLE IF NOT EXISTS pilot_calls(
   id bigserial PRIMARY KEY, started timestamptz NOT NULL DEFAULT now(), day date NOT NULL,
   actor int NOT NULL, provider text NOT NULL, model text NOT NULL, topic text NOT NULL,
   status text NOT NULL DEFAULT 'pending', usage jsonb, cost numeric(16,10), elapsed int);
 CREATE INDEX IF NOT EXISTS pilot_calls_day ON pilot_calls(day,id DESC);
 ALTER TABLE pilot_calls ADD COLUMN IF NOT EXISTS request jsonb;
 ALTER TABLE pilot_calls ADD COLUMN IF NOT EXISTS visitor_id int;
 CREATE TABLE IF NOT EXISTS pilot_spend(day date PRIMARY KEY, usd numeric(20,10) NOT NULL, blocked boolean NOT NULL DEFAULT false);
 INSERT INTO pilot_spend(day,usd,blocked) SELECT day,coalesce(sum(cost),0),bool_or(cost IS NULL) FROM pilot_calls GROUP BY day ON CONFLICT DO NOTHING;
 CREATE TABLE IF NOT EXISTS pilot_prompts(
   actor int NOT NULL, part text NOT NULL, revision int NOT NULL, body text,
   modified timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(actor,part,revision));
 `);
  // Prompt texts are for debugging. The costs and conversations stay.
  await db.exec(
    "UPDATE pilot_calls SET request=NULL WHERE request IS NOT NULL AND day < current_date - 30; CREATE INDEX IF NOT EXISTS pilot_minutes ON pilot_events(minute);",
  );
  // The database lease guarantees no previous process can complete these
  // calls. Keep their spend reservations and never dispatch them again.
  await db.exec(
    "UPDATE pilot_calls SET status='interrupted' WHERE status='pending'",
  );
  return (await db.query("SELECT minds FROM pilot_state WHERE id=1")).rows[0]
    ?.minds;
}

export async function checkpoint(tx, minds, overview, events) {
  await tx.query(
    `INSERT INTO pilot_state(id,minds,overview) VALUES(1,$1,$2) ON CONFLICT(id)
 DO UPDATE SET minds=excluded.minds,overview=excluded.overview,saved_at=now()`,
    [JSON.stringify(minds), JSON.stringify(overview)],
  );
  if (events.length)
    await tx.query(
      `INSERT INTO pilot_events(actor,minute,detail)
 SELECT actor,minute,detail FROM jsonb_to_recordset($1::jsonb) AS e(actor int, minute int, detail jsonb)`,
      [JSON.stringify(events)],
    );
}

export const policy = async (db) =>
  (await db.query("SELECT version,settings FROM pilot_routes WHERE id=1"))
    .rows[0];

export async function control(db, data, live) {
  const { action, actor, before, provider, model, version } = data;
  if (action === "savePrompt") return live.editPrompt(data);
  if (action === "mind" || action === "requests") {
    if (!Number.isInteger(actor) || actor < 0 || actor >= 50)
      return { error: "Unknown resident" };
    if (action === "mind") return live.inspect(actor);
    if (before !== undefined && !/^\d{1,18}$/.test(String(before)))
      return { error: "Invalid cursor" };
    const { rows } = await db.query(
      "SELECT id::text AS ref,started,topic,provider,model,status,request FROM pilot_calls WHERE actor=$1 AND ($2::bigint IS NULL OR id<$2) ORDER BY id DESC LIMIT 10",
      [actor, before ?? null],
    );
    return { calls: rows };
  }
  if (action === "credential")
    return live.changeCredential(provider, data.key, data.remove);
  if (action === "today") {
    if (!Number.isInteger(data.day) || data.day < 0 || data.day > 1e6)
      return { error: "Unknown day" };
    return today(db, data.day);
  }
  if (action === "convene") return live.convene(data.topic);
  if (action === "conversations") {
    const calls = (
      await db.query(
        "SELECT id::text AS ref,actor,topic,provider,model,status,usage,cost::float8 AS usd,elapsed,started FROM pilot_calls ORDER BY id DESC LIMIT 100",
      )
    ).rows;
    const totals = (
      await db.query(
        "SELECT count(*)::int AS attempts, count(*) FILTER(WHERE cost IS NULL)::int AS unpriced, sum(cost)::float8 AS usd FROM pilot_calls WHERE day=$1",
        [new Date().toISOString().slice(0, 10)],
      )
    ).rows[0];
    const distribution = (
      await db.query(
        "SELECT actor,count(*)::int AS calls,sum(cost)::float8 AS usd FROM pilot_calls WHERE day=$1 GROUP BY actor ORDER BY usd DESC NULLS LAST, actor",
        [new Date().toISOString().slice(0, 10)],
      )
    ).rows;
    const messages = (
      await db.query(
        `SELECT e.actor,e.minute,e.detail,c.topic AS channel,c.cost::float8 AS usd,c.usage FROM
        (SELECT id,actor,minute,detail FROM pilot_events WHERE detail->>'kind' IN ('message','visitor') AND (detail->>'speaker' IS NULL OR actor=(detail->>'speaker')::int) ORDER BY id DESC LIMIT 500) e
        LEFT JOIN pilot_calls c ON c.id=CASE WHEN e.detail->>'call' ~ '^[0-9]{1,18}$' THEN (e.detail->>'call')::bigint END ORDER BY e.id DESC`,
      )
    ).rows;
    // Only the operator sees private appraisals. Shared events are recorded
    // in both journals and are displayed once in the transcript.
    const notes = (
      await db.query(`SELECT actor,minute,detail FROM pilot_events
        WHERE detail->>'conversation' IS NOT NULL AND detail->>'kind'<>'message'
        AND (detail->>'kind'='relationship' OR (detail->>'kind' IN ('proposal','plan','outcome')
        AND actor < (detail->>'other')::int)) ORDER BY id DESC LIMIT 500`)
    ).rows.reverse();
    return { calls, totals, distribution, messages, notes };
  }
  if (action === "configure") {
    if (
      (actor !== "town" &&
        actor !== "pilot" &&
        !(Number.isInteger(actor) && actor >= 0 && actor < 50)) ||
      !Number.isSafeInteger(version) ||
      typeof provider !== "string"
    )
      return { error: "Invalid scope" };
    const inherit = provider === "inherit" && actor !== "town";
    if (!inherit && !Object.hasOwn(providers, provider))
      return { error: "Invalid provider" };
    if (
      !inherit &&
      provider !== "local" &&
      (typeof model !== "string" ||
        !/^[a-zA-Z0-9][a-zA-Z0-9_./:-]{0,99}$/.test(model) ||
        /^(sk-|AIza|Bearer)/i.test(model))
    )
      return { error: "Enter a model ID" };
    const routes = await policy(db);
    const prices = data.prices;
    if (
      prices !== undefined &&
      (!Array.isArray(prices) ||
        prices.length !== 4 ||
        !prices.every((v) => Number.isFinite(v) && v >= 0 && v <= 10000))
    )
      return { error: "Check all four USD rates." };
    if (inherit) delete routes.settings[actor];
    else
      routes.settings[actor] = {
        provider,
        model: provider === "local" ? "" : model,
        ...(prices && provider !== "local" ? { prices } : {}),
      };
    const { rows } = await db.query(
      "UPDATE pilot_routes SET settings=$1,version=version+1 WHERE id=1 AND version=$2 RETURNING version,settings",
      [JSON.stringify(routes.settings), version],
    );
    if (!rows.length)
      return { error: "Settings changed. Reload before saving." };
    live?.applyRoutes(rows[0]);
    return rows[0];
  }
  if (action === "history") {
    if (
      !Number.isInteger(actor) ||
      actor < 0 ||
      actor >= 50 ||
      (before !== undefined && !/^\d{1,18}$/.test(String(before)))
    )
      return { error: "Invalid resident or cursor" };
    const { rows } = await db.query(
      "SELECT id::text AS cursor,minute,detail FROM pilot_events WHERE actor=$1 AND ($2::bigint IS NULL OR id<$2) ORDER BY id DESC LIMIT 50",
      [actor, before ?? null],
    );
    return { events: rows };
  }
  if (action !== "overview") return { error: "Unknown command" };
  return live.overview();
}
