// Rules shared by the server and the browser for the balloon, the cable car,
// the bicycle, the tent, the easel, borrowed books and lying under the stars.
import {
  field,
  cable,
  bikeRack,
  curve,
  blocks,
  cabins,
  pool,
  sunkenBell,
} from "./town.js";
import { height, roadAt, blockAt, slope } from "./terrain.js";
import { trees } from "./nature.js";
import { free, distance, pierAt } from "./map.js";
import { weatherAt } from "./almanac.js";
const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// ---------------------------------------------------------------- balloon
// The morning breeze always carries it the same way round the valley.
export const drift = curve(
  [
    [field.x, field.z],
    [114, 58],
    [82, 104],
    [22, 132],
    [-48, 124],
    [-108, 104],
    [-146, 54],
    [-138, -8],
    [-112, -68],
    [-72, -122],
    [-22, -132],
    [30, -118],
    [72, -92],
    [104, -52],
    [120, -16],
    [field.x, field.z],
  ],
  2,
);
export const driftLength = (drift.length - 1) * 2;
export function driftAt(d) {
  const k = clamp(d / 2, 0, drift.length - 1.001),
    i = Math.floor(k),
    f = k - i,
    [a, b] = [drift[i], drift[i + 1]];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}
// Tops of hills and trees under the basket, so it always clears them.
export function roofOf([x, z]) {
  let top = 0;
  for (const [u, v] of [
    [0, 0],
    [9, 0],
    [-9, 0],
    [0, 9],
    [0, -9],
  ])
    top = Math.max(top, height(x + u, z + v));
  return top;
}
const tallest = 15;
export const cruise = (pos, heat) => roofOf(pos) + tallest + 6 + heat * 80;
// Meters between one visitor's balloon and the next.
export const clearance = 45;
export const grounded = { d: 0, y: 0, heat: 0, state: "rest" };
// Open ground with room for the envelope to settle.
export function landable([x, z]) {
  if (height(x, z) < 0.9 || !free([x, z], 0.4) || slope(x, z) > 0.16)
    return false;
  return (
    trees.every((t) => Math.hypot(t[1] - x, t[2] - z) > 7.5) &&
    [...blocks, ...cabins].every(
      (b) => Math.hypot(b.x - x, b.z - z) > Math.max(b.w, b.d) / 2 + 9,
    )
  );
}
// The nearest open ground to come down on, looking outward from here.
export function clearing([x, z]) {
  for (let r = 0; r < 420; r += r < 40 ? 4 : 7) {
    const n = Math.max(1, Math.round((r * TAU) / 7));
    for (let i = 0; i < n; i++) {
      const a = (i * TAU) / n,
        c = [x + Math.sin(a) * r, z + Math.cos(a) * r];
      if (landable(c)) return c;
    }
  }
  return null;
}
// It rides the breeze along its way, unless it has been steered off it.
export const balloonAt = (s) => {
  const b = s.balloon || grounded,
    at = b.at || driftAt(b.d);
  return { ...b, x: at[0], z: at[1] };
};
// One moment of flight, the same for the town and for the page drawing it.
export function drifting(b, dt) {
  const here = b.at || driftAt(b.d),
    floor = height(...here);
  // Ease over to a point, and say how far there is still to go.
  const toward = (to, speed) => {
    const d = Math.hypot(to[0] - here[0], to[1] - here[1]),
      k = d < 0.01 ? 1 : Math.min(1, (speed * dt) / d);
    b.at = here.map((v, i) => v + (to[i] - v) * k);
    return d * (1 - k);
  };
  const lift = (want) => {
    b.y += clamp((want - b.y) * 0.22, -1.6, 2.9) * dt;
  };
  b.heat += (0.16 - b.heat) * (1 - Math.exp(-dt / 22));
  if (b.state === "fly") {
    const pace = 3.1 * clamp((b.y - floor) / 24, 0.12, 1);
    b.d += dt * pace;
    // Blown back to the usual way round after a landing somewhere else.
    if (b.at && toward(driftAt(b.d), pace * 2.2) < 0.3) b.at = null;
    lift(cruise(here, b.heat));
    if (b.d >= driftLength - 5) {
      b.d = driftLength - 5;
      b.state = "land";
      b.to = driftAt(b.d);
    }
    return;
  }
  const left = b.to
    ? toward(
        b.to,
        Math.min(
          7,
          1 + Math.hypot(b.to[0] - here[0], b.to[1] - here[1]) * 0.25,
        ),
      )
    : 0;
  if (left > 3)
    return lift(roofOf(here) + tallest + 3 + Math.min(20, left * 0.1));
  b.y -= Math.min(2.4, 0.5 + (b.y - floor) * 0.12) * dt;
  if (b.y <= floor + 0.02)
    Object.assign(b, { y: floor, state: "rest", heat: 0, to: null });
}
export const byBalloon = (s, me) => {
  const b = balloonAt(s);
  return !me.room && b.state === "rest" && distance(me.pos, [b.x, b.z]) < 5;
};
// Nobody flies in rain, in strong wind, or in the dark.
export const flyable = (t, over) => {
  const w = weatherAt(t, over),
    m = ((t % 1440) + 1440) % 1440;
  return m > 300 && m < 1200 && w.rain < 0.12 && w.storm < 0.1;
};
// --------------------------------------------------------------- cable car
const [ax, az] = cable.from,
  [bx, bz] = cable.to,
  run = Math.hypot(bx - ax, bz - az),
  side = [(bz - az) / run, -(bx - ax) / run];
