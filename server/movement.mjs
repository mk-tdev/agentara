import {
  distance,
  spots,
  visitorId,
  navigation,
  segment,
  ice,
  onRink,
  firm,
  bridle,
  rideway,
  reach,
} from "../src/map.js";
import { everyone, absent } from "../src/crowd.js";
import { deepAt } from "../src/water.js";
import { roadAt, slope, height } from "../src/terrain.js";
import {
  rooms,
  pathIn,
  line,
  walkable,
  sameSpace,
  outsideAngle,
  doorNear,
} from "../src/rooms.js";

export const spacing = 0.72;
const limit = ([x, z]) =>
  Number.isFinite(x + z) &&
  x > reach.west &&
  x < reach.east &&
  z > reach.north &&
  z < reach.south;
function others(s, p, key) {
  return everyone(s).filter(
    (q) => q !== p && (q.room || null) === key && !absent(s, q),
  );
}
export function vacant(s, p, key, point) {
  if (!walkable(key, point)) return false;
  for (const q of everyone(s)) {
    if (q === p || (q.room || null) !== key) continue;
    if (
      (q.pos[0] - point[0]) ** 2 + (q.pos[1] - point[1]) ** 2 < spacing ** 2 &&
      !absent(s, q)
    )
      return false;
  }
  return true;
}
export function opening(s, p, key, pos, radius = 2) {
  if (vacant(s, p, key, pos)) return pos.slice(0, 2);
  for (let r = 0.4; r <= radius; r += 0.28)
    for (let i = 0; i < 20; i++) {
      const a = (i * Math.PI) / 10,
        c = [pos[0] + Math.sin(a) * r, pos[1] + Math.cos(a) * r];
      if (vacant(s, p, key, c) && line(key, pos, c)) return c;
    }
}
// The destination is the visitor's existing server-created place route.
// A request cannot supply coordinates, move a companion or skip to a person.
export function finishVisit(s, p, route) {
  const trip = p.trip;
  if (!trip?.visit || trip.route !== route || !Number.isSafeInteger(route))
    return "That walk has ended or changed.";
  const { room, pos, visit } = trip;
  const from = p.room ? spots[p.room] : p.pos;
  if (p.room !== room && !pathIn(null, from, spots[visit]).length)
    return "There is no walking route from here.";
  if (
    p.room === room &&
    !pathIn(room, p.pos, pos).length &&
    distance(p.pos, pos) > 0.1
  )
    return "There is no walking route from here.";
  const point = opening(s, p, room, pos, 2.5);
  if (!point) return "There’s no room to arrive yet. Try again in a moment.";
  resetMotion(p);
  p.room = room;
  p.pos = point;
  if (room) p.angle = Math.PI;
}
export function prepare(s) {
  // Resolve a returning visitor first so an occupied doorstep doesn't displace its resident.
  for (const p of [
    s.people[visitorId],
    ...s.people.filter((_, i) => i !== visitorId),
  ]) {
    p.room ??= null;
    if (p.room && !rooms[p.room]) continue;
    if (!vacant(s, p, p.room, p.pos)) {
      const point = opening(s, p, p.room, p.pos, 3);
      if (point) p.pos = point;
      else {
        p.room = null;
        p.pos = opening(s, p, null, spots.plaza, 6);
      }
      resetMotion(p);
    }
    if (!p.trip && p.path.length) resetMotion(p);
  }
}
export function resetMotion(p, keepStation = false) {
  p.trip = null;
  p.at = null;
  p.path = [];
  p.blocked = 0;
  p.snag = null;
  p.pose = null;
  if (!keepStation) p.station = null;
  p.moving = false;
}
function leg(p) {
  const { room, pos } = p.trip;
  const to = p.room === room ? pos : p.room ? rooms[p.room].entry : spots[room];
  p.path = p.mounted && !p.room ? rideway(p.pos, to) : [];
  // Where the horse will not go, the rider gets down and walks.
  if (!p.path.length) {
    if (!p.room && distance(p.pos, to) > 0.1) p.mounted = false;
    p.path = pathIn(p.room, p.pos, to);
  }
  p.blocked = 0;
}
export function journey(p, room, pos) {
  if (!pos || !limit(pos)) return;
  resetMotion(p);
  p.trip = { room: room || null, pos: pos.slice(0, 2) };
  leg(p);
  // Water all round, or a mountain in the way: stay put, and stop looking.
  if (!p.path.length && !p.room && !firm(p.pos)) p.trip = null;
}
export function transfer(s, p, key) {
  const from = p.room;
  const outside = key === null;
  const door = outside ? from : key;
  if (!door || !Object.hasOwn(rooms, door) || doorNear(p, 1.98) !== door)
    return false;
  const dst = outside ? spots[door] : rooms[door].entry;
  const point =
    opening(s, p, key, dst, 1.7) || (p.blocked > 45 && dst.slice(0, 2));
  if (!point) return false;
  p.pos = point;
  p.room = key;
  p.angle = outside ? outsideAngle(door) : Math.PI;
  p.pose = null;
  p.at = null;
  p.path = [];
  p.blocked = 0;
  return true;
}
// A horse refuses what it cannot manage, but is never trapped where it stands.
export const rideable = (s, me, next) =>
  !s.riding || !!me.room || bridle(next) || !bridle(me.pos);
