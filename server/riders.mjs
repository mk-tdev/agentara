// Residents on horseback. Anyone old enough can hire a horse for the day, ride
// out somewhere worth seeing and bring it back. The horse waits by the door
// while they are indoors, and goes home by itself when the day is up.
import { draw } from "./entropy.mjs";
import {
  profiles,
  visitorId,
  spots,
  distance,
  bridle,
  rideway,
} from "../src/map.js";
import { location, rooms } from "../src/rooms.js";
import { products } from "../src/town.js";
import { wetOut } from "../src/almanac.js";

export const outings = [
  "clearing",
  "lookout",
  "falls",
  "spring",
  "eagle",
  "overlook",
  "farm",
];
// Two horses are always kept back for visitors.
const kept = 2,
  trot = 3.4;
export const fit = (i) => profiles[i]?.age >= 14 && profiles[i].age <= 70;
// A horse as others see it, for residents who have one out.
export const mountOf = (p) =>
  p.hire
    ? {
        horse: { x: p.hire.x, z: p.hire.z, a: p.hire.a },
        riding: p.mounted || undefined,
      }
    : undefined;

export function riders(s, { log, engaged }) {
  // Open ground beside somebody, to stand a horse on.
  function beside([x, z], a) {
    for (const r of [1.3, 1.9, 2.6])
      for (let k = 0; k < 8; k++) {
        const t = a + Math.PI / 2 + (k * Math.PI) / 4,
          c = [x + Math.sin(t) * r, z + Math.cos(t) * r];
        if (bridle(c)) return c;
      }
    return [x, z];
  }
  function stand(p, from) {
    const [x, z] = beside(from, p.angle);
    Object.assign(p.hire, { x, z, a: p.angle });
  }
  function down(p) {
    p.mounted = false;
    if (p.trip) p.trip.saddled = false;
    stand(p, p.room ? [p.hire.x, p.hire.z] : p.pos);
  }
  function giveBack(i, text) {
    const p = s.people[i];
    p.hire = null;
    p.mounted = false;
    if (text) log(s, i, text);
  }
  const may = (i) =>
    fit(i) && !s.people[i].hire && s.vendors?.stables?.remaining > kept;
  return {
    may,
    // The money has changed hands.
    hire(i) {
      const p = s.people[i];
      if (p.hire) return;
      p.hire = { until: s.time + 1440 };
      stand(p, p.room ? spots.stables : p.pos);
      p.wait = Math.min(p.wait, 8);
    },
    // Back at the stables with a horse: nothing more to pay.
    returned(i) {
      if (!s.people[i].hire) return false;
      giveBack(i, "Brought the horse back to the stables");
      return true;
    },
    // A dry day, some money to spare, and nowhere else to be.
    tempted(i, minute) {
      return (
        may(i) &&
        minute > 480 &&
        minute < 960 &&
        !wetOut(s.time, s.sky) &&
        s.wallets?.[i] >= products.stables.price * 2 &&
        s.people[i].purchases?.stables !== Math.floor(s.time / 1440) &&
        s.people[i].last !== "stables" &&
        location(s.people[i])[1] > -156 &&
        draw(s) < 0.03
      );
    },
    // With a horse out: somewhere worth the ride, and then home with it.
    next(i, can) {
      const p = s.people[i],
        h = p.hire;
      if (!h) return;
      if (distance(location(p), [h.x, h.z]) > 9) {
        giveBack(i);
        return;
      }
      if (!h.out) {
        h.out = true;
        const open = outings.filter((k) => k !== p.last && can(k));
        if (open.length) return open[Math.floor(draw(s) * open.length)];
      }
      return "stables";
    },
    // Up into the saddle, if there is a way there that a horse can take.
    saddle(i) {
      const p = s.people[i],
        h = p.hire,
        trip = p.trip;
      if (!h || p.mounted || p.room || !trip) return;
      if (trip.saddled || trip.round || trip.yielding || trip.errand) return;
      trip.saddled = true;
      const from = [h.x, h.z],
        goal = trip.room ? spots[trip.room] : trip.pos;
      if (distance(p.pos, from) > 3.5 || distance(p.pos, goal) < 15) return;
      const way = rideway(from, goal);
      if (!way.length) return;
      p.pos = from;
      p.path = way;
      p.mounted = true;
      p.status = p.status?.replace(/^(Walking|Going|Heading)\b/, "Riding");
    },
    pace: (p, walking) => (p.mounted ? Math.max(trot, walking) : walking),
    tick() {
      for (let i = 0; i < visitorId; i++) {
        const p = s.people[i],
          h = p.hire;
        if (!h) {
          if (p.mounted) p.mounted = false;
          continue;
        }
        if (h.x == null) stand(p, p.pos);
        if (p.mounted) {
          if (p.room || !p.trip || engaged(i)) down(p);
          else Object.assign(h, { x: p.pos[0], z: p.pos[1], a: p.angle });
        }
        if (s.time > h.until || (rooms[p.room] && p.pose === "sleep"))
          giveBack(i, "The stables came for the horse");
      }
    },
  };
}
