// Calendar decisions are synchronous on the single valley writer. Trips and
// navigation are checkpointed together. Never infer consent from a transcript.
import { profiles, spots, distance, visitorId, clock } from "../src/map.js";
import { location, nearPerson, rooms } from "../src/rooms.js";
import { minutes, feasible, dusk } from "../src/hikes.js";
import { wetOut, weekday } from "../src/almanac.js";
import { cabinAt, cabinHere } from "../src/wonders.js";
import { resetMotion, opening } from "./movement.mjs";
import { asleep, dayOff } from "./simulation.mjs";
import { experience, preference } from "./bonds.mjs";

export const stops = [
  "plaza",
  "park",
  "garden",
  "pier",
  "beach",
  "trailhead",
  "clearing",
  "lookout",
  "falls",
  "hut",
  "summit",
  "spring",
  "cablecar",
  "cabletop",
  "library",
];
const cable = (a, b) =>
  (a === "cablecar" && b === "cabletop") ||
  (a === "cabletop" && b === "cablecar");
const overlaps = (a, b) => a.start < b.until && b.start < a.until;
const day = (t) => Math.floor(t / 1440);
function working(i, t) {
  const p = profiles[i],
    minute = t % 1440;
  return (
    asleep(p, minute) ||
    (p.child && minute > 1140) ||
    (p.work &&
      !dayOff(p, i, t) &&
      !(p.work === "school" && [0, 6].includes(weekday(t))) &&
      minute >= p.shift - 20 &&
      minute < p.shift + p.hours)
  );
}
export function schedule(s, members, route, at) {
  if (
    !Number.isInteger(at) ||
    at < s.time + 10 ||
    at > s.time + 7 * 1440 ||
    !Array.isArray(route) ||
    route.length < 1 ||
    route.length > 8 ||
    route.some((k, n) => !stops.includes(k) || k === route[n - 1])
  )
    return;
  const pace = Math.min(...members.map((i) => profiles[i].pace));
  const lead =
    Math.ceil(
      Math.max(
        ...members.map((i) =>
          minutes(location(s.people[i]), spots[route[0]], profiles[i].pace),
        ),
      ) * 1.2,
    ) + 10;
  const start = at - lead;
  if (start < s.time) return;
  let until = at + 15;
  for (let n = 1; n < route.length; n++) {
    const prev = route[n - 1],
      next = route[n];
    if (
      members.some(
        (i) => !feasible(profiles[i], spots[prev], next, until % 1440),
      )
    )
      return;
    // Allow a full cabin cycle at 4x, including boarding and regrouping.
    until += cable(prev, next)
      ? 254
      : Math.ceil(minutes(spots[prev], spots[next], pace) * 1.15) + 9;
  }
  const last = spots[route.at(-1)];
  until +=
    Math.ceil(
      Math.max(
        ...members.map((i) =>
          minutes(last, spots[profiles[i].home], profiles[i].pace),
        ),
      ) * 1.2,
    ) + 12;
  if (day(start) !== day(until) || until % 1440 > dusk) return;
  for (const i of members) {
    const p = profiles[i];
    if ((p.child || p.age > 72) && route.some((k) => spots[k][1] < -70)) return;
    for (let u = start; u <= until; u += 5) if (working(i, u)) return;
    if (working(i, until)) return;
  }
  return { start, at, until };
}
export function outings({
  s,
  m,
  state,
  now,
  record,
  local,
  enabled,
  allowed,
  occupied,
  canHear,
  paired,
  visiting,
}) {
  const trips = state.trips;
  const open = (p) => p.ended == null;
  const accepted = (p, i) => p.answers[i] === "yes";
  const active = (i) => trips.find((p) => open(p) && accepted(p, i));
  const ready = (p, i) =>
    !paired(i) &&
    !trips.some((q) => q !== p && open(q) && accepted(q, i) && overlaps(p, q));
  const guest = (v) => v.guest?.id ?? 0;
  const viewer = (p) =>
    visiting().find((v) => guest(v) === p.visitor && v.inside);
  function log(p, kind, text, by) {
    p.history.push({ minute: now(), kind, by, revision: p.revision, text });
    for (const i of p.pair)
      if (p.answers[i] !== "no" && (!p.members || p.members.includes(i)))
        record(i, kind, text, {
          plan: p.id,
          revision: p.revision,
          by,
          private: true,
          thread: "outing-" + p.id,
        });
  }
  function end(p, status, why) {
    if (!open(p)) return;
    p.status = status;
    p.ended = now();
    log(p, "outcome", why);
  }
  function propose(i, party, optional, route, at, visitor) {
    if (
      !Array.isArray(party) ||
      !Array.isArray(optional) ||
      (!party.length && visitor == null)
    )
      return;
    const pair = [i, ...party, ...optional];
    if (
      pair.length > 4 ||
      new Set(pair).size !== pair.length ||
      pair.some(
        (j) =>
          !enabled.has(j) ||
          active(j) ||
          paired(j) ||
          (j !== i && (!allowed(i, j) || !canHear(i, j))),
      )
    )
      return;
    if (
      pair.some(
        (j) =>
          profiles[j].child &&
          !pair.some(
            (k) =>
              !profiles[k].minor &&
              profiles[j].home === profiles[k].home &&
              !optional.includes(k),
          ),
      )
    )
      return;
    const slot = schedule(s, pair, route, at);
    if (!slot || slot.start <= now() + 3) return;
    const p = {
      ...slot,
      id: ++m.sequence,
      pair,
      visitor,
      optional,
      route: [...route],
      where: route[0],
      revision: 1,
      organizer: i,
      answers: { [i]: "yes" },
      sent: now(),
      deadline: Math.min(slot.start - 1, now() + 20),
      history: [],
      actual: [],
      status: "inviting",
    };
    trips.unshift(p);
    log(
      p,
      "proposal",
      "Proposed " +
        route.map((k) => spots[k][2]).join(" → ") +
        " at " +
        clock(at) +
        ".",
      i,
    );
    return p;
  }
  function confirm(p) {
    if (
      p.pair.some((i) => !p.optional.includes(i) && !accepted(p, i)) ||
      (p.visitor != null && !p.consent)
    )
      return;
    if (now() < p.deadline && p.optional.some((i) => !p.answers[i])) return;
    const attending = p.pair.filter((i) => accepted(p, i));
    if (attending.some((i) => !ready(p, i)))
      return end(p, "cancelled", "A reservation conflicted.");
    for (const i of p.optional) if (!accepted(p, i)) p.answers[i] = "no";
    p.members = attending;
    p.status = "confirmed";
    log(p, "plan", "Reserved the agreed route and return window.");
  }
  function respond(p, i, act, rev, at, route) {
    if (
      !p ||
      !open(p) ||
      rev !== p.revision ||
      !p.pair.includes(i) ||
      p.answers[i] === "no"
    )
      return false;
    if (act === "withdraw" || act === "cancel") {
      if (p.status === "returning") return false;
      if (act === "cancel" && i !== p.organizer) return false;
      if (!p.optional.includes(i)) {
        if (p.status === "walking")
          returnHome(p, "A required participant withdrew.");
        else end(p, "cancelled", "A required participant withdrew.", i);
      } else {
        log(p, "plan", "Optional participant withdrew.", i);
        p.answers[i] = "no";
        p.members = p.members?.filter((j) => j !== i);
        if (p.status === "inviting") confirm(p);
      }
      return true;
    }
    if (act === "counter") {
      if (
        p.revision >= 5 ||
        !["inviting", "confirmed"].includes(p.status) ||
        now() >= p.start ||
        (p.status === "inviting" && now() >= p.deadline) ||
        p.pair.some((j) => j !== i && !canHear(i, j))
      )
        return false;
      const path = route ?? p.route,
        slot = schedule(s, p.pair, path, at);
      if (
        !slot ||
        slot.start <= now() + 3 ||
        p.pair.some((j) => (active(j) && active(j) !== p) || paired(j))
      )
        return false;
      Object.assign(p, slot, {
        status: "inviting",
        members: undefined,
        departed: undefined,
        route: [...path],
        where: path[0],
        revision: p.revision + 1,
        answers: { [i]: "yes" },
        consent: false,
        sent: now(),
        deadline: Math.min(slot.start - 1, now() + 20),
      });
      log(
        p,
        "counter",
        "Revised to " +
          path.map((k) => spots[k][2]).join(" → ") +
          " at " +
          clock(at) +
          ". Fresh consent required.",
        i,
      );
      return true;
    }
    if (
      p.status !== "inviting" ||
      now() >= p.deadline ||
      p.answers[i] ||
      !["accept", "decline"].includes(act) ||
      !canHear(i, p.organizer)
    )
      return false;
    const yes = act === "accept" && ready(p, i) && !active(i);
    p.answers[i] = yes ? "yes" : "no";
    record(
      i,
      yes ? "reservation" : "refusal",
      yes ? "Held this time." : "Declined the invitation.",
      { plan: p.id, revision: rev },
    );
    if (!yes && !p.optional.includes(i))
      end(p, "declined", "A required invitation was declined.");
    else confirm(p);
    return true;
  }
  function here(q, k) {
    return (
      q &&
      !q.trip &&
      (rooms[k] ? q.room === k : !q.room && distance(q.pos, spots[k]) < 5)
    );
  }
  function returnHome(p, reason) {
    if (p.status === "returning") return;
    p.status = "returning";
    p.reason = reason;
    p.returnBy = now() + 360;
    for (const i of p.members) {
      const q = s.people[i];
      if (
        !occupied(i) &&
        q.room !== "cable" &&
        q.trip &&
        p.route.includes(q.target)
      )
        resetMotion(q);
    }
    log(p, "plan", reason ?? "All agreed stops reached. Heading home.");
  }
  function update(p) {
    const t = now();
    if (p.status === "inviting") {
      for (const i of p.pair) {
        if (!open(p) || p.status !== "inviting") break;
        if (t > p.sent && local(i) && !p.answers[i]) {
          const liked = p.route.some((k) => profiles[i].likes.includes(k));
          const trust = preference(m.people[i].bonds[p.organizer], t);
          const willing =
            trust >= 0 &&
            (liked || trust > 0 || m.people[i].links[p.organizer] > 0);
          respond(p, i, willing ? "accept" : "decline", p.revision);
        }
      }
      if (open(p) && p.status === "inviting" && t >= p.deadline) {
        confirm(p);
        if (p.status === "inviting")
          end(p, "expired", "Missing consent at the response deadline.");
      }
      return;
    }
    if (p.status === "returning") {
      if (p.members.every((i) => here(s.people[i], profiles[i].home)))
        end(
          p,
          p.reason ? "partial" : "completed",
          p.reason
            ? "Returned after a shortened trip."
            : "Everyone returned home.",
        );
      else if (t > p.returnBy)
        end(
          p,
          "partial",
          "Return window closed before all arrivals could be verified.",
        );
      return;
    }
    // A free morning may take somebody far from the point at which
    // they accepted. Recheck each person's actual walk before departure.
    if (t < p.start) {
      if (p.at - t > 360 || t % 5 || wetOut(t, s.sky)) return;
      for (const i of p.members) {
        if (p.departed?.[i] != null || working(i, t) || occupied(i)) continue;
        const q = s.people[i],
          eta = minutes(location(q), spots[p.where], profiles[i].pace);
        if (t + eta * 1.25 + 15 < p.at) continue;
        let clear = true;
        for (let u = t; u < p.start; u += 5)
          if (working(i, u)) {
            clear = false;
            break;
          }
        if (!clear) continue;
        (p.departed ??= {})[i] = t;
        if (q.trip && q.target !== p.where) {
          resetMotion(q);
          q.last = "";
        }
        record(
          i,
          "plan",
          "Left early from the current location to reach the meeting.",
          { private: true, plan: p.id },
        );
      }
      return;
    }
    if (t > p.until || p.members.some((i) => occupied(i) || working(i, t)))
      return returnHome(
        p,
        "A duty or the return deadline interrupted the trip.",
      );
    if (p.status === "confirmed") {
      p.status = "meeting";
      p.index = 0;
      for (const i of p.members) {
        const q = s.people[i];
        if (q.trip && q.target !== p.where && q.room !== "cable") {
          resetMotion(q);
          q.last = "";
        }
      }
      log(p, "plan", "Setting out for the meeting point.");
    }
    const goal = p.route[p.index];
    if (wetOut(t, s.sky) && !rooms[goal] && !p.shelter) {
      if (p.visitor != null)
        return end(p, "cancelled", "Rain cancelled the outdoor meeting.");
      if (p.members.some((i) => s.people[i].room === "cable")) return;
      if (
        p.members.every((i) => location(s.people[i])[1] > -70) &&
        t + 50 < p.until
      ) {
        p.shelter = "library";
        log(p, "plan", "Rain interrupted the route. Regrouping indoors.");
      } else return returnHome(p, "Weather cut the trip short.");
      return;
    }
    if (p.status === "meeting" && t > p.at + 15 && !p.shelter)
      return end(
        p,
        "missed",
        "Rendezvous window closed without the full group.",
      );
    const stop = p.shelter ?? goal;
    if (!p.members.every((i) => here(s.people[i], stop))) return;
    if (p.visitor != null) {
      const visitor = viewer(p)?.people[visitorId];
      if (
        !here(visitor, stop) ||
        !nearPerson(visitor, s.people[p.organizer], 5)
      )
        return;
    }
    if (t < p.at || t < (p.resume ?? 0)) return;
    p.actual.push({ place: stop, at: t, members: [...p.members] });
    log(p, "attendance", "Regrouped at " + spots[stop][2] + ".");
    if (p.shelter) return returnHome(p, "Sheltered from the weather.");
    if (p.index === 0)
      for (const i of p.members)
        for (const j of p.members)
          if (i !== j) experience(m.people[i], j, t, "meeting", p.id, 1);
    if (p.index === p.route.length - 1) return returnHome(p);
    p.status = "walking";
    p.resume = t + 4;
    p.index++;
  }
  function target(i) {
    const p = active(i);
    if (
      !p ||
      p.status === "inviting" ||
      (now() < p.start && p.departed?.[i] == null)
    )
      return;
    if (p.status === "returning") return profiles[i].home;
    if (p.shelter) return p.shelter;
    return p.route[p.index ?? 0];
  }
  function wait(i) {
    const p = active(i);
    if (!p || p.status !== "walking" || p.shelter) return false;
    const a = s.people[i],
      dest = spots[target(i)];
    return (
      !a.room &&
      p.members.some((j) => {
        const b = s.people[j];
        return (
          i !== j &&
          !b.room &&
          distance(a.pos, b.pos) > 4 &&
          distance(a.pos, dest) + 2 < distance(b.pos, dest)
        );
      })
    );
  }
  function ride(i) {
    const q = s.people[i],
      p = active(i);
    if (q.room === "cable" && q.gear?.cabin != null) {
      const c = cabinAt(s.lift, q.gear.cabin);
      q.pos = [c.x, c.z];
      if (c.arrived || q.gear.up !== c.up) {
        const stop = q.gear.up ? "cabletop" : "cablecar";
        const point = opening(s, q, null, spots[stop], 4);
        if (point) {
          q.room = null;
          q.pos = point;
          q.pose = null;
          q.last = q.target = stop;
          q.status = "At " + spots[stop][2];
          delete q.gear;
          q.wait = 6;
        }
      }
      return true;
    }
    if (
      p?.status !== "walking" ||
      p.shelter ||
      !cable(p.route[p.index - 1], target(i)) ||
      here(q, target(i))
    )
      return false;
    if (
      i !== p.members[0] ||
      !p.members.every((j) => here(s.people[j], p.route[p.index - 1]))
    )
      return true;
    const cabin = cabinHere(s, q)?.cabin;
    if (cabin == null) return true;
    const taken = [
      ...visiting()
        .filter(
          (v) => v.people[visitorId].room === "cable" && v.cabin === cabin,
        )
        .map((v) => v.bench ?? 0),
      ...s.people
        .filter((x) => x.room === "cable" && x.gear?.cabin === cabin)
        .map((x) => x.gear.bench),
    ];
    const seats = [0, 1, 2, 3].filter((k) => !taken.includes(k));
    if (seats.length < p.members.length) return true;
    const c = cabinAt(s.lift, cabin);
    for (const j of p.members) {
      const r = s.people[j];
      resetMotion(r);
      r.room = "cable";
      r.gear = { cabin, bench: seats.shift(), up: c.up };
      r.pose = "sit";
      r.status = "Riding the cable car";
      r.pos = [c.x, c.z];
    }
    log(p, "transport", "Boarded a cable car together.");
    return true;
  }
  function step() {
    for (const p of trips) if (open(p)) update(p);
    for (let k = trips.length - 1; k >= 40; k--)
      if (!open(trips[k])) trips.splice(k, 1);
  }
  function jump() {
    for (const p of trips)
      if (
        open(p) &&
        (now() > p.until || (p.status === "inviting" && now() >= p.deadline))
      )
        end(p, "expired", "Skipped time without verified attendance.");
  }
  return {
    active,
    propose,
    respond,
    step,
    jump,
    target,
    wait,
    ride,
    guest,
    open,
    end,
  };
}