// The browser walks the visitor with this same code and reports where they
// are. Over a slow line a report covers a lot of ground, so it comes with the
// footsteps in between, and those are followed as far as they hold up.
export function retrace(s, p, via, pos) {
  const point = (q) =>
      Array.isArray(q) && q.length === 2 && q.every(Number.isFinite),
    route = [
      ...(Array.isArray(via) ? via.slice(0, 200) : []).filter(point),
      pos,
    ];
  let at = p.pos,
    from = 0;
  while (from < route.length) {
    let k = route.length - 1;
    while (
      k >= from &&
      !(
        distance(at, route[k]) < 3.5 &&
        walkable(p.room, route[k]) &&
        rideable(s, { room: p.room, pos: at }, route[k])
      )
    )
      k--;
    if (k < from) break;
    at = route[k];
    from = k + 1;
  }
  if (at === p.pos) return false;
  p.pos = [at[0], at[1]];
  return true;
}
function allowedStep(s, p, next) {
  // Sweep small substeps on both keyboard and automatic routes, even at 4x.
  const key = p.room;
  // Two residents wedged in a doorway eventually squeeze past each other.
  if (p.blocked > 45 && p !== s.people[visitorId]) return walkable(key, next);
  if (!vacant(s, p, key, next)) return false;
  if (p === s.people[visitorId] && !rideable(s, p, next)) return false;
  const [x, z] = p.pos,
    dx = next[0] - x,
    dz = next[1] - z;
  for (const q of everyone(s)) {
    if (q === p || !sameSpace(p, q)) continue;
    const a = q.pos[0] - x,
      b = q.pos[1] - z;
    const t = (a * dx + b * dz) / (dx * dx + dz * dz);
    if (
      t > 0 &&
      t < 1 &&
      (a - t * dx) ** 2 + (b - t * dz) ** 2 < spacing ** 2 &&
      !absent(s, q)
    )
      return false;
  }
  return true;
}
// On your own two feet outdoors: a walk that looks like one, and a run.
export const onFoot = { walk: 2.4, run: 6.4 };
// A trail or a bank can be scrambled up. The face of a cliff cannot, though
// you can always get back down off one.
const cliff = 1.9;
const sheer = (p, next) =>
  !p.room &&
  slope(...next) > cliff &&
  slope(...p.pos) <= cliff &&
  roadAt(...next).d > 0.5 &&
  height(...next) > height(...p.pos);
