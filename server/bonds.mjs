import { draw } from "./entropy.mjs";
// What a town already knows on its first morning, and what there is to say.
import { profiles, spots, clock } from "../src/map.js";
import { upcoming, dayName } from "../src/almanac.js";

const prickly = /rival|war over|argue|never settle/i,
  tender = /nobody is supposed to know|best friends|secret/i;
// Where two people stand before anything has happened in the valley.
export function baseline(i, j) {
  const a = profiles[i];
  if (a.family.includes(j)) return 45;
  const tie = a.ties.find((t) => t.i === j)?.note;
  if (!tie) return 0;
  return prickly.test(tie) ? 12 : tender.test(tie) ? 35 : 25;
}
// Biography becomes a starting point once. Whatever they have lived since
// is kept on top of it.
export function ground(m) {
  if (m.grounded) return;
  profiles.forEach((_, i) => {
    const p = m.people[i];
    p.bonds ??= {};
    profiles.forEach((_, j) => {
      const start = i === j ? 0 : baseline(i, j);
      if (!start) return;
      p.links[j] = Math.min(100, (p.links[j] ?? 0) + start);
      const b = (p.bonds[j] ??= { spoken: 0, friend: false });
      if (start >= 25 && !profiles[i].family.includes(j)) b.friend = true;
    });
  });
  m.grounded = true;
}
const feelings = {
  "much warmer": 4,
  warmer: 2,
  cooler: -2,
  "much cooler": -4,
};
export const shift = (feeling) =>
  Object.hasOwn(feelings, feeling) ? feelings[feeling] : 0;
export const standing = (n) =>
  n >= 60
    ? "very close"
    : n >= 30
      ? "close"
      : n >= 10
        ? "friendly"
        : n > -5
          ? "neutral"
          : n > -20
            ? "wary"
            : "at odds";

const shuffle = (s, list) =>
  list
    .map((v) => [draw(s), v])
    .sort((a, b) => a[0] - b[0])
    .map((v) => v[1]);
// A few real things that could come up. Private exchanges stay private: only
// this person's own doings, the town's public news and the calendar are used.
export function onTheirMind(i, j, s, m) {
  const a = profiles[i],
    t = s.time;
  const lived = (m.people[i].journal?.recent ?? [])
    .filter(
      (e) =>
        e.channel === "life" &&
        t - e.at < 2880 &&
        !/^(Heading|Stayed|Left free|Continued|Caught up)/.test(e.note),
    )
    .slice(-8)
    .map((e) => "Earlier: " + e.note);
  const news = (s.events ?? [])
    .filter(
      (e) =>
        e.i == null && e.guest == null && t - e.t < 1440 && e.text.length < 120,
    )
    .slice(0, 4)
    .map((e) => "Town news: " + e.text);
  const next = upcoming(t)
    .filter((e) => e.at - t < 4320)
    .slice(0, 2)
    .map(
      (e) =>
        "Coming up: " +
        e.title +
        (e.now ? ", on now" : ", " + dayName(e.at) + " at " + clock(e.from)),
    );
  const tie = a.ties.find((v) => v.i === j)?.note,
    b = profiles[j];
  const own = [
    "Your goal: " + a.goal,
    a.likes[0] &&
      "A place you like: " +
        spots[a.likes[Math.floor(draw(s) * a.likes.length)]][2],
    tie && "Between you two: " + tie,
    a.family.includes(j) && "Something at home, since you live together",
    b.job && "Their work as " + b.job.toLowerCase(),
  ].filter(Boolean);
  return [
    ...shuffle(s, lived).slice(0, 1),
    ...shuffle(s, [...news, ...next]).slice(0, 1),
    ...shuffle(s, own).slice(0, 2),
  ];
}