export const cableYaw = Math.atan2(bx - ax, bz - az);
// Inside a cabin, measured from the middle of its floor with +z up the line:
// where you sit, where your bag goes, and which way you face.
export const cabinPlan = {
  wide: 1.75,
  long: 2.15,
  seat: [0, 0.13, -0.74],
  bag: [0.52, 0.525, -0.74],
  face: 0,
};
const rope = 4.4;
export const mast = [ax + (bx - ax) * cable.over, az + (bz - az) * cable.over];
const ends = {
  a: height(ax, az) + rope,
  m: height(...mast) + 14,
  b: height(bx, bz) + rope,
};
// Height of the rope a fraction `u` of the way up, sagging between supports.
export function ropeAt(u) {
  const first = u < cable.over,
    k = first ? u / cable.over : (u - cable.over) / (1 - cable.over),
    [p, q, sag] = first ? [ends.a, ends.m, 6] : [ends.m, ends.b, 0.5];
  return p + (q - p) * k - sag * 4 * k * (1 - k);
}
export const half = 96,
  cabinCount = 10,
  dwell = 8;
const slow = 2;
const ramp = (w) => {
  const k = 0.1;
  if (w < k) return (w * w) / (2 * k * (1 - k));
  if (w > 1 - k) return 1 - (1 - w) ** 2 / (2 * k * (1 - k));
  return (w - k / 2) / (1 - k);
};
// Where a cabin is after `p` seconds of its round. It creeps through the
// stations and runs free between them.
export function cabinAt(lift, i) {
  const p =
      (((lift + (i * 2 * half) / cabinCount) % (2 * half)) + 2 * half) %
      (2 * half),
    up = p < half,
    q = up ? p : p - half,
    w = clamp((q - dwell) / (half - 2 * dwell), 0, 1),
    d =
      (slow * Math.min(q, dwell)) / dwell +
      (run - 2 * slow) * ramp(w) +
      (slow * Math.max(0, q - half + dwell)) / dwell,
    u = (up ? d : run - d) / run,
    near = Math.min(d, run - d),
    off =
      (up ? 1 : -1) * 1.9 * Math.sin((clamp(near / slow, 0, 1) * Math.PI) / 2);
  return {
    x: ax + (bx - ax) * u + side[0] * off,
    z: az + (bz - az) * u + side[1] * off,
    y: ropeAt(u) - 3.55,
    q,
    up,
    u,
    boarding: q > 0.5 && q < dwell,
    arrived: q > half - 1.5,
  };
}
export const stationNear = (me) =>
  me.room
    ? null
    : distance(me.pos, cable.from) < 6
      ? "from"
      : distance(me.pos, cable.to) < 6
        ? "to"
        : null;
