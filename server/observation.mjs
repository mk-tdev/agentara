import { providers } from "../src/pilot.js";

// Separate operator data from the minds, visitor feeds and inference context.
export const observationSchema = `
 ALTER TABLE pilot_calls ADD COLUMN IF NOT EXISTS task text;
 ALTER TABLE pilot_calls ADD COLUMN IF NOT EXISTS failover text;
 CREATE TABLE IF NOT EXISTS pilot_annotations(event bigint PRIMARY KEY, note text NOT NULL);
 CREATE TABLE IF NOT EXISTS pilot_runs(id bigserial PRIMARY KEY, label text NOT NULL, captured timestamptz DEFAULT now(), metrics jsonb NOT NULL);
 CREATE TABLE IF NOT EXISTS pilot_invoices(day date, provider text, usd numeric(20,10) NOT NULL, PRIMARY KEY(day,provider));
`;
const validId = (x) => typeof x === "string" && /^[1-9]\d{0,17}$/.test(x);
const validDay = (d) => Number.isSafeInteger(d) && d >= 1 && d <= 1000000;
const invalid = { error: "Check observation filters or values." };
const clean = (v, n) =>
  typeof v === "string" && v.trim() && v.length <= n && !v.includes("\0");
const links = ["plan", "conversation", "message", "favor", "call", "thread"];
const iso = () => new Date().toISOString().slice(0, 10);

