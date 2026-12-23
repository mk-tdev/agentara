import { distance, spots, visitorId, navigation } from "../src/map.js";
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
  Number.isFinite(x + z) && Math.abs(x) < 160 && Math.abs(z) < 160;
function others(s, p, key) {
  return s.people.filter(
    (q, i) =>
      q !== p && (s.inside || i !== visitorId) && (q.room || null) === key,
  );
}
export function vacant(s, p, key, point) {
  if (!walkable(key, point)) return false;
  for (let j = 0; j < s.people.length; j++) {
    const q = s.people[j];
    if (q === p || (!s.inside && j === visitorId) || (q.room || null) !== key)
      continue;
    if ((q.pos[0] - point[0]) ** 2 + (q.pos[1] - point[1]) ** 2 < spacing ** 2)
      return false;
  }
  return true;
}
function opening(s, p, key, pos, radius = 2) {
  if (vacant(s, p, key, pos)) return pos.slice(0, 2);
  for (let r = 0.4; r <= radius; r += 0.28)
    for (let i = 0; i < 20; i++) {
      const a = (i * Math.PI) / 10,
        c = [pos[0] + Math.sin(a) * r, pos[1] + Math.cos(a) * r];
      if (vacant(s, p, key, c) && line(key, pos, c)) return c;
    }
}
export function prepare(s) {
  // Resolve a returning visitor first so an occupied doorstep doesn't displace its resident.
  for (const p of [s.people[visitorId], ...s.people.slice(0, visitorId)]) {
    p.room ??= null;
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
export function resetMotion(p) {
  p.trip = null;
  p.path = [];
  p.blocked = 0;
  p.pose = null;
  p.station = null;
  p.moving = false;
}
function leg(p) {
  const { room, pos } = p.trip;
  const to = p.room === room ? pos : p.room ? rooms[p.room].entry : spots[room];
  p.path = pathIn(p.room, p.pos, to);
  p.blocked = 0;
}
export function journey(p, room, pos) {
  if (!pos || !limit(pos)) return;
  resetMotion(p);
  p.trip = { room: room || null, pos: pos.slice(0, 2) };
  leg(p);
}
export function transfer(s, p, key) {
  const from = p.room;
  const outside = key === null;
  const door = outside ? from : key;
  if (!door || !Object.hasOwn(rooms, door) || doorNear(p, 1.98) !== door)
    return false;
  const dst = outside ? spots[door] : rooms[door].entry;
  const point = opening(s, p, key, dst, 1.7);
  if (!point) return false;
  p.pos = point;
  p.room = key;
  p.angle = outside ? outsideAngle(door) : Math.PI;
  p.pose = null;
  p.path = [];
  p.blocked = 0;
  return true;
}
function allowedStep(s, p, next) {
  // Sweep small substeps on both keyboard and automatic routes, even at 4x.
  const key = p.room;
  if (!vacant(s, p, key, next)) return false;
  const [x, z] = p.pos,
    dx = next[0] - x,
    dz = next[1] - z;
  for (let j = 0; j < s.people.length; j++) {
    const q = s.people[j];
    if (q === p || (!s.inside && j === visitorId) || !sameSpace(p, q)) continue;
    const a = q.pos[0] - x,
      b = q.pos[1] - z;
    const t = (a * dx + b * dz) / (dx * dx + dz * dz);
    if (t > 0 && t < 1 && (a - t * dx) ** 2 + (b - t * dz) ** 2 < spacing ** 2)
      return false;
  }
  return true;
}
export function steer(s, p, keys, dt) {
  const [dx, dz] = keys;
  if (!dx && !dz) return;
  p.angle = Math.atan2(dx, dz);
  const travel = (p.room ? 2.55 : 3.65) * dt,
    n = Math.ceil(travel / 0.06);
  for (let j = 0; j < n; j++) {
    const [x, z] = p.pos;
    const next = [x + (dx * travel) / n, z + (dz * travel) / n];
    if (allowedStep(s, p, next)) p.pos = next;
    else if (dx && dz) {
      if (allowedStep(s, p, [x, next[1]])) p.pos = [x, next[1]];
      else if (allowedStep(s, p, [next[0], z])) p.pos = [next[0], z];
    }
  }
}
function avoid(s, p) {
  const crowd = others(s, p, p.room).filter(
    (q) => distance(q.pos, p.pos) < 5.5,
  );
  const goal = p.path.at(-1);
  if (!goal) return;
  const valid = (v, pad = 0) =>
    walkable(p.room, v, pad) &&
    crowd.every(
      (q) =>
        distance(q.pos, v) >=
        Math.min(distance(p.pos, q.pos), spacing + 0.02) - 0.000001,
    );
  // Limit temporary detours to a neighborhood of the blockage.
  const search = navigation(valid, 0.25);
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
          avoid(s, p);
        else {
          p.path = navigation((v) => walkable(p.room, v), 0.25)(
            p.pos,
            p.path.at(-1),
          );
        }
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
  if (distance(start, p.pos) > 0.02) p.blocked = 0;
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
