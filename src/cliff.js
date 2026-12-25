// The two ways between the foot of Silver Falls and the meadow above it: the
// via ferrata, up the rock beside the water, and the canyon, down through it.
import { curve } from "./town.js";
import { drawnAt } from "./terrain.js";
import { distance } from "./map.js";
import { pools, drops, middle } from "./gorge.js";
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
  mix = (a, b, k) => a + (b - a) * k,
  ease = (k) => k * k * (3 - 2 * k),
  turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
export const foot = [56.4, -224.2],
  top = [82, -303.6],
  meeting = [57.6, -221.4];
// ------------------------------------------------------------- the ferrata
// Up the left side, over the wire bridge, and on up the right.
export const wires = { from: [64.6, -242], to: [76.6, -242.6] };
const west = curve(
    [foot, [57.6, -230], [59.6, -236], [62.4, -240.6], wires.from],
    0.25,
  ),
  east = curve(
    [
      wires.to,
      [78.4, -248],
      [79.4, -254],
      [80.4, -260],
      [80.8, -266],
      [81.4, -272],
      [82, -278],
      [81.2, -284],
      [81.8, -290],
      [80.6, -295],
      [80.8, -299],
      top,
    ],
    0.25,
  );
export const step = 0.1;
// Meters between rungs, a whole number of steps so hands and feet find them.
export const spaced = 0.3;
// One entry every ten centimeters of climbing.
export const line = [];
{
  const raw = west.map(([x, z]) => ({ x, z, y: drawnAt(x, z) })),
    a = raw.at(-1),
    b = { x: wires.to[0], z: wires.to[1], y: drawnAt(...wires.to) };
  for (let i = 1; i < 40; i++) {
    const k = i / 40;
    raw.push({
      x: mix(a.x, b.x, k),
      z: mix(a.z, b.z, k),
      y: mix(a.y, b.y, k) - 0.9 * 4 * k * (1 - k) + 0.05,
      bridge: true,
    });
  }
  for (const [x, z] of east) raw.push({ x, z, y: drawnAt(x, z) });
  let carry = 0;
  for (let i = 1; i < raw.length; i++) {
    const p = raw[i - 1],
      q = raw[i],
      l = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z);
    for (; carry < l; carry += step) {
      const k = carry / l;
      line.push({
        x: mix(p.x, q.x, k),
        y: mix(p.y, q.y, k),
        z: mix(p.z, q.z, k),
        bridge: !!(p.bridge || q.bridge),
      });
    }
    carry -= l;
  }
  // Which way the rock faces, and whether you climb it or walk along it.
  const r = 1.2,
    raws = line.map((p, i) => {
      const u = line[Math.max(0, i - 9)],
        v = line[Math.min(line.length - 1, i + 9)],
        gx = drawnAt(p.x + r, p.z) - drawnAt(p.x - r, p.z),
        gz = drawnAt(p.x, p.z + r) - drawnAt(p.x, p.z - r),
        g = Math.hypot(gx, gz) || 1,
        l = Math.hypot(v.x - u.x, v.y - u.y, v.z - u.z) || 1;
      return {
        out: [-gx / g, -gz / g],
        way: Math.atan2(v.x - u.x, v.z - u.z),
        // Nobody strolls up a slab of forty degrees: from about thirty, it is
        // hands and feet.
        up: p.bridge ? 0 : clamp(((v.y - u.y) / l - 0.42) / 0.14, 0, 1),
      };
    });
  line.forEach((p, i) => {
    let up = 0,
      ox = 0,
      oz = 0,
      n = 0;
    for (let j = -8; j <= 8; j++) {
      const q = raws[i + j];
      if (!q) continue;
      up += q.up;
      ox += q.out[0];
      oz += q.out[1];
      n++;
    }
    const l = Math.hypot(ox, oz) || 1;
    p.out = [ox / l, oz / l];
    p.up = p.bridge ? 0 : up / n;
    p.way = raws[i].way;
  });
}
export const reach = (line.length - 1) * step;
// On the rungs, rather than walking between them.
export const onRungs = (p) => p.up > 0.45;
export function faceAt(d) {
  const k = clamp(d / step, 0, line.length - 1.001),
    i = Math.floor(k),
    f = k - i,
    p = line[i],
    q = line[i + 1],
    up = mix(p.up, q.up, f),
    out = [mix(p.out[0], q.out[0], f), mix(p.out[1], q.out[1], f)],
    wall = Math.atan2(-out[0], -out[1]);
  return {
    x: mix(p.x, q.x, f),
    y: mix(p.y, q.y, f),
    z: mix(p.z, q.z, f),
    out,
    up,
    bridge: p.bridge,
    angle: p.way + turn(p.way, wall) * ease(up),
  };
}
export const paces = { climb: 1.25, quick: 2.1, lower: 7 };
const landing = (me, at, r) => !me.room && !me.at && distance(me.pos, at) < r;
// Which end of the ferrata somebody is standing at.
export const ferrataNear = (me) =>
  landing(me, foot, 2.6) ? "foot" : landing(me, top, 4) ? "top" : null;
