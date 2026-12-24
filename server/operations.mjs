// Owner settings, separate from resident decisions and autobiographical events.
import { providers, tasks } from "../src/pilot.js";
export const operationsSchema = `
 ALTER TABLE pilot_calls ADD COLUMN IF NOT EXISTS held numeric(20,10);
 CREATE TABLE IF NOT EXISTS pilot_versions(version int PRIMARY KEY, settings jsonb NOT NULL, change text NOT NULL, published timestamptz DEFAULT now());
 INSERT INTO pilot_versions(version,settings,change) SELECT version,settings,'Initial policy' FROM pilot_routes WHERE id=1 ON CONFLICT DO NOTHING;
 CREATE TABLE IF NOT EXISTS pilot_reviews(actor int NOT NULL, experience int NOT NULL, revision int NOT NULL, channel text NOT NULL, minute int NOT NULL, fingerprint text NOT NULL, highlight text NOT NULL, mode text NOT NULL, note text, recorded timestamptz DEFAULT now(), PRIMARY KEY(actor,experience,revision));
`;
export async function publish(db, live, version, settings, change) {
  const next = await db.transaction(async (tx) => {
    const { rows } = await tx.query(
      "UPDATE pilot_routes SET settings=$1,version=version+1 WHERE id=1 AND version=$2 RETURNING version,settings",
      [JSON.stringify(settings), version],
    );
    if (!rows.length) return;
    await tx.query(
      "INSERT INTO pilot_versions(version,settings,change) VALUES($1,$2,$3)",
      [rows[0].version, JSON.stringify(settings), change],
    );
    return rows[0];
  });
  if (!next)
    return {
      error: "Settings changed. Compare the latest revision before saving.",
    };
  live?.applyRoutes(next);
  return next;
}
export const actorOK = (i) => Number.isInteger(i) && i >= 0 && i < 50;
const validTask = (t) => typeof t === "string" && Object.hasOwn(tasks, t);
const validTarget = (target) => {
  if (typeof target !== "string" || target.length > 48) return false;
  const [a, b, c, ...tail] = target.split("/");
  if (tail.length) return false;
  if (a === "resident")
    return (
      String(Number(b)) === b &&
      actorOK(Number(b)) &&
      (c === undefined || validTask(c))
    );
  if (c !== undefined) return false;
  return a === "provider"
    ? Object.hasOwn(providers, b) && b !== "local"
    : a === "task" && validTask(b);
};
export const zones = (actor, task, provider) => [
  "provider/" + provider,
  "task/" + task,
  "resident/" + actor,
  "resident/" + actor + "/" + task,
];
export async function totals(db, day) {
  const rows = (
    await db.query(
      `SELECT actor,task,provider,count(*)::int AS calls,coalesce(sum(coalesce(cost,held)),0)::float8 AS usd, count(*) filter(where cost is null AND held is null)::int AS unknown
 FROM pilot_calls WHERE day=$1 GROUP BY actor,task,provider`,
      [day],
    )
  ).rows;
  const result = {};
  for (const r of rows)
    for (const key of zones(r.actor, r.task, r.provider)) {
      const sum = (result[key] ??= { calls: 0, usd: 0, unknown: 0 });
      sum.calls += r.calls;
      sum.usd += r.usd;
      sum.unknown += r.unknown;
    }
  return result;
}
export function exceeds(rule, usage = {}, reserve = 0) {
  if (!rule) return false;
  return (
    (rule.calls != null && (usage.calls ?? 0) >= rule.calls) ||
    (rule.usd != null &&
      (usage.unknown > 0 ||
        (reserve
          ? (usage.usd ?? 0) + reserve > rule.usd
          : (usage.usd ?? 0) >= rule.usd)))
  );
}
export const commands = new Set([
  "versions",
  "restorePolicy",
  "promptHistory",
  "restorePrompt",
  "reviewMemory",
  "reviewHistory",
  "setLimit",
  "operations",
  "probe",
]);
const invalid = {
  error: "Check the selected scope and revision. Refresh if it has changed.",
};
export async function operate(db, d, live) {
  const { action, version, revision, actor, part, target } = d;
  if (action === "versions") {
    if (d.before != null && (!Number.isSafeInteger(d.before) || d.before < 1))
      return invalid;
    return {
      versions: (
        await db.query(
          "SELECT * FROM pilot_versions WHERE ($1::int IS NULL OR version<$1) ORDER BY version DESC LIMIT 30",
          [d.before ?? null],
        )
      ).rows,
    };
  }
  if (action === "operations") {
    const day = new Date().toISOString().slice(0, 10);
    const usage = await totals(db, day);
    const rows = (
      await db.query(
        `SELECT DISTINCT ON(provider,model) provider,model,status,started,elapsed,actor,task,topic LIKE 'probe:%' AS probe
   FROM pilot_calls WHERE day=$1 ORDER BY provider,model,id DESC`,
        [day],
      )
    ).rows;
    const checkpoint = (
      await db.query("SELECT saved_at FROM pilot_state WHERE id=1")
    ).rows[0]?.saved_at;
    return { day, usage, rows, checkpoint };
  }
  if (action === "promptHistory" || action === "restorePrompt") {
    if (
      (!actorOK(actor) && actor !== -1) ||
      typeof part !== "string" ||
      !/^[a-z]{1,24}$/.test(part)
    )
      return invalid;
    if (action === "promptHistory") {
      if (d.before != null && (!Number.isSafeInteger(d.before) || d.before < 1))
        return invalid;
      return {
        revisions: (
          await db.query(
            "SELECT revision,body,modified FROM pilot_prompts WHERE actor=$1 AND part=$2 AND ($3::int IS NULL OR revision<$3) ORDER BY revision DESC LIMIT 30",
            [actor, part, d.before ?? null],
          )
        ).rows,
      };
    }
    if (!Number.isSafeInteger(target) || target < 0 || target >= revision)
      return invalid;
    const row =
      target === 0
        ? { body: null }
        : (
            await db.query(
              "SELECT body FROM pilot_prompts WHERE actor=$1 AND part=$2 AND revision=$3",
              [actor, part, target],
            )
          ).rows[0];
    if (!row) return invalid;
    return live.editPrompt({ actor, part, revision, body: row.body });
  }
  if (action === "reviewHistory" || action === "reviewMemory") {
    if (
      !actorOK(actor) ||
      !Number.isSafeInteger(d.experience) ||
      d.experience < 1 ||
      d.generation !== live.generation
    )
      return invalid;
    if (action === "reviewHistory")
      return {
        reviews: (
          await db.query(
            "SELECT revision,minute,mode,note,recorded FROM pilot_reviews WHERE actor=$1 AND experience=$2 ORDER BY revision DESC LIMIT 30",
            [actor, d.experience],
          )
        ).rows,
      };
    if (
      !Number.isSafeInteger(revision) ||
      revision < 0 ||
      !["correct", "exclude", "restore"].includes(d.mode) ||
      (d.mode === "correct" &&
        (typeof d.note !== "string" ||
          !d.note.trim() ||
          d.note.includes("\0") ||
          !d.note.isWellFormed() ||
          d.note.length > 240))
    )
      return invalid;
    return live.reviewMemory(d);
  }
  const current = live.overview();
  if (!Number.isSafeInteger(version) || version !== current.version)
    return invalid;
  if (action === "probe") {
    if (
      !actorOK(actor) ||
      !validTask(d.task) ||
      d.generation !== live.generation ||
      d.confirm !== true
    )
      return invalid;
    return live.probe(actor, d.task);
  }
  if (action === "restorePolicy") {
    if (!Number.isSafeInteger(target) || target < 0 || target >= version)
      return invalid;
    const old = (
      await db.query("SELECT settings FROM pilot_versions WHERE version=$1", [
        target,
      ])
    ).rows[0];
    if (!old) return invalid;
    const settings = old.settings;
    // A rollback cannot resume billing or silently grant an unconfigured guest route.
    if (current.settings.localOnly) settings.localOnly = true;
    if (current.guestWorld) {
      for (const r of Object.values(settings))
        for (const candidate of [r, r?.backup]) {
          if (
            candidate?.provider &&
            candidate.provider !== "local" &&
            (candidate.provider === "ollama" ||
              current.credentials[candidate.provider] !== "vault")
          )
            return {
              error:
                "Configure the required guest keys before restoring this policy.",
            };
        }
    }
    return publish(db, live, version, settings, "Restored revision " + target);
  }
  if (action === "setLimit") {
    const { usd, calls } = d;
    if (
      !validTarget(target) ||
      (usd !== null && (!Number.isFinite(usd) || usd < 0 || usd > 5)) ||
      (calls !== null &&
        (!Number.isSafeInteger(calls) || calls < 0 || calls > 1000000))
    )
      return invalid;
    const settings = structuredClone(current.settings),
      limits = (settings.limits ??= {});
    if (usd === null && calls === null) delete limits[target];
    else limits[target] = { usd, calls };
    if (!Object.keys(limits).length) delete settings.limits;
    return publish(db, live, version, settings, "Daily limit · " + target);
  }
  return invalid;
}