// The cabin standing open at this station, or how long until the next.
export function cabinHere(s, me) {
  const at = stationNear(me);
  if (!at) return null;
  let wait = 1e9;
  for (let i = 0; i < cabinCount; i++) {
    const c = cabinAt(s.lift || 0, i);
    if (c.up !== (at === "from")) {
      wait = Math.min(wait, half - c.q + 0.5);
      continue;
    }
    if (c.boarding) return { cabin: i, wait: 0 };
  }
  return { cabin: null, wait };
}
// ----------------------------------------------------------------- bicycle
export const rack = { x: bikeRack[0], z: bikeRack[1], a: bikeRack[2] };
export const bikeNear = (s, me) =>
  !me.room &&
  !me.at &&
  !s.riding &&
  !s.biking &&
  distance(me.pos, [s.bike?.x ?? rack.x, s.bike?.z ?? rack.z]) < 1.9;
// ---------------------------------------------------------------- the tent
export function tentSpot(s, me) {
  if (s.tent || me.room || me.at || s.riding || s.biking) return null;
  for (const [turn, r] of [
    [0, 2.7],
    [0.5, 2.7],
    [-0.5, 2.7],
    [1, 2.9],
    [-1, 2.9],
  ]) {
    const a = me.angle + turn,
      x = me.pos[0] + Math.sin(a) * r,
      z = me.pos[1] + Math.cos(a) * r;
    if (
      height(x, z) > 0.75 &&
      slope(x, z) < 0.24 &&
      roadAt(x, z).d > 1.3 &&
      blockAt(x, z) > 7 &&
      [0, 1, 2, 3, 4, 5, 6, 7].every((i) =>
        free([x + Math.sin(i * 0.785) * 1.4, z + Math.cos(i * 0.785) * 1.4]),
      )
    )
      return [x, z, a + Math.PI];
  }
  return null;
}
export const tentNear = (s, me) =>
  !!s.tent &&
  !me.room &&
  !me.at &&
  distance(me.pos, [s.tent.x, s.tent.z]) < 3.1;
export const camping = (me) => me.target === "tent" && !!me.at && !me.room;
// ------------------------------------------------------------ hot spring etc.
export const soaking = (me) =>
  !me.room && !!me.at && distance(me.at, [pool.x, pool.z]) < pool.r;
export const starlit = (t, over) => {
  const m = ((t % 1440) + 1440) % 1440;
  return (m > 1230 || m < 270) && weatherAt(t, over).cloud < 0.62;
};
export const gazing = (me) => me.target === "stars" && !!me.at && !me.room;
export const canGaze = (s, me) =>
  !me.room &&
  !me.at &&
  !s.riding &&
  !s.biking &&
  starlit(s.time, s.sky) &&
  !pierAt(...me.pos) &&
  slope(...me.pos) < 0.45 &&
  roadAt(...me.pos).d > 0.2;
// Long enough to watch the picture come, short enough to finish.
export const painting = 42;
export const canPaint = (s, me) =>
  !me.room &&
  !me.at &&
  !s.easel &&
  !s.riding &&
  !s.biking &&
  !s.fishing &&
  weatherAt(s.time, s.sky).rain < 0.1 &&
  free(
    [
      me.pos[0] + Math.sin(me.angle) * 0.9,
      me.pos[1] + Math.cos(me.angle) * 0.9,
    ],
    -0.1,
  );
export const bellNear = (me) =>
  me.room === "swim" && distance(me.pos, sunkenBell) < 3.4;
