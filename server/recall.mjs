// A bounded retrieval index over each observer's own journal. Full receipts
// remain in pilot_events. No provider calls, wall clock or simulation draws.
import { profiles } from "../src/map.js";

const words = (text) =>
  new Set(
    (text.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []).filter(
      (w) =>
        ![
          "the",
          "and",
          "that",
          "this",
          "what",
          "when",
          "was",
          "you",
          "your",
          "with",
          "for",
          "have",
          "from",
          "will",
          "are",
          "can",
          "actually",
          "correction",
          "meant",
          "promise",
          "agreed",
          "wrong",
          "bring",
          "longer",
        ].includes(w),
    ),
  );
const hits = (a, b) => [...a].filter((w) => b.has(w)).length;

export function indexExperience(j, item, d) {
  const index = (j.evidence ??= []);
  const { channel, kind, at, note } = item;
  const speech =
    kind === "correspondence" || kind === "message" || kind === "visitor";
  const claim = kind === "visitor" ? d.question : d.text;
  const source =
    kind === "correspondence"
      ? (profiles[d.author]?.name ?? "correspondent")
      : kind === "visitor"
        ? channel
        : kind === "message"
          ? (profiles[d.speaker]?.name ?? "speaker")
          : ["relationship", "reflection", "decision"].includes(kind)
            ? "self"
            : "valley";
  const correction =
    speech &&
    /\b(?:actually|correction|i meant|i was wrong|i meant to say|no longer)\b/i.test(
      claim,
    );
  const promise =
    speech &&
    (d.promise === true ||
      /\b(?:i promise|i'll|i’ll|i will|we agreed)\b/i.test(claim));
  const e = {
    id: j.count,
    at,
    channel,
    kind,
    source,
    confidence: speech
      ? "reported"
      : source === "self"
        ? "personal"
        : "observed",
    note: note.slice(0, 320).toWellFormed(),
  };
  if (kind === "correspondence") {
    e.message = d.message;
    if (d.correction != null) {
      e.correction = true;
      const prior = index.find(
        (x) =>
          x.message === d.correction &&
          x.source === source &&
          x.channel === channel,
      );
      if (prior) {
        e.possibleRevisionOf = prior.id;
        prior.correctedBy = e.id;
      }
    }
  } else if (correction) {
    const topic = words(claim);
    // A correction can challenge only its own speaker's account. A tie
    // leaves the claim open rather than silently choosing the newest one.
    const candidates = index
      .filter(
        (x) => x.channel === channel && x.source === source && !x.correctedBy,
      )
      .map((x) => ({ x, overlap: hits(topic, words(x.claim ?? x.note)) }))
      .filter((c) => c.overlap >= 2)
      .sort((a, b) => b.overlap - a.overlap);
    const prior =
      candidates.length && candidates[0].overlap !== candidates[1]?.overlap
        ? candidates[0].x
        : null;
    e.correction = true;
    if (prior) {
      e.possibleRevisionOf = prior.id;
      prior.correctedBy = e.id;
    }
  }
  if (kind === "visitor") e.claim = String(claim).slice(0, 240).toWellFormed();
  if (promise) e.promise = true;
  if (d.plan != null) e.plan = d.plan;
  if (kind === "outcome" && e.plan != null)
    for (const x of index)
      if (x.plan === e.plan && x.channel === channel) x.resolved = true;
  index.unshift(e);
  if (index.length > 112) {
    const pinned = (x) =>
      x.promise ||
      x.correction ||
      x.correctedBy ||
      (x.kind === "plan" && !x.resolved) ||
      x.kind === "relationship";
    const remove = index.findLastIndex((x) => !pinned(x));
    index.splice(remove < 64 ? -1 : remove, 1);
  }
}

export function retrieve(j, channels, query, t, similarity) {
  const keys = words(query);
  const visible = (j.evidence ?? []).filter((e) =>
    channels.includes(e.channel),
  );
  const score = (e) =>
    3 * Math.min(4, hits(keys, words(e.note))) +
    (e.kind === "plan" && !e.resolved
      ? 7
      : e.promise || e.correction
        ? 4
        : e.kind === "relationship"
          ? 2
          : 0) +
    (e.confidence === "observed" ? 0.5 : 0) +
    2 / (1 + Math.max(0, t - e.at) / 1440) +
    (similarity ? Math.max(0, Math.min(1, similarity(query, e.note))) * 3 : 0);
  const ranked = visible.map((e) => [e, score(e)]).sort((a, b) => b[1] - a[1]);
  const result = new Set();
  for (const [e] of ranked) {
    if (result.size === 6) break;
    const related = visible.find(
      (x) => x.id === (e.correctedBy ?? e.possibleRevisionOf),
    );
    if (related && result.size === 5 && !result.has(related)) continue;
    result.add(e);
    if (related) result.add(related);
  }
  return [...result].map(({ claim, ...e }) => e);
}

// Read only the actor's own copy of this audience's speech. A bounded hot
// index is an accelerator, never the only surviving record of a promise.
export async function archivedSpeech(db, actor, channel, query) {
  const visitor = /^visitor(?:-(\d+))?$/.exec(channel);
  const pair = /^pair-(\d+)$/.exec(channel);
  if (!visitor && !pair && channel !== "group") return [];
  const predicate = visitor
    ? "detail->>'kind'='visitor' AND coalesce(detail->>'guest','0')=$2"
    : pair
      ? "detail->>'kind'='message' AND detail->>'other'=$2 AND detail->>'thread' IS NULL"
      : "detail->>'kind'='message' AND detail->>'thread' IS NOT NULL AND $2::text='group'";
  const terms = [...words(query)].slice(0, 14);
  const { rows } = await db.query(
    `
 WITH visible AS MATERIALIZED (
   SELECT id,minute,detail,CASE WHEN detail->>'kind'='visitor' THEN detail->>'question' ELSE detail->>'text' END AS claim
   FROM pilot_events WHERE actor=$1 AND ${predicate}
 ), ranked AS (
   SELECT *, ts_rank(to_tsvector('simple',claim),to_tsquery('simple',$3)) AS rank FROM visible
 )
 SELECT id::text AS ref,minute,detail,claim FROM ranked
 WHERE rank>0 OR claim ~* $4 OR detail->>'promise'='true'
 ORDER BY rank DESC,id DESC LIMIT 36`,
    [
      actor,
      visitor ? (visitor[1] ?? "0") : pair ? pair[1] : "group",
      terms.join(" | ") || "promise",
      "(i promise|i will|i['’]ll|we agreed|actually|correction|i meant|i was wrong|no longer)",
    ],
  );
  const archive = {};
  for (const row of rows.sort((a, b) => Number(a.ref) - Number(b.ref))) {
    const d = row.detail;
    archive.count = "event-" + row.ref;
    const note = visitor
      ? (d.who || "Visitor") + ": " + row.claim + " · You: " + d.text
      : (profiles[d.speaker]?.name ?? "Speaker") + ": " + row.claim;
    indexExperience(
      archive,
      { channel, at: row.minute, kind: d.kind, note },
      d,
    );
  }
  return archive.evidence ?? [];
}
