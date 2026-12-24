// Shared preparation for resident pairs, multi-stop outings and visitor bookings.
// Only navigation changes here. A departure is never proof of attendance.
import { profiles, spots, distance } from "../src/map.js";
import { location, rooms, nearPerson, line } from "../src/rooms.js";
import { minutes } from "../src/hikes.js";
import { weekday } from "../src/almanac.js";
import { asleep, dayOff } from "./simulation.mjs";
import { journey, opening, resetMotion } from "./movement.mjs";

export function working(i, t) {
  const p = profiles[i],
    minute = t % 1440;
  return (
    asleep(p, minute) ||
    (p.child && minute > 1140) ||
    !!(
      p.work &&
      !dayOff(p, i, t) &&
      !(p.work === "school" && [0, 6].includes(weekday(t))) &&
      minute >= p.shift - 20 &&
      minute < p.shift + p.hours
    )
  );
}
// Reserve the journey and a minimum changeover even when the preferred
// travel buffer is unavailable. Both calendars must fit the same terms.
export function canAttend(s, pair, where, at, now) {
  return pair.every((i) => {
    const lead =
      Math.ceil(
        minutes(location(s.people[i]), spots[where], profiles[i].pace),
      ) + 5;
    if (at - now < lead) return false;
    for (let u = at - lead; u <= at + 30; u++) if (working(i, u)) return false;
    return true;
  });
}
export function here(q, k) {
  return (
    !!q &&
    !q.trip &&
    (rooms[k] ? q.room === k : !q.room && distance(q.pos, spots[k]) < 5)
  );
}
export function travel(i, from, to) {
  return Math.ceil(minutes(from, spots[to], profiles[i].pace) * 1.25) + 12;
}
export function departure(s, p, i) {
  return (
    p.at - travel(i, location(s.people[i]), p.where) - (p.margin?.[i] ?? 0)
  );
}
export function preparing(p, i, t) {
  return p && (p.departed?.[i] != null || p.at - t <= 70 || t >= p.start);
}
export function fits(s, p, i, k, stay = 10) {
  if (
    !p ||
    !["confirmed", "travelling"].includes(p.status) ||
    p.at - s.time > 360 ||
    !spots[k]
  )
    return true;
  if (k === p.where) return true;
  if (p.departed?.[i] != null) return false;
  const q = s.people[i];
  const outward = q.last === k && !q.trip ? 0 : travel(i, location(q), k);
  return (
    s.time +
      outward +
      stay +
      travel(i, spots[k], p.where) +
      (p.margin?.[i] ?? 0) <=
    p.at
  );
}
export function prepareTravel(s, p, i, t, occupied, record) {
  const q = s.people[i];
  if (t < p.at - 360 && t < (p.start ?? Infinity)) return;
  const due =
    p.departed?.[i] != null || t >= p.start || t >= departure(s, p, i);
  if (!due) return;
  const log = (kind, text, detail = {}) =>
    record(i, kind, text, {
      private: true,
      plan: p.id,
      revision: p.revision ?? 1,
      ...detail,
    });
  const row = ((p.progress ??= {})[i] ??= {});
  const reason = occupied(i)
    ? "With a visitor"
    : q.room === "race" || q.room === "cable"
      ? "In transit"
      : working(i, t)
        ? "Work, school or rest"
        : null;
  if (reason) {
    if (row.delay !== reason) log("journey", reason + " delayed departure.");
    delete row.since;
    row.delay = reason;
    return;
  }
  delete row.delay;
  if (p.departed?.[i] == null) {
    (p.departed ??= {})[i] = t;
    row.eta = t + travel(i, location(q), p.where) - 12;
    if (!here(q, p.where))
      log("journey", "Set out for " + spots[p.where][2] + ".", {
        eta: row.eta,
      });
  }
  // Rebuild the path from the resident's actual position, including indoor exits.
  if (q.trip && q.target !== p.where) {
    row.redirect = q.target;
    log(
      "journey",
      "Changed course from " +
        (spots[q.target]?.[2] ?? "another trip") +
        " to " +
        spots[p.where][2] +
        ".",
    );
    resetMotion(q);
    q.last = "";
  }
  if (!here(q, p.where)) delete row.since;
  else row.since ??= t;
  if (here(q, p.where) && row.arrived == null) {
    row.arrived = t;
    log("attendance", "Reached " + spots[p.where][2] + ".");
  }
  return p.where;
}
// Two people can be inside the same plaza radius on opposite sides of it.
// Seek a free spot with line of sight. Only physical arrival can count.
export function closeGap(s, p, where, t) {
  if (rooms[where] || p.regroupAt > t) return;
  const [a, b] = p.pair.map((i) => s.people[i]);
  if (!here(a, where) || !here(b, where) || nearPerson(a, b, 5)) return;
  p.regroupAt = t + 3;
  // If the first person was boxed in, let the other try next.
  const order = p.lastApproach === p.pair[1] ? [a, b] : [b, a];
  for (const who of order) {
    const other = who === a ? b : a;
    const midpoint = other.pos.map((v, j) => (v + spots[where][j]) / 2);
    const target = opening(s, who, null, midpoint, 1.6);
    if (
      !target ||
      !line(null, target, other.pos) ||
      distance(target, other.pos) >= 5
    )
      continue;
    p.lastApproach = who === a ? p.pair[0] : p.pair[1];
    journey(who, null, target);
    who.target = where;
    who.status = "Looking for a meeting partner";
    return;
  }
}
export function finishTravel(s, p, t, occupied) {
  for (const i of p.members ?? p.pair) {
    const row = ((p.progress ??= {})[i] ??= {}),
      q = s.people[i];
    row.outcome = occupied(i)
      ? "With a visitor"
      : (row.delay ??
        (here(q, p.where)
          ? "At meeting point"
          : q.trip
            ? "Travelling to " + (spots[q.target]?.[2] ?? "another destination")
            : working(i, t)
              ? "Work, school or rest"
              : p.departed?.[i] != null
                ? "Away from meeting point"
                : "Did not set out"));
    if (row.since != null && here(q, p.where) && !occupied(i))
      row.waited = Math.max(0, t - row.since);
  }
}
