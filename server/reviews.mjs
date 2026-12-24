import { createHash } from "node:crypto";

// A review is an attributed overlay. Never edit the original event or send
// corrections to someone outside the original audience.
const digest = (note) =>
  createHash("sha256").update(note.slice(0, 320).toWellFormed()).digest("hex");
const compact = (note) => {
  const line = note.replace(/\s+/g, " ");
  return line.length > 175 ? line.slice(0, 174).toWellFormed() + "…" : line;
};
export async function reviews(db) {
  const all = new Map();
  const map = (i) => {
    if (!all.has(i)) all.set(i, new Map());
    return all.get(i);
  };
  const rows = (
    await db.query(
      "SELECT DISTINCT ON(actor,experience) * FROM pilot_reviews ORDER BY actor,experience,revision DESC",
    )
  ).rows;
  for (const row of rows) map(row.actor).set(row.experience, row);
  return {
    inspect(i) {
      return [...map(i).values()].map(
        ({ fingerprint, highlight, ...row }) => row,
      );
    },
    forget(i, channel) {
      for (const [id, row] of map(i))
        if (row.channel === channel) map(i).delete(id);
    },
    async edit({ actor, experience, mode, note, revision }, journal, save) {
      const entry = journal.evidence.find((e) => e.id === experience);
      const old = map(actor).get(experience);
      if (
        (!entry && !old) ||
        (old?.revision ?? 0) !== revision ||
        (!old && mode === "restore")
      )
        return {
          error: "This memory changed. Reload the source before editing.",
        };
      // Ensure the stable journal number cannot be reused after a crash.
      await save();
      // A visitor can clear history while the checkpoint is pending.
      const valid = () =>
        map(actor).get(experience) === old &&
        (old || journal.evidence.includes(entry));
      if (!valid()) return { error: "The memory is no longer current." };
      const row = (
        await db.query(
          `INSERT INTO pilot_reviews(actor,experience,revision,channel,minute,mode,note,fingerprint,highlight)
      SELECT $1,$2,$3::int+1,$4,$5,$6,$7,$8,$9
      WHERE coalesce((SELECT max(revision) FROM pilot_reviews WHERE actor=$1 AND experience=$2),0)=$3
      ON CONFLICT DO NOTHING RETURNING *`,
          [
            actor,
            experience,
            revision,
            old?.channel ?? entry.channel,
            old?.minute ?? entry.at,
            mode,
            mode === "correct" ? note.trim() : null,
            old?.fingerprint ?? digest(entry.note),
            old?.highlight ?? digest(compact(entry.note)),
          ],
        )
      ).rows[0];
      if (!row || !valid())
        return { error: "Reload the latest memory review." };
      map(actor).set(experience, row);
      return { revision: row.revision, mode };
    },
    context(i, j, archive, turn, visitor) {
      const active = [...map(i).values()].filter((r) => r.mode !== "restore");
      if (!active.length) return { j, archive, turn };
      function matching(e) {
        return active.find(
          (r) =>
            r.minute === e.at &&
            r.channel === e.channel &&
            (typeof e.id === "number"
              ? e.id === r.experience
              : digest(e.note) === r.fingerprint),
        );
      }
      const apply = (e) => {
        const r = matching(e);
        if (!r) return [e];
        if (r.mode === "exclude") return [];
        return [
          {
            id: e.id,
            at: e.at,
            channel: e.channel,
            kind: e.kind,
            confidence: "operator correction",
            source: "review",
            note: "Correction to earlier recall · " + r.note,
          },
        ];
      };
      const summaries = {};
      for (const [channel, a] of Object.entries(j.summaries))
        summaries[channel] = {
          ...a,
          highlights: a.highlights.filter(
            (h) =>
              !active.some(
                (r) =>
                  r.channel === channel &&
                  r.minute === h.at &&
                  (h.id != null
                    ? h.id === r.experience
                    : r.highlight === digest(h.line)),
              ),
          ),
        };
      if (visitor && active.some((r) => r.channel === visitor)) {
        // The separate visitor history has no stable event IDs. Fall back to
        // the reviewed audience-specific journal instead of leaking raw copies.
        turn = { ...turn, history: [], recalled: [] };
      }
      return {
        j: {
          ...j,
          evidence: j.evidence.flatMap(apply),
          recent: j.recent.flatMap(apply),
          summaries,
        },
        archive: archive.flatMap(apply),
        turn,
      };
    },
  };
}
