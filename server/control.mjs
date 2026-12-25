import { operationsSchema, commands, operate, publish } from "./operations.mjs";
import { observe, observationSchema } from "./observation.mjs";
import { providers, routeKey, tasks, routeFor } from "../src/pilot.js";
import { tariff, visitorRoute } from "./models.mjs";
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
 ${observationSchema}
 ${operationsSchema}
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
  if (commands.has(data.action)) return operate(db, data, live);
  const { action, actor, before, provider, model, version } = data;
  if (
    [
      "observe",
      "annotate",
      "compare",
      "capture",
      "reconcile",
      "export",
    ].includes(action)
  )
    return observe(db, data, live);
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
  // One friendship, told from both sides. A shared line is in two journals.
  if (action === "pair") {
    const { other } = data;
    if (
      ![actor, other].every((k) => Number.isInteger(k) && k >= 0 && k < 50) ||
      actor === other
    )
      return { error: "Unknown pair" };
    const { rows } = await db.query(
      `SELECT actor,minute,detail FROM pilot_events
        WHERE ((actor=$1 AND detail->>'other'=$2::int::text) OR (actor=$2 AND detail->>'other'=$1::int::text))
        AND detail->>'kind' IN ('message','relationship','proposal','plan','outcome')
        AND (detail->>'kind'='relationship' OR actor=LEAST($1::int,$2::int))
        ORDER BY id DESC LIMIT 120`,
      [actor, other],
    );
    return { events: rows };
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
  if (action === "localOnly") {
    if (typeof data.enabled !== "boolean" || !Number.isSafeInteger(version))
      return { error: "Invalid setting" };
    const { settings } = await policy(db);
    settings.localOnly = data.enabled;
    return publish(
      db,
      live,
      version,
      settings,
      data.enabled ? "Pause inference" : "Allow inference",
    );
  }
  if (action === "routing") {
    if (!Number.isInteger(actor) || actor < 0 || actor >= 50)
      return { error: "Unknown resident" };
    const { settings, credentials, money, guestWorld } = live.overview();
    const last = (
      await db.query(
        "SELECT DISTINCT ON(task) task,provider,model,started FROM pilot_calls WHERE task IS NOT NULL AND actor=$1 AND status='ok' AND topic NOT LIKE 'probe:%' ORDER BY task,id DESC",
        [actor],
      )
    ).rows;
    return {
      tasks: Object.keys(tasks).map((task) => {
        const r = ["visitor", "safety"].includes(task)
          ? visitorRoute(settings, actor, { guestWorld }, task)
          : routeFor(settings, actor, task);
        const key = Object.keys(settings).find((k) => settings[k] === r);
        const state = (x) =>
          x.provider === "local"
            ? "Local"
            : !tariff(x.provider, x.model, x.prices)?.some((v) => v > 0)
              ? "Needs pricing"
              : credentials[x.provider] === "missing"
                ? "Missing key"
                : "Configured";
        return {
          task,
          source:
            key == null
              ? "Default"
              : (key.split(":")[0] === "pilot"
                  ? "Pilot"
                  : key.split(":")[0] === "town"
                    ? "Town"
                    : "Personal") + (key.includes(":") ? " task" : " default"),
          route: r,
          status: money.blocked ? "Local only" : state(r),
          backup: r.backup ? state(r.backup) : undefined,
          last: last.find((v) => v.task === task),
        };
      }),
    };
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
    const task = data.task ?? "";
    if (typeof task !== "string" || (task && !Object.hasOwn(tasks, task)))
      return { error: "Unknown task" };
    const key = routeKey(actor, task);
    const inherit = provider === "inherit" && (actor !== "town" || !!task);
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
    const b = data.backup;
    if (
      b != null &&
      (inherit ||
        provider === "local" ||
        !Object.hasOwn(providers, b.provider) ||
        typeof b.provider !== "string" ||
        b.provider === "local" ||
        typeof b.model !== "string" ||
        !/^[a-zA-Z0-9][a-zA-Z0-9_./:-]{0,99}$/.test(b.model) ||
        /^(sk-|AIza|Bearer)/i.test(b.model) ||
        (b.provider === provider && b.model === model) ||
        (b.prices !== undefined &&
          (!Array.isArray(b.prices) ||
            b.prices.length !== 4 ||
            !b.prices.every(
              (v) => Number.isFinite(v) && v >= 0 && v <= 10000,
            ) ||
            !b.prices.some(Boolean))))
    )
      return { error: "Check backup provider, model and pricing." };
    if (b && !tariff(b.provider, b.model, b.prices)?.some((v) => v > 0))
      return { error: "Set backup pricing before enabling failover." };
    if (inherit) delete routes.settings[key];
    else
      routes.settings[key] = {
        ...(b
          ? {
              backup: {
                provider: b.provider,
                model: b.model,
                ...(b.prices ? { prices: b.prices } : {}),
              },
            }
          : {}),
        provider,
        model: provider === "local" ? "" : model,
        ...(prices && provider !== "local" ? { prices } : {}),
      };
    return publish(db, live, version, routes.settings, "Route · " + key);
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