export function steer(s, p, keys, dt, run = false) {
  const [dx, dz] = keys;
  if (!dx && !dz) return;
  p.angle = Math.atan2(dx, dz);
  // Slower in the shallows than on the beach, slower still once afloat.
  const pace =
    p.room === "swim"
      ? deepAt(p.pos) > 1
        ? 0.95
        : 1.25
      : p.room
        ? 2.4
        : p === s.people[visitorId] && s.biking
          ? 5.2 * terrainPace(p.pos)
          : s.riding && p === s.people[visitorId]
            ? 4
            : ice.on && onRink(...p.pos)
              ? 4.6
              : run
                ? onFoot.run / 2
                : onFoot.walk;
  // Off the paths, a steep bank is a scramble rather than a wall.
  const climb = p.room
    ? 1
    : Math.max(0.3, Math.min(1, 1.45 - 0.6 * slope(...p.pos)));
  const travel = climb * pace * (run ? (p.room === "swim" ? 1.6 : 2) : 1) * dt,
    n = Math.ceil(travel / 0.06);
  for (let j = 0; j < n; j++) {
    const [x, z] = p.pos;
    const next = [x + (dx * travel) / n, z + (dz * travel) / n];
    const ok = (to) => allowedStep(s, p, to) && !sheer(p, to);
    if (ok(next)) p.pos = next;
    else if (dx && dz) {
      if (ok([x, next[1]])) p.pos = [x, next[1]];
      else if (ok([next[0], z])) p.pos = [next[0], z];
    }
  }
}
// Wheels like a made road. Grass is harder work.
function terrainPace([x, z]) {
  return roadAt(x, z).d < 0.4 ? 1 : 0.62;
}
function avoid(s, p) {
  const crowd = others(s, p, p.room).filter(
    (q) => distance(q.pos, p.pos) < 5.5,
  );
  const goal = p.path.at(-1);
  if (!goal) return;
  // Search only the surroundings. A blocked goal must not flood the valley.
  const home = p.pos,
    valid = (v, pad = 0) =>
      distance(v, home) < 8 &&
      walkable(p.room, v, pad) &&
      crowd.every(
        (q) =>
          distance(q.pos, v) >=
          Math.min(distance(p.pos, q.pos), spacing + 0.02) - 0.000001,
      );
  // Limit temporary detours to a neighborhood of the blockage.
  const search = navigation(valid, 0.25, [
    reach.west,
    reach.east,
    reach.north,
    reach.south,
  ]);
  for (let i = 0; i < p.path.length; i++) {
    const q = p.path[i],
      d = distance(p.pos, q);
    if (d < 1.25 && i < p.path.length - 1) continue;
    const b = d > 5 ? p.pos.map((x, k) => x + ((q[k] - x) * 5) / d) : q;
    const to = opening(s, p, p.room, b, 1.3);
    if (!to) continue;
    const path = search(p.pos, to);
    if (
      path.length &&
      distance(path.at(-1), to) < 0.3 &&
      distance(p.pos, path.at(-1)) > 0.1
    ) {
      p.path = [...path, ...p.path.slice(d > 5 ? i : i + 1)];
      return;
    }
  }
}
// Two people on a ledge can keep backing off to a wider spot and returning at
// the same moment. After a few tries on one stretch of path, squeeze past.
function dodge(s, p) {
  if (!p.snag || distance(p.snag.pos, p.pos) > 18)
    p.snag = { pos: p.pos, n: 0 };
  if (++p.snag.n < 6) return avoid(s, p);
  leg(p);
  p.snag = null;
  // Over 45 they may squeeze by; over 65 they would look for another route.
  p.blocked = 60;
}
// A narrow aisle can have no route around a standing neighbor. Let an
// available resident find a nearby recess and walk there, without buying
// anything a second time or displacing seated people and visitors.
export function giveWay(s, p, available) {
  const room = rooms[p.room],
    next = p.path[0];
  if (!room || !next || p.blocked % 10 !== 3) return;
  for (let i = 0; i < visitorId; i++) {
    const q = s.people[i];
    if (
      q === p ||
      q.room !== p.room ||
      q.trip ||
      q.pose ||
      q.wait <= 0 ||
      distance(p.pos, q.pos) > 1.05 ||
      distance(q.pos, next) >= distance(p.pos, next) ||
      !available(i)
    )
      continue;
    const crowd = others(s, q, p.room);
    const valid = (pos, pad = 0) =>
      room.valid(pos, pad) &&
      crowd.every((other) => distance(other.pos, pos) >= spacing);
    const path = navigation(valid, 0.25, [
      -room.w / 2,
      room.w / 2,
      -room.d / 2,
      room.d / 2,
    ]);
    const freeOfAisle = (point) =>
      segment((x) => distance(x, point) > spacing + 0.16, p.pos, next) &&
      distance(point, room.entry) > 1.1;
    for (let r = 1; r <= 4.1; r += 0.5)
      for (let n = 0; n < 16; n++) {
        const angle = (n * Math.PI) / 8;
        const pos = [
          q.pos[0] + r * Math.cos(angle),
          q.pos[1] + r * Math.sin(angle),
        ];
        if (!valid(pos, 0.07) || !freeOfAisle(pos)) continue;
        const steps = path(q.pos, pos);
        if (
          !steps.length ||
          distance(steps.at(-1), pos) > 0.2 ||
          steps.length > 6
        )
          continue;
        resetMotion(q);
        q.trip = { room: p.room, pos, yielding: true };
        q.path = steps;
        return;
      }
  }
}
// At an outdoor rendezvous the destination is an area. If the last
// unoccupied point is already in it, stop there instead of pushing through
// someone for a particular coordinate. Attendance is checked independently.
export function approachMeeting(s, p, spot) {
  if (!spot || !p.trip || p.trip.room || p.blocked < 3) return false;
  if (p.room) {
    const entry = rooms[p.room]?.entry;
    if (entry && doorNear(p, 1.98) === p.room && line(p.room, p.pos, entry)) {
      // Let advance() use the normal door and find a vacant place outside.
      p.path = [];
    } else if (entry && p.blocked % 6 === 3) avoid(s, p);
    return false;
  }
  if (distance(p.pos, spot) < 4 && line(null, p.pos, spot)) {
    resetMotion(p);
    return true;
  }
  if (p.blocked % 6 === 3) avoid(s, p);
  return false;
}