// -------------------------------------------------------------- the canyon
export const brink = [middle(-300), -300];
export const canyonNear = (me) =>
  landing(me, meeting, 2.8)
    ? "foot"
    : landing(me, brink, 5.6) && ferrataNear(me) !== "foot"
      ? "top"
      : null;
export const last = drops.length;
const wading = 1.25;
export const stages = drops.map((d, i) => {
  const { way, tall } = d,
    [, lip] = pools[i + 1],
    down =
      way === "rope"
        ? 1.4 + tall / 3.4
        : way === "zip"
          ? 1 + tall / 8
          : way === "slide"
            ? 0.6 + tall / 5.2
            : 0.45 + Math.sqrt((2 * tall) / 9.8),
    // Where the ride ends, and the wade on to the next edge.
    ends = way === "zip" ? lip - 1.2 : d.foot + (way === "jump" ? 1.7 : 0.9),
    rest = i + 1 === last ? lip - 3 : lip - 0.7;
  return { ...d, down, ends, rest, swim: 0.7 + (rest - ends) / wading };
});
export const lasts = (i) => stages[i].down + stages[i].swim;
// Standing at the edge of pool `i`, wondering about it.
export function edge(i) {
  const z = pools[i][1] - 0.7;
  return { x: middle(z), y: pools[i][2] - 0.55, z, angle: 0, kind: "edge" };
}
export function descent(i, t) {
  const d = stages[i];
  if (!d) return edge(Math.min(i, last));
  if (t >= d.down) {
    const k = clamp((t - d.down) / d.swim, 0, 1),
      z = mix(d.ends, d.rest, k),
      deep = 0.55 + 0.75 * (1 - ease(clamp(k * 1.5, 0, 1)));
    return {
      x: middle(z) + side(d) * (1 - ease(k)),
      y: d.to - deep,
      z,
      angle: 0,
      kind: "wade",
      k,
    };
  }
  const k = t / d.down,
    from = d.lip - 0.7;
  if (d.way === "rope") {
    // Over the edge, then down the rock beside the water, feet first.
    const over = clamp(t / 1.4, 0, 1),
      f = clamp((t - 1.4) / (d.down - 1.4), 0, 1),
      hop = Math.abs(Math.sin(f * d.tall * 0.42)) * 0.55 * Math.sin(f * 3.1416),
      z =
        over < 1
          ? mix(from, d.lip + 0.25, ease(over))
          : mix(d.lip + 0.25, d.foot + 0.9, f);
    return {
      x: middle(z) + side(d) * ease(over),
      y:
        over < 1
          ? d.from - 0.55 - 0.25 * ease(over)
          : mix(d.from - 0.8, d.to - 1.3, f),
      z: z + hop + 0.42 * ease(over),
      angle: Math.PI * ease(over),
      kind: "rope",
      k: over < 1 ? 0 : f,
      over,
    };
  }
  if (d.way === "zip") {
    const g = k * k * (1.9 - 0.9 * k);
    return {
      x: middle(from) + (middle(d.ends) - middle(from)) * g,
      y:
        mix(d.from + 1.25, d.to + 0.85, g) -
        0.8 * g * (1 - g) -
        // Up off your feet as the line takes your weight.
        1.8 * (1 - ease(clamp(k / 0.14, 0, 1))),
      z: mix(from, d.ends, g),
      angle: 0,
      kind: "zip",
      k,
    };
  }
  if (d.way === "slide") {
    const g = k ** 1.45,
      z = mix(from, d.ends, g);
    return {
      x: middle(z) + Math.sin(g * 9) * 0.3 * Math.sin(g * 3.1416),
      y: z < d.lip ? d.from - 0.2 : Math.max(d.to - 0.9, sheetAt(d, z) + 0.68),
      z,
      angle: 0,
      kind: "slide",
      k,
    };
  }
  // Two steps and off.
  const run = 0.45,
    a = clamp(t / run, 0, 1),
    f = Math.max(0, t - run),
    g = f / (d.down - run);
  return {
    x: middle(d.lip),
    y: a < 1 ? d.from - 0.55 + 0.45 * a : d.from - 0.1 - 4.9 * f * f,
    z: a < 1 ? mix(from, d.lip, a) : mix(d.lip, d.ends, g),
    angle: 0,
    kind: "jump",
    k: g,
  };
}
// Ropes hang beside the water, not in it.
const side = (d) => (d.way === "rope" ? 1.9 : 0);
// The top of the water where it runs down over rock.
export const sheetAt = (d, z) =>
  mix(d.from, d.to, clamp((z - d.lip) / (d.foot - d.lip), 0, 1));
