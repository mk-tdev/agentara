// Ground height for the whole valley. Pure math, shared by server and client.
import {
  inland,
  stream,
  blocks,
  plaza,
  bridges,
  roads,
  pitch,
  bandstand,
  flats,
  ledge,
  platforms,
  pool,
  cabins,
  stables,
  isle,
} from "./town.js";
import { gorgeLevel, inPool, middle } from "./gorge.js";
export const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function hash(x, z) {
  let h = Math.imul(x, 374761393) + Math.imul(z, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise(x, z) {
  const i = Math.floor(x),
    j = Math.floor(z);
  let u = x - i,
    v = z - j;
  u = u * u * u * (u * (u * 6 - 15) + 10);
  v = v * v * v * (v * (v * 6 - 15) + 10);
  const a = hash(i, j),
    b = hash(i + 1, j),
    c = hash(i, j + 1),
    d = hash(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, z, octaves = 4) {
  let sum = 0,
    amp = 0.5,
    total = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise(x, z);
    total += amp;
    amp *= 0.5;
    [x, z] = [x * 1.62 - z * 1.18 + 7.3, x * 1.18 + z * 1.62 - 3.1];
  }
  return sum / total;
}
function ridge(x, z) {
  let sum = 0,
    amp = 0.55,
    last = 1;
  for (let i = 0; i < 6; i++) {
    let n = 1 - Math.abs(noise(x, z) * 2 - 1);
    n *= n;
    sum += n * amp * last;
    last = Math.min(1, n * 1.7);
    amp *= 0.5;
    [x, z] = [x * 1.66 - z * 1.13 + 3.7, x * 1.13 + z * 1.66 + 9.2];
  }
  return sum;
}
// The landform before anyone built on it.
function natural(x, z) {
  const d = inland(x, z);
  if (d < 0) {
    const bed = -Math.min(26, (0.3 * d * d) / (6 - d)),
      off = Math.hypot(x - isle.x, z - isle.z);
    if (off > 32) return bed;
    // The island: a low green hump on a wide foot, with a ragged outline.
    const r = off * (1 + 0.24 * (fbm(x * 0.13, z * 0.13, 2) - 0.5));
    return Math.max(bed, 3 * (1 - (r / isle.r) ** 2));
  }
  let h = 1.35 * smooth(0, 7, d) + 0.058 * d;
  h += (fbm(x * 0.03, z * 0.03, 3) - 0.5) * 2.2 * smooth(14, 60, d);
  // Shoulders of the valley close in on the east and west.
  const side = Math.max(0, Math.abs(x) - 140);
  h += 0.0032 * side ** 1.75 * smooth(0, 70, d);
  const up = smooth(88, 640, d);
  if (up > 0) {
    const north = smooth(180, -260, z),
      range = 95 + 215 * north + 70 * smooth(200, 520, Math.abs(x));
    h +=
      up * range * (0.5 + 1.25 * ridge(x * 0.0037 + 4.2, z * 0.0037 + 1.7)) +
      smooth(0.02, 0.3, up) * (fbm(x * 0.021, z * 0.021, 4) - 0.5) * 26;
    // One dominant peak behind the church, so the town has a skyline.
    h +=
      235 *
      Math.exp(-(((x + 90) / 190) ** 2) - ((z + 520) / 170) ** 2) *
      (0.75 + 0.5 * ridge(x * 0.009, z * 0.009));
  }
  return h;
}
const cell = 8,
  buckets = new Map();
stream.forEach(([x, z], i) => {
  const k = Math.floor(x / cell) * 4096 + Math.floor(z / cell);
  if (!buckets.has(k)) buckets.set(k, []);
  buckets.get(k).push(i);
});
export function streamAt(x, z) {
  let best = 9,
    index = -1;
  const u = Math.floor(x / cell),
    v = Math.floor(z / cell);
  for (let i = -1; i < 2; i++)
    for (let j = -1; j < 2; j++)
      for (const n of buckets.get((u + i) * 4096 + v + j) || []) {
        const d = Math.hypot(stream[n][0] - x, stream[n][1] - z);
        if (d < best) {
          best = d;
          index = n;
        }
      }
  return { d: best, i: index };
}
// Water surface along the stream only ever falls as it nears the lake.
export const streamLevel = [];
for (const [x, z] of stream)
  streamLevel.push(
    Math.max(
      0.02,
      Math.min(streamLevel.at(-1) ?? Infinity, natural(x, z) - 0.75),
    ),
  );
stream.forEach(([, z], i) => {
  streamLevel[i] = gorgeLevel(z) ?? streamLevel[i];
});
const box = (b, x, z, m) => {
  const c = Math.cos(b.a || 0),
    s = Math.sin(b.a || 0),
    u = Math.abs((x - b.x) * c - (z - b.z) * s) - b.w / 2 - m,
    v = Math.abs((x - b.x) * s + (z - b.z) * c) - b.d / 2 - m;
  return Math.max(u, v) > 0
    ? Math.hypot(Math.max(u, 0), Math.max(v, 0))
    : Math.max(u, v);
};
export const plazaLevel = natural(plaza.x, plaza.z);
const terraces = [...flats, ledge, ...platforms].map((f) => ({
  ...f,
  y: natural(f.x, f.z) + f.lift,
  m: 0,
  fade: f.fade ?? (f.high ? 5 : 9),
}));
// Trails are cut into the hillside: level from side to side, and evened out
// lengthwise so that no stretch is steeper than people can walk.
const treads = new Map(),
  tread = { core: 1.35, fade: 4.2 };
for (const key of ["trail", "falls", "link", "spring"]) {
  const line = roads[key].line,
    fixed = [];
  let y = line.map(([x, z], i) => {
    const pad = terraces.find((p) => box(p, x, z, 0) < 0);
    if (pad) fixed[i] = pad.y;
    return fixed[i] ?? natural(x, z);
  });
  for (const i of key === "trail" ? [] : [0, line.length - 1]) {
    const join = treadAt(...line[i]);
    if (join && !fixed[i]) fixed[i] = join;
  }
  for (let n = 0; n < 25; n++)
    y = y.map((v, i) =>
      fixed[i] != null
        ? fixed[i]
        : ((y[i - 1] ?? v) + (y[i + 1] ?? v) + 2 * v) / 4,
    );
  // Come down from the summit no faster than the steps allow.
  if (key === "trail")
    for (let i = y.length - 2; i > y.length - 118; i--) {
      const run = Math.hypot(
        line[i][0] - line[i + 1][0],
        line[i][1] - line[i + 1][1],
      );
      if (fixed[i] == null) y[i] = Math.max(y[i], y[i + 1] - 0.66 * run);
    }
  // Share out any stretch that is too steep among its neighbors. From the hut
  // up, the path is a flight of rock steps and may climb faster.
  for (let n = 0; n < 1500; n++)
    for (let i = 1; i < y.length; i++) {
      const most = key === "trail" && i > y.length - 118 ? 0.68 : 0.4,
        run = Math.hypot(
          line[i][0] - line[i - 1][0],
          line[i][1] - line[i - 1][1],
        ),
        d = y[i] - y[i - 1],
        over = Math.abs(d) - most * run;
      if (over <= 0) continue;
      const a = fixed[i - 1] == null,
        b = fixed[i] == null,
        k = (Math.sign(d) * over) / (a + b || 1);
      if (a) y[i - 1] += k;
      if (b) y[i] -= k;
    }
  line.forEach(([x, z], i) => {
    if (z > -112 && key === "trail") return;
    const ease = key === "trail" ? smooth(-112, -122, z) : smooth(0, 14, i);
    for (let u = Math.floor((x - 6) / 6); u <= (x + 6) / 6; u++)
      for (let v = Math.floor((z - 6) / 6); v <= (z + 6) / 6; v++) {
        const k = u * 4096 + v;
        if (!treads.has(k)) treads.set(k, []);
        treads.get(k).push([x, z, y[i], ease]);
      }
  });
}
function treadAt(x, z, h = null) {
  const list = treads.get(Math.floor(x / 6) * 4096 + Math.floor(z / 6));
  if (!list) return h;
  let sum = 0,
    total = 0,
    most = 0;
  for (const [a, b, y, ease] of list) {
    const d2 = (a - x) ** 2 + (b - z) ** 2;
    if (d2 > (tread.core + tread.fade) ** 2) continue;
    const w =
        ease * (1 - smooth(tread.core, tread.core + tread.fade, Math.sqrt(d2))),
      k = (w / (d2 + 0.35)) ** 2;
    sum += k * y;
    total += k;
    most = Math.max(most, w);
  }
  if (!total) return h;
  return h == null ? sum / total : h + (sum / total - h) * most;
}
const pads = [
  { ...plaza, y: plazaLevel, m: 0.5, fade: 7 },
  { ...pitch, y: natural(pitch.x, pitch.z), m: 1, fade: 6 },
  {
    x: bandstand.x,
    z: bandstand.z,
    w: 8,
    d: 8,
    y: natural(bandstand.x, bandstand.z),
    m: 0.5,
    fade: 4,
  },
  ...terraces,
  ...[...blocks, ...cabins].map((b) => {
    b.y = b.level === "plaza" ? plazaLevel : natural(b.x, b.z);
    return {
      x: b.x,
      z: b.z,
      w: b.w,
      d: b.d,
      a: b.a,
      y: b.y,
      m: 2,
      fade: b.key === "church" ? 9 : 4.5,
    };
  }),
];
stables.y = natural(stables.x, stables.z);
pads.push({ ...stables, m: 1.6, fade: 3.5 });
for (const b of bridges) b.y = natural(b.x, b.z) + 0.12;
const near = new Map();
for (const p of pads) {
  const r = Math.hypot(p.w, p.d) / 2 + p.m + p.fade;
  for (let u = Math.floor((p.x - r) / 16); u <= (p.x + r) / 16; u++)
    for (let v = Math.floor((p.z - r) / 16); v <= (p.z + r) / 16; v++) {
      const k = u * 4096 + v;
      if (!near.has(k)) near.set(k, []);
      near.get(k).push(p);
    }
}
function exact(x, z) {
  let h = natural(x, z);
  const list = near.get(Math.floor(x / 16) * 4096 + Math.floor(z / 16));
  if (list) {
    // Weighted blend, so neighboring terraces meet halfway.
    let sum = 0,
      total = 0,
      most = 0;
    for (const p of list) {
      const d = box(p, x, z, p.m);
      const w = 1 - smooth(0, p.fade, d);
      if (w > 0) {
        const k = w * w * w + 1e-6;
        sum += k * p.y;
        total += k;
        most = Math.max(most, w);
      }
    }
    if (total) h += (sum / total - h) * most;
  }
  h = treadAt(x, z, h);
  // The basin of the hot spring.
  const wet = Math.hypot(x - pool.x, z - pool.z);
  if (wet < pool.r + 0.9)
    h = Math.min(h, h - 1.05 * (1 - smooth(pool.r - 0.7, pool.r + 0.7, wet)));
  if (x > 25 && x < 100) {
    const { d, i } = streamAt(x, z);
    if (i >= 0 && d < 6) {
      // On the cliff the water runs in a chute, with rock on both sides.
      const chute = smooth(-200, -225, z),
        bed = streamLevel[i] - 0.55 - 0.35 * chute;
      h += (Math.min(h, bed) - h) * (1 - smooth(1.1, 4.2, d));
      h += (bed + 0.09 * d * d - h) * chute * (1 - smooth(2.6, 6, d));
    }
  }
  // The falls themselves come down in steps, from pool to pool.
  if (x > 55 && x < 90) {
    const water = gorgeLevel(z);
    if (water != null) {
      const off = Math.abs(x - middle(z)),
        floor = water - (inPool(z) ? 1.15 : 0.5) + 0.12 * off * off;
      h += (floor - h) * (1 - smooth(2.9, 6, off)) * smooth(-308, -304, z);
    }
  }
  return h;
}
// Round the far side of the lake and up in the peaks, the ground is as it is
// drawn, so that people, trees and water all agree about where it lies.
export function height(x, z) {
  const out = Math.max(Math.abs(x) - 160, -380 - z, z - 134);
  if (out <= 0) return exact(x, z);
  const far = drawnAt(x, z);
  if (out >= 10) return far;
  const h = exact(x, z);
  return h + (far - h) * smooth(0, 10, out);
}
// Standing height, including bridge decks and piers.
export const deck = 0.95;
export function slope(x, z) {
  const e = 0.7;
  return Math.hypot(
    (height(x + e, z) - height(x - e, z)) / (2 * e),
    (height(x, z + e) - height(x, z - e)) / (2 * e),
  );
}
// Distance to the nearest lane, for paint, planting and route costs.
const ways = new Map(),
  size = 6;
const survey = (key, r) =>
  r.line.forEach(([x, z]) => {
    const k = Math.floor(x / size) * 4096 + Math.floor(z / size);
    if (!ways.has(k)) ways.set(k, []);
    ways.get(k).push([x, z, r.width / 2, r.kind, key]);
  });
for (const [key, r] of Object.entries(roads)) if (!r.later) survey(key, r);
// Called once everything is planted, so newer paths never move a tree.
export const openLater = () => {
  for (const [key, r] of Object.entries(roads)) if (r.later) survey(key, r);
};
export function roadAt(x, z) {
  let best = 6,
    kind = null,
    key = null;
  const u = Math.floor(x / size),
    v = Math.floor(z / size);
  for (let i = -1; i < 2; i++)
    for (let j = -1; j < 2; j++)
      for (const w of ways.get((u + i) * 4096 + v + j) || []) {
        const d = Math.hypot(w[0] - x, w[1] - z) - w[2];
        if (d < best) [best, kind, key] = [d, w[3], w[4]];
      }
  const p = box(plaza, x, z, 0);
  if (p < best) [best, kind, key] = [p, "cobble", "plaza"];
  return { d: best, kind, key };
}
export const blockAt = (x, z, m = 0) => {
  let best = 99;
  for (const b of blocks)
    if (Math.abs(b.x - x) < 24 && Math.abs(b.z - z) < 24)
      best = Math.min(best, box(b, x, z, m));
  return best;
};

// The surface of the hot spring, a hand below its rim.
export const warmLevel = terraces[flats.length].y - 0.1;

// The ground as it is drawn: one continuous sheet of triangles, dense in town
// and progressively coarser toward the peaks. Out there a triangle can span a
// hollow, and so lie well above the true height.
let drawn = null;
export function sheet() {
  if (drawn) return drawn;
  // Finer all round the lake than up in the peaks.
  const lines = (from, to, west, east, lo, hi) => {
      const out = [];
      for (let v = from; v <= to; v += 1) out.push(v);
      for (let v = to, d = 1; v < east;)
        out.push((v += d = Math.min(v < hi ? 7 : 26, d * 1.055)));
      for (let v = from, d = 1; v > west;)
        out.unshift((v -= d = Math.min(v > lo ? 7 : 26, d * 1.055)));
      return out;
    },
    xs = lines(-112, 112, -1300, 1300, -520, 520),
    zs = lines(-352, 128, -1340, 1260, -352, 570),
    tops = new Float32Array(xs.length * zs.length);
  zs.forEach((z, j) =>
    xs.forEach((x, i) => (tops[j * xs.length + i] = exact(x, z))),
  );
  return (drawn = { xs, zs, tops });
}
const cellOf = (list, v) => {
  let lo = 0,
    hi = list.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (list[mid] <= v) lo = mid;
    else hi = mid;
  }
  return lo;
};
export function drawnAt(x, z) {
  const { xs, zs, tops } = sheet(),
    n = xs.length;
  if (x < xs[0] || z < zs[0] || x > xs[n - 1] || z > zs.at(-1))
    return exact(x, z);
  const i = cellOf(xs, x),
    j = cellOf(zs, z),
    u = (x - xs[i]) / (xs[i + 1] - xs[i]),
    v = (z - zs[j]) / (zs[j + 1] - zs[j]),
    a = tops[j * n + i],
    b = tops[j * n + i + 1],
    c = tops[(j + 1) * n + i],
    d = tops[(j + 1) * n + i + 1];
  return u + v <= 1
    ? a + (b - a) * u + (c - a) * v
    : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}
// The lowest a camera may be here without the hillside or the lake cutting
// into the picture. Beside a cliff, the cliff counts too.
export function skim(x, z) {
  let top = Math.max(0, height(x, z), drawnAt(x, z));
  for (const r of [0.35, 0.9])
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      top = Math.max(top, drawnAt(x + Math.sin(a) * r, z + Math.cos(a) * r));
    }
  return top + 1.1;
}
// How much higher a camera must be for its line of sight to clear the slopes
// just ahead of it, over the first `far` meters.
export function rise([x, y, z], [dx, dy, dz], far) {
  let up = 0;
  for (let t = 3; t <= far; t += 3)
    up = Math.max(up, drawnAt(x + dx * t, z + dz * t) + 2 - (y + dy * t));
  return up;
}
