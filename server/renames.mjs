import { createHash } from "node:crypto";
import { folk, profiles } from "../src/map.js";

// Someone in the valley goes by a new name. Their life stays theirs, and
// everyone who knew them remembers them by the name they use now.
const letter = "[\\p{L}\\p{N}]";
const literal = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const parts = (name) => [name.split(" ")[0], name.split(" ").at(-1)];

export function renamer(pairs) {
  const swaps = new Map();
  for (const [was, now] of pairs) {
    const [first, last] = parts(was);
    const taken = folk.some(
      (p) => p && p.name !== now && parts(p.name).includes(last),
    );
    if (!taken) swaps.set(last, parts(now)[1]);
    swaps.set(first, parts(now)[0]);
    swaps.set(was, now);
  }
  const known = [...swaps.keys()].sort((a, b) => b.length - a.length);
  const pattern = new RegExp(
    `(?<!${letter})(?:${known.map(literal).join("|")})(?!${letter})`,
    "gu",
  );
  const text = (s) => s.replace(pattern, (was) => swaps.get(was));
  const deep = (v) =>
    typeof v === "string"
      ? text(v)
      : Array.isArray(v)
        ? v.map(deep)
        : v && typeof v === "object"
          ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x)]))
          : v;
  return { text, deep, known };
}

const digest = (s) => createHash("sha256").update(s).digest("hex");
const clip = (note) => note.slice(0, 320).toWellFormed();
const compact = (note) => {
  const line = note.replace(/\s+/g, " ");
  return line.length > 175 ? line.slice(0, 174).toWellFormed() + "…" : line;
};

// Runs before the world is read, all at once or not at all.
export async function settleNames(db) {
  const { rows: found } = await db.query(
    "SELECT to_regclass('pilot_state')::text AS state",
  );
  if (!found[0].state) return 0;
  return db.transaction(async (tx) => {
    const row = (
      await tx.query("SELECT minds,overview FROM pilot_state WHERE id=1")
    ).rows[0];
    if (!row) return 0;
    const { names, called = names } = row.minds;
    // An unfamiliar roster is for society() to refuse.
    if (JSON.stringify(names) !== JSON.stringify(profiles.map((p) => p.id)))
      return 0;
    const changed = profiles.filter((p, i) => called[i] !== p.name).length;
    if (!changed) return 0;
    // An earlier version may have reopened the valley after a change of name
    // and written the first names again.
    const pairs = profiles.flatMap((p, i) =>
      [...new Set([p.id, called[i]])]
        .filter((was) => was !== p.name)
        .map((was) => [was, p.name]),
    );
    const { text, deep, known } = renamer(pairs);
    const mention = known.map(literal).join("|");

    // A review finds its memory by fingerprint, so both change together.
    const { rows: reviews } = await tx.query("SELECT * FROM pilot_reviews");
    for (const r of reviews) {
      const { rows: events } = await tx.query(
        "SELECT detail FROM pilot_events WHERE actor=$1 AND minute=$2 AND detail->>'kind' IN ('message','visitor')",
        [r.actor, r.minute],
      );
      const notes = [
        ...(row.minds.people[r.actor]?.journal?.evidence ?? [])
          .filter((e) => e.id === r.experience)
          .map((e) => e.note),
        ...events.map(({ detail: d }) =>
          d.kind === "visitor"
            ? `${d.who || "Visitor"}: ${d.question} · You: ${d.text}`
            : `${called[d.speaker] ?? "Speaker"}: ${d.text}`,
        ),
      ];
      const note = notes.find((n) => digest(clip(n)) === r.fingerprint);
      await tx.query(
        "UPDATE pilot_reviews SET note=$4,fingerprint=$5,highlight=$6 WHERE actor=$1 AND experience=$2 AND revision=$3",
        [
          r.actor,
          r.experience,
          r.revision,
          r.note === null ? null : text(r.note),
          note ? digest(clip(text(note))) : r.fingerprint,
          note ? digest(compact(clip(text(note)))) : r.highlight,
        ],
      );
    }

    for (const [table, key, column] of [
      ["town", "id", "data"],
      ["guests", "id", "data"],
      ["pilot_events", "id", "detail"],
    ]) {
      let after = -1;
      for (;;) {
        const { rows } = await tx.query(
          `SELECT ${key} AS id,${column} AS body FROM ${table} WHERE ${key}>$1 AND ${column}::text ~ $2 ORDER BY ${key} LIMIT 500`,
          [after, mention],
        );
        if (!rows.length) break;
        await tx.query(
          `UPDATE ${table} SET ${column}=e.body FROM jsonb_to_recordset($1::jsonb) AS e(id bigint, body jsonb) WHERE ${table}.${key}=e.id`,
          [JSON.stringify(rows.map((r) => ({ id: r.id, body: deep(r.body) })))],
        );
        after = rows.at(-1).id;
      }
    }
    const { rows: chats } = await tx.query(
      "SELECT id,message,reply FROM chats WHERE message ~ $1 OR reply ~ $1",
      [mention],
    );
    for (const c of chats)
      await tx.query("UPDATE chats SET message=$2,reply=$3 WHERE id=$1", [
        c.id,
        c.message && text(c.message),
        c.reply && text(c.reply),
      ]);
    const { rows: prompts } = await tx.query(
      "SELECT actor,part,revision,body FROM pilot_prompts WHERE body ~ $1",
      [mention],
    );
    for (const p of prompts)
      await tx.query(
        "UPDATE pilot_prompts SET body=$4 WHERE actor=$1 AND part=$2 AND revision=$3",
        [p.actor, p.part, p.revision, text(p.body)],
      );

    await tx.query("UPDATE pilot_state SET minds=$1,overview=$2 WHERE id=1", [
      JSON.stringify({
        ...deep(row.minds),
        names,
        called: profiles.map((p) => p.name),
      }),
      JSON.stringify(deep(row.overview)),
    ]);
    return changed;
  });
}