export function advance(s, p, amount) {
  if (!p.trip) return false;
  const start = p.pos;
  while (p.path.length && amount > 0.00001) {
    const q = p.path[0],
      d = distance(p.pos, q);
    if (d < 0.0001) {
      p.path.shift();
      continue;
    }
    const step = Math.min(amount, d, 0.065);
    const next = p.pos.map((x, j) => x + ((q[j] - x) * step) / d);
    p.angle = Math.atan2(q[0] - p.pos[0], q[1] - p.pos[1]);
    if (!allowedStep(s, p, next)) {
      if (p.path.length === 1 && d < 0.93 && line(p.room, p.pos, q)) {
        p.path = [];
        break;
      }
      p.blocked++;
      if (p.blocked % 10 === 4) {
        if (others(s, p, p.room).some((q) => distance(q.pos, p.pos) < 1.12))
          dodge(s, p);
        else leg(p);
      }
      if (p.blocked > 65) {
        // Give way and choose a fresh route after a persistent obstruction.
        leg(p);
        avoid(s, p);
      }
      return false;
    }
    p.pos = next;
    amount -= step;
    if (step === d) p.path.shift();
  }
  if (distance(start, p.pos) > 0.02)
    p.blocked = p.blocked > 45 ? p.blocked - 1 : 0;
  if (p.path.length) return false;
  if (p.room !== p.trip.room) {
    const key = p.room ? null : p.trip.room;
    if (transfer(s, p, key)) leg(p);
    else if (++p.blocked % 12 === 0) leg(p);
    return false;
  }
  p.trip = null;
  return true;
}
