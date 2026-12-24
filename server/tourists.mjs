import { draw } from "./entropy.mjs";
// The comings and goings of ferry passengers: aboard, around town, up the
// mountain, to bed, and back to the pier before the boat leaves.
import {
  folk,
  parties,
  tourists,
  spots,
  distance,
  visitorId,
} from "../src/map.js";
import { rooms, location } from "../src/rooms.js";
import {
  ferryAt,
  boats,
  nextBoat,
  places,
  plank,
  gate,
  ashore,
  queue,
  toWorld,
  toDeck,
} from "../src/crossing.js";
import { high, minutes, dusk } from "../src/hikes.js";
import { advance, journey, resetMotion, vacant } from "./movement.mjs";

const day = (t) => Math.floor(t / 1440);
const comes = (party, d) =>
  (((d - party.offset) % party.every) + party.every) % party.every === 0;
// The visit under way at a given minute, if there is one.
export function visitAt(party, time) {
  for (let d = day(time); d >= day(time) - party.nights; d--) {
    if (!comes(party, d)) continue;
    const from = d * 1440 + boats[party.in].arrive,
      until = (d + party.nights) * 1440 + boats[party.out].leave;
    if (time >= from && time < until) return { from, until };
  }
  return null;
}
export const away = (make, i) => {
  const p = make([0, 0], "At home in " + folk[i].from, 0, 0);
  p.room = "away";
  return p;
};
// Add the travelers to a town that has none, with anyone mid-visit in place.
export function admit(s, make, { destination, settle }) {
  for (let j = 0; j < tourists.length; j++)
    s.people.push(away(make, visitorId + 1 + j));
  for (const party of parties) {
    const visit = visitAt(party, s.time);
    // Someone about to leave would only have time to turn around.
    if (!visit || visit.until - s.time < 150) continue;
    const minute = s.time % 1440,
      night = minute > 1290 || minute < 400,
      lodging = party.home === "pier" ? "lunch" : party.home;
    for (const i of party.members) {
      const p = s.people[i];
      p.room = null;
      arrive(p, visit.until);
      const key = night
        ? lodging
        : party.home === "hut"
          ? "hut"
          : party.musts[0];
      p.pos = spots[key].slice(0, 2);
      destination(s, i, key, night);
      p.pos = p.trip.pos.slice();
      p.room = rooms[key] ? key : null;
      resetMotion(p, true);
      settle(s, i, key);
      p.wait = 20;
      if (night && key === "lunch") {
        p.room = "inn";
        p.pose = p.at = null;
        p.status = "Asleep upstairs at " + spots.lunch[2];
      }
    }
  }
}
function arrive(p, until) {
  Object.assign(p, {
    until,
    seen: [],
    lodge: null,
    going: null,
    next: null,
    climb: false,
    check: 0,
    last: "",
  });
}
export function travelers(
  s,
  {
    destination,
    settle,
    arrived,
    log,
    busy,
    announce,
    asleep,
    pace,
    pay,
    advice,
  },
) {
  let leg = ferryAt(s.time).leg;

  function board(party) {
    for (const i of party.members) {
      const p = s.people[i];
      if (p.room !== "away") continue;
      resetMotion(p);
      arrive(p, (day(s.time) + party.nights) * 1440 + boats[party.out].leave);
      p.room = "ferry";
      p.bound = "in";
      p.slot = s.people.filter((q) => q !== p && q.room === "ferry").length;
      p.pos = places[p.slot % places.length].slice();
      p.angle = (i % 3) - 1;
      p.status = "Crossing the lake on the ferry";
    }
  }
  // Walk a few steps on deck. True once there.
  function stroll(p, to, amount) {
    const d = distance(p.pos, to);
    if (d < 0.02) return true;
    const k = Math.min(1, amount / d);
    p.angle = Math.atan2(to[0] - p.pos[0], to[1] - p.pos[1]);
    p.pos = [
      p.pos[0] + (to[0] - p.pos[0]) * k,
      p.pos[1] + (to[1] - p.pos[1]) * k,
    ];
    return k === 1;
  }
  function aboard(i, p, f, dt) {
    if (p.bound === "in") {
      if (f.leg === "there" || f.leg === "out") {
        // The clock jumped past the landing. Let them off where they stand.
        if (!vacant(s, p, null, ashore)) return;
        p.pos = ashore.slice();
        p.room = null;
      } else if (f.leg === "here" && s.time > f.arrive + 1 + p.slot * 1.1) {
        if (!p.crossing) p.crossing = distance(p.pos, gate) < 0.1;
        if (!stroll(p, p.crossing ? plank : gate, dt * 1.25)) return;
        if (!p.crossing) return void (p.crossing = true);
        if (!vacant(s, p, null, ashore)) return;
        p.angle += f.a;
        p.pos = toWorld(f, p.pos);
        p.room = null;
      } else return;
      p.crossing = false;
      p.last = "pier";
      p.status = "Just off the ferry";
      // Make room for whoever is next, then wait for the others.
      journey(p, null, queue[(p.slot * 2) % 7]);
      p.wait = 1;
      log(s, i, "Stepped off the ferry");
      pay?.(i, day(s.time));
      return;
    }
    if (f.leg === "there" || f.leg === "in") {
      p.room = "away";
      p.pos = [0, 0];
      p.until = null;
      resetMotion(p);
      p.status = "At home in " + folk[i].from;
      return;
    }
    const slot = places[p.slot % places.length];
    if (!p.crossing) p.crossing = stroll(p, gate, dt * 1.25);
    else if (stroll(p, slot, dt * 1.25)) p.angle = Math.PI + (i % 3) - 1;
  }
  const lodging = (p, info) =>
    p.lodge || (info.home === "pier" ? "lunch" : info.home);
  const tonight = (p) => day(p.until) > day(s.time);
  // Is there time to go there, look around, and still make the boat or bed?
  function fits(p, info, key) {
    const here = location(p),
      there = minutes(here, spots[key], info.pace),
      steep = high.has(key);
    if (steep) {
      const youngest = Math.min(
        info.age,
        ...info.family.map((j) => folk[j].age),
      );
      if (youngest < 13 && key !== "falls") return false;
      if (
        (s.time % 1440) +
          there +
          40 +
          (tonight(p)
            ? minutes(spots[key], spots[lodging(p, info)], info.pace)
            : 0) >
        dusk
      )
        return false;
    }
    return (
      s.time +
        there +
        (steep ? 40 : 25) +
        minutes(spots[key], spots.pier, info.pace) +
        60 <
      p.until
    );
  }
  function choose(p, info) {
    const minute = s.time % 1440,
      trip = parties[info.party],
      bed = lodging(p, info);
    if (
      !p.fed &&
      minute > 700 &&
      minute < 840 &&
      location(p)[1] > -70 &&
      !(bed === "hut" && tonight(p)) &&
      fits(p, info, "lunch")
    ) {
      p.fed = day(s.time) + 1;
      return "lunch";
    }
    if (p.fed && p.fed !== day(s.time) + 1) p.fed = 0;
    // Hut guests turn in up there. If they cannot make it, the inn has rooms.
    if (tonight(p) && bed === "hut" && minute > 700) {
      if (p.last === "hut" && minute > 1020) return "hut";
      const walk = minutes(location(p), spots.hut, info.pace);
      if (p.last !== "hut" && minute + walk + 60 > dusk) p.lodge = "lunch";
      else if (p.last !== "hut" && minute + walk + 170 > dusk) return "hut";
    }
    const must = trip.musts.find(
      (k) =>
        !p.seen.includes(k) &&
        // The summit is for the morning after a night at the hut.
        !(k === "summit" && tonight(p)) &&
        fits(p, info, k),
    );
    if (must) return must;
    if (tonight(p) && lodging(p, info) === "hut") return "hut";
    if (minute > 1140 && tonight(p))
      return bed === "hut" && p.last === "hut" ? "hut" : "lunch";
    let list = info.likes.filter(
      (k) =>
        k !== p.last &&
        !(high.has(k) && p.seen.includes(k)) &&
        !(minute > 1080 && k === "clearing") &&
        !(minute < 780 && k === "cinema") &&
        fits(p, info, k),
    );
    const tip = advice?.(s.people.indexOf(p), list);
    if (tip && list.includes(tip)) return tip;
    const unseen = list.filter((k) => !p.seen.includes(k));
    if (unseen.length) list = unseen;
    return (
      list[Math.floor(draw(s) * list.length)] ||
      (p.last === "hut" ? "hut" : "sea")
    );
  }
  const spare = (p, i) => {
    const info = folk[i];
    return p.until - s.time - minutes(location(p), spots.pier, info.pace);
  };
  function head(i, p) {
    p.going = "pier";
    p.next = null;
    p.climb = false;
    const taken = new Set(
      s.people.filter((q) => q !== p && q.going).map((q) => q.queue),
    );
    p.queue = queue.findIndex((_, n) => !taken.has(n));
    if (p.queue < 0) p.queue = 0;
    journey(p, null, queue[p.queue]);
    p.target = "pier";
    p.status = "Walking to the ferry";
  }
  function step(party, f, dt) {
    if (f.leg === "in" && f.boat === party.in && comes(party, day(s.time)))
      board(party);
    let ready = true;
    const present = [];
    for (const i of party.members) {
      const p = s.people[i],
        info = folk[i];
      if (p.room === "away") continue;
      if (p.room === "ferry") {
        ready = false;
        aboard(i, p, f, dt);
        continue;
      }
      present.push(i);
      const minute = s.time % 1440;
      // Missed it: there is a room at the inn, and another boat.
      if (s.time > p.until) {
        p.until = nextBoat(s.time, "leave");
        p.going = null;
        if (day(p.until) > day(s.time)) p.lodge = "lunch";
        log(s, i, "Missed the ferry");
      }
      if (busy(i)) {
        ready = false;
        continue;
      }
      if (p.room === "inn") {
        if (!asleep(info, minute) && minute < 1200) {
          if (!vacant(s, p, "lunch", rooms.lunch.stairs)) continue;
          p.room = "lunch";
          p.pos = rooms.lunch.stairs.slice();
          p.angle = 0;
          p.status = "Down for breakfast at " + spots.lunch[2];
          p.last = "lunch";
          p.wait = 6;
        } else {
          ready = false;
          continue;
        }
      }
      if (!p.going && s.time > (p.check || 0)) {
        const left = spare(p, i) - 35;
        if (left <= 0) head(i, p);
        else p.check = s.time + Math.max(4, left / 3);
      }
      if (p.trip) {
        ready = false;
        if (!advance(s, p, dt * pace(p, info))) continue;
        if (p.going === "gate") {
          p.pos = toDeck(f, p.pos);
          p.angle -= f.a;
          p.room = "ferry";
          p.bound = "out";
          p.crossing = false;
          p.slot = s.people.filter((q) => q !== p && q.room === "ferry").length;
          p.status = "Heading home on the ferry";
          log(s, i, "Boarded the ferry for " + info.from);
        } else if (p.going) {
          p.status = "Waiting for the ferry";
          p.angle = 0;
          p.last = "pier";
        } else if (p.climb) {
          p.climb = false;
          p.room = "inn";
          p.status = "Asleep upstairs at " + spots.lunch[2];
          log(s, i, "Went up to bed at " + spots.lunch[2]);
        } else if (p.target && p.last !== p.target) {
          arrived(i);
          if (!p.seen.includes(p.target)) p.seen.push(p.target);
        } else if (p.target && p.last === p.target && p.station != null)
          settle(s, i, p.target);
        continue;
      }
      if (p.going) {
        ready = false;
        // All ashore first, then all aboard.
        const landed = !s.people.some(
          (q) => q.room === "ferry" && q.bound === "in",
        );
        if (
          p.going === "pier" &&
          f.leg === "here" &&
          f.leave >= p.until - 1 &&
          landed &&
          s.time > f.arrive + 6 + p.queue * 0.5 &&
          s.time < f.leave - 1
        ) {
          p.going = "gate";
          journey(p, null, ashore);
          p.status = "Boarding the ferry";
        }
        continue;
      }
      p.wait -= dt;
      const night = asleep(info, minute),
        bed = lodging(p, info);
      if (night && p.last === bed && !p.next) {
        ready = false;
        if (p.wait > 0) continue;
        p.wait = 12;
        if (bed === "lunch") {
          journey(p, "lunch", rooms.lunch.stairs);
          p.climb = true;
          p.status = "Going up to bed";
        } else if (p.pose !== "sleep") {
          destination(s, i, bed, true);
          p.last = "";
        }
        continue;
      }
      if (p.next) {
        ready = false;
        if (p.wait > 0) continue;
        const key = p.next;
        p.next = null;
        destination(s, i, key, night);
        if (key === p.last) p.last = "";
      }
    }
    if (!ready || !present.length) return;
    // Everyone is together and idle, so the first of them picks what is next.
    const lead = present[0],
      p = s.people[lead];
    if (p.wait > 0) return;
    const info = folk[lead],
      night = asleep(info, s.time % 1440),
      key = night ? lodging(p, info) : choose(p, info);
    present.forEach((i, n) => {
      const q = s.people[i];
      q.next = key;
      q.lodge = p.lodge;
      q.fed = p.fed;
      q.wait = n * 1.1;
    });
  }
  return function tick(dt) {
    const f = ferryAt(s.time);
    if (f.leg !== leg) {
      const n = s.people.filter((p, i) => folk[i] && p.room === "ferry").length,
        who = n === 1 ? "1 visitor" : n + " visitors";
      if (f.leg === "here" && leg === "in")
        announce(n ? "The ferry docked with " + who : "The ferry docked");
      if (f.leg === "out" && leg === "here")
        announce(
          n ? "The ferry left with " + who + " heading home" : "The ferry left",
        );
      leg = f.leg;
    }
    for (const party of parties) step(party, f, dt);
  };
}
