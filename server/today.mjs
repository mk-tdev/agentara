// What happened on one valley day, told from the records alone. Nothing here
// asks a model, so it costs nothing to look.
import { profiles, first } from "../src/map.js";

const kinds = [
  "message",
  "visitor",
  "plan",
  "proposal",
  "outcome",
  "attendance",
];
export async function today(db, day) {
  const from = day * 1440,
    { rows } = await db.query(
      `SELECT actor,minute,detail FROM pilot_events
       WHERE minute>=$1 AND minute<$2 AND detail->>'kind' = ANY($3)
       ORDER BY id LIMIT 6000`,
      [from, from + 1440, [...kinds, "relationship"]],
    );
  const talks = new Map(),
    plans = [],
    kept = [],
    missed = [],
    changes = new Map(),
    friends = [],
    guests = [],
    seen = new Set();
  for (const { actor, minute, detail: d } of rows) {
    if (d.kind === "message") {
      if ((d.speaker ?? actor) !== actor) continue;
      const id =
        d.conversation ??
        d.thread ??
        (d.plan
          ? "walk:" + d.plan
          : "pair:" + [actor, d.other].sort((a, b) => a - b).join("-"));
      if (!talks.has(id)) talks.set(id, { id, minute, who: [], lines: [] });
      const t = talks.get(id);
      for (const i of [actor, d.other])
        if (i != null && !t.who.includes(i)) t.who.push(i);
      t.lines.push({
        i: actor,
        text: d.text.replace(/^["“\s]+|["”\s]+$/g, ""),
      });
      continue;
    }
    if (d.kind === "visitor") {
      guests.push({ i: actor, who: d.who ?? null, minute });
      continue;
    }
    if (d.kind === "relationship") {
      const key = actor + ">" + d.other,
        c = changes.get(key) ?? { i: actor, j: d.other, from: d.before };
      c.to = d.after;
      if (d.impression) c.impression = d.impression;
      changes.set(key, c);
      if (
        / · considers a friend$/.test(d.text) &&
        !profiles[actor].family.includes(d.other)
      )
        friends.push({ i: actor, j: d.other, minute });
      continue;
    }
    // Both people write down what they share. Tell it once.
    const once = [d.plan ?? "", minute, d.text].join("/");
    if (seen.has(once)) continue;
    seen.add(once);
    const entry = { minute, i: actor, j: d.other ?? null, text: d.text };
    if (d.kind === "plan" && /^Agreed to/.test(d.text)) plans.push(entry);
    if (d.attendance) kept.push(entry);
    else if (d.kind === "outcome") {
      if (!d.result && / met at |[Cc]ompleted/.test(d.text)) kept.push(entry);
      else if (
        d.result === "missed" ||
        /[Mm]issed|did not meet|never met|without a verified encounter/.test(
          d.text,
        )
      )
        missed.push(entry);
    }
  }
  const moved = [...changes.values()]
    .map((c) => ({ ...c, by: c.to - c.from }))
    .filter((c) => c.by)
    .sort((a, b) => Math.abs(b.by) - Math.abs(a.by));
  // The longest exchanges, each by its most telling line.
  const overheard = [...talks.values()]
    .filter((t) => t.lines.length > 1)
    .sort((a, b) => b.lines.length - a.lines.length)
    .slice(0, 6)
    .map((t) => ({
      id: t.id,
      minute: t.minute,
      who: t.who,
      turns: t.lines.length,
      line: t.lines
        .slice()
        .sort(
          (a, b) => Math.min(b.text.length, 160) - Math.min(a.text.length, 160),
        )[0],
    }));
  const spoke = new Map();
  for (const t of talks.values())
    for (const i of t.who) spoke.set(i, (spoke.get(i) ?? 0) + 1);
  return {
    day,
    conversations: talks.size,
    people: spoke.size,
    talkative: [...spoke]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([i, n]) => ({ i, n })),
    quiet: profiles.length - spoke.size,
    plans,
    kept,
    missed,
    friends,
    warmer: moved.filter((c) => c.by > 0).slice(0, 5),
    cooler: moved.filter((c) => c.by < 0).slice(0, 5),
    overheard,
    guests: {
      talks: guests.length,
      residents: [...new Set(guests.map((g) => g.i))],
      names: [...new Set(guests.map((g) => g.who).filter(Boolean))],
    },
    headline: headline(talks.size, spoke.size, plans, kept, friends),
  };
}
function headline(talks, people, plans, kept, friends) {
  if (!talks) return "A quiet day. Nobody has been overheard yet.";
  const count = (n, one, many) => n + " " + (n === 1 ? one : many);
  const parts = [
    count(people, "person", "people") +
      " talked in " +
      count(talks, "conversation", "conversations"),
  ];
  if (plans.length)
    parts.push(count(plans.length, "plan was", "plans were") + " made");
  if (kept.length)
    parts.push(count(kept.length, "meeting", "meetings") + " happened");
  if (friends.length)
    parts.push(
      first(friends[0].i) +
        " began to count " +
        first(friends[0].j) +
        " a friend",
    );
  return (
    (parts.length > 1
      ? parts.slice(0, -1).join(", ") + " and " + parts.at(-1)
      : parts[0]) + "."
  );
}
