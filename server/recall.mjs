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
        ].includes(w),
    ),
  );
const hits = (a, b) => [...a].filter((w) => b.has(w)).length;

export function indexExperience(j, item, d) {
  const index = (j.evidence ??= []);
  const { channel, kind, at, note } = item;
  const speech = kind === "message" || kind === "visitor";
  const claim = kind === "visitor" ? d.question : d.text;
  const source =
    kind === "visitor"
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
  if (correction) {
    const topic = words(claim);
    const prior = index.find(
      (x) =>
        x.channel === channel &&
        x.source === source &&
        !x.correctedBy &&
        hits(topic, words(x.note)) >= 2,
    );
    e.correction = true;
    if (prior) {
      e.possibleRevisionOf = prior.id;
      prior.correctedBy = e.id;
    }
  }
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
  return [...result];
}