export async function observe(db, data, live) {
  const {
    action,
    actor,
    before,
    event,
    query = "",
    kind = "",
    day,
    from = 1,
    to = Math.floor(live.overview().time / 1440) + 1,
    utc = iso(),
    provider,
    usd,
    link,
    value,
  } = data;
  if (action === "annotate") {
    if (
      !validId(event) ||
      typeof data.note !== "string" ||
      data.note.length > 1000 ||
      data.note.includes("\0") ||
      data.generation !== live.generation
    )
      return invalid;
    const note = data.note.trim();
    if (note) {
      const r = await db.query(
        "INSERT INTO pilot_annotations(event,note) SELECT id,$2 FROM pilot_events WHERE id=$1 ON CONFLICT(event) DO UPDATE SET note=excluded.note RETURNING event",
        [event, note],
      );
      if (!r.rows.length) return invalid;
    } else
      await db.query("DELETE FROM pilot_annotations WHERE event=$1", [event]);
    return { event, note };
  }
  if (action === "capture" || action === "export") {
    if (
      !validDay(from) ||
      !validDay(to) ||
      to < from ||
      to > Math.floor(live.overview().time / 1440) + 1
    )
      return invalid;
    // Strict allowlist. No free text, labels, identities, arbitrary keys or JSON detail in exports.
    const metrics = (
      await db.query(
        `SELECT count(*)::int entries,count(distinct actor)::int residents,
 count(*) FILTER(WHERE detail->>'kind'='decision')::int decisions,
 count(*) FILTER(WHERE detail->>'kind'='relationship')::int appraisals,
 count(*) FILTER(WHERE detail->>'kind'='message' AND actor::text=detail->>'speaker')::int lines,
 count(distinct detail->>'conversation') FILTER(WHERE detail->>'kind'='message')::int conversations,
 count(distinct detail->>'plan')::int plans,
 count(distinct detail->>'plan') FILTER(WHERE detail->>'attendance'='true')::int attended,
 count(distinct detail->>'plan') FILTER(WHERE detail->>'result'='completed')::int finished,
 count(distinct detail->>'plan') FILTER(WHERE detail->>'result'='missed')::int missed,
 count(distinct detail->>'plan') FILTER(WHERE detail->>'result'='cancelled')::int cancelled,
 count(distinct detail->>'favor')::int favors,
 count(distinct detail->>'message') FILTER(WHERE detail->>'kind'='correspondence')::int correspondence,
 count(*) FILTER(WHERE detail->>'progress'='interruption')::int interruptions
 FROM pilot_events WHERE minute >= $1 AND minute < $2`,
        [(from - 1) * 1440, to * 1440],
      )
    ).rows[0];
    if (action === "export") return { from, to, metrics };
    if (!clean(data.label, 60)) return invalid;
    await db.query("INSERT INTO pilot_runs(label,metrics) VALUES($1,$2)", [
      data.label.trim(),
      JSON.stringify({ from, to, ...metrics }),
    ]);
    return { metrics };
  }
  if (action === "compare")
    return {
      runs: (
        await db.query(
          "SELECT id::text AS ref,label,captured,metrics FROM pilot_runs ORDER BY id DESC LIMIT 100",
        )
      ).rows,
    };
  if (
    typeof utc !== "string" ||
    !/^\d{4}-\d\d-\d\d$/.test(utc) ||
    !Number.isFinite(Date.parse(utc)) ||
    new Date(utc).toISOString().slice(0, 10) !== utc ||
    utc < "2000-01-01" ||
    utc > iso()
  )
    return invalid;
  if (action === "reconcile") {
    if (
      typeof provider !== "string" ||
      provider === "local" ||
      !Object.hasOwn(providers, provider) ||
      !(usd === null || (Number.isFinite(usd) && usd >= 0 && usd <= 1000000))
    )
      return invalid;
    if (usd === null)
      await db.query(
        "DELETE FROM pilot_invoices WHERE day=$1 AND provider=$2",
        [utc, provider],
      );
    else
      await db.query(
        "INSERT INTO pilot_invoices(day,provider,usd) VALUES($1,$2,$3) ON CONFLICT(day,provider) DO UPDATE SET usd=excluded.usd",
        [utc, provider, usd],
      );
    return { utc, provider, usd };
  }
  if (data.costs) {
    const rows = (
      await db.query(
        `SELECT provider,actor,task,count(*)::int attempts,count(failover)::int backups,
 count(*) FILTER (WHERE status<>'ok')::int incomplete,
 count(*) FILTER (WHERE cost IS NULL)::int unknown,sum(cost)::float8 estimate
 FROM pilot_calls WHERE day=$1 GROUP BY provider,actor,task ORDER BY provider,actor,task`,
        [utc],
      )
    ).rows;
    const invoices = (
      await db.query(
        "SELECT provider,usd::float8 billed FROM pilot_invoices WHERE day=$1",
        [utc],
      )
    ).rows;
    const totals = [
      ...new Set([...rows, ...invoices].map((r) => r.provider)),
    ].map((provider) => {
      const list = rows.filter((r) => r.provider === provider);
      const sum = (k) => list.reduce((v, r) => v + (r[k] ?? 0), 0);
      const estimate = sum("estimate"),
        unknown = sum("unknown"),
        billed = invoices.find((r) => r.provider === provider)?.billed ?? null;
      return {
        provider,
        estimate,
        billed,
        attempts: sum("attempts"),
        unknown,
        variance: unknown || billed == null ? null : billed - estimate,
      };
    });
    return { utc, rows, totals };
  }
  if (
    (actor != null && (!Number.isInteger(actor) || actor < 0 || actor >= 50)) ||
    (before != null && !validId(before)) ||
    (day != null && !validDay(day)) ||
    (query !== "" && !clean(query, 120)) ||
    (kind !== "" && !clean(kind, 40)) ||
    (link != null && (!links.includes(link) || !clean(value, 160)))
  )
    return invalid;
  const rows = (
    await db.query(
      `SELECT e.id::text AS ref,e.actor,minute,detail,n.note,
 c.task,c.provider,c.model,c.status,c.failover,c.cost::float8 AS estimate
 FROM pilot_events e LEFT JOIN pilot_annotations n ON n.event=e.id
 LEFT JOIN pilot_calls c ON c.id=CASE WHEN e.detail->>'call' ~ '^[0-9]{1,18}$' THEN (e.detail->>'call')::bigint END
 WHERE ($1::int IS NULL OR e.actor=$1) AND ($2::bigint IS NULL OR e.id<$2)
 AND ($3::int IS NULL OR (e.minute>=($3-1)*1440 AND e.minute<$3*1440))
 AND ($4='' OR detail->>'kind'=$4)
 AND ($5='' OR strpos(lower(detail::text||' '||coalesce(n.note,'')),lower($5))>0)
 AND ($6::text IS NULL OR detail->>($6::text)=$7)
 ORDER BY e.id DESC LIMIT 41`,
      [
        actor ?? null,
        before ?? null,
        day ?? null,
        kind,
        query,
        link ?? null,
        link ? value : null,
      ],
    )
  ).rows;
  return { events: rows.slice(0, 40), more: rows.length > 40 };
}
