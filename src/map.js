import {
  bounds,
  roads,
  hut,
  summitCross,
  hutTable,
  inland,
  blocks,
  lots,
  piers,
  bridges,
  publicSpots,
  fountain,
  benches,
  lamps,
  cafeTables,
  cattle,
  allotment,
  bandstand,
  campfire,
  logs,
  cove,
  local,
  shore,
  cabins,
  footpath,
  spur,
  hammock,
  warnings,
  boards,
  pool,
  cable,
  bikeRack,
  hawkers,
  stables,
  flats,
  telescope,
  isle,
  trestles,
  stands,
  laterSpots,
  rink,
  porch,
  rail,
  bonfire,
  longTable,
  beached,
} from "./town.js";
import { profiles, visitorId } from "./residents.js";
import { tourists, parties, folk } from "./tourists.js";
import { trees, shrubs, parked, boulders, fences, woods } from "./nature.js";
import { farPier } from "./crossing.js";
import { height, slope, streamAt, streamLevel, roadAt } from "./terrain.js";
export { profiles, visitorId, tourists, parties, folk };
export const spots = { ...lots, ...publicSpots, ...laterSpots };
export const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const first = (i) => folk[i]?.name.split(" ")[0] || "You";
export const money = (c) => "$" + (c / 100).toFixed(2);
export const clock = (t) =>
  (Math.floor(t / 60) % 12 || 12) +
  ":" +
  String(Math.floor(t % 60)).padStart(2, "0") +
  (Math.floor(t / 60) % 24 >= 12 ? " PM" : " AM");

// Index obstacles once. Collision checks and navigation share this geometry.
const cells = new Map(),
  key = (u, v) => u * 4096 + v;
function addShape(x, z, r, inside) {
  for (let u = Math.floor((x - r) / 5); u <= Math.floor((x + r) / 5); u++)
    for (let v = Math.floor((z - r) / 5); v <= Math.floor((z + r) / 5); v++) {
      const k = key(u, v);
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k).push(inside);
    }
}
const disc = (a, b, r) =>
  addShape(
    a,
    b,
    r + 1,
    (x, z, pad) => (a - x) ** 2 + (b - z) ** 2 < (r + pad) ** 2,
  );
function rect(x, z, w, d, a = 0, body = 0.34) {
  const c = Math.cos(a),
    s = Math.sin(a);
  addShape(
    x,
    z,
    Math.hypot(w, d) / 2 + 1,
    (u, v, pad) =>
      Math.abs((u - x) * c - (v - z) * s) < w / 2 + body + pad &&
      Math.abs((u - x) * s + (v - z) * c) < d / 2 + body + pad,
  );
}
for (const b of [...blocks, ...cabins]) rect(b.x, b.z, b.w, b.d, b.a);
// Porches are railed off, and as deep as their floor.
for (const b of blocks)
  if (b.kind === "home")
    rect(...local([b.x, b.z, b.a], 0, b.d / 2 + 0.55), b.w, 1.15, b.a, 0.3);
rect(stables.x, stables.z, stables.w, stables.d, stables.a);
for (const [x, z, a] of [...trestles, ...stands]) rect(x, z, 2.4, 1, a, 0.2);
for (const s of [-1, 1])
  disc(hammock.x + (s * hammock.span) / 2, hammock.z, 0.35);
rect(hammock.x, hammock.z, hammock.span, 0.7, 0, 0.1);
disc(...telescope, 0.4);
rect(...porch.bench.slice(0, 2), 1.7, 0.5, 0, 0.15);
rect(...porch.stove, 0.6, 0.6, 0, 0.15);
rect(...rail, 3.4, 0.2, 0, 0.2);
disc(bonfire.x, bonfire.z, bonfire.r);
disc(pool.x, pool.z, pool.r + 0.35);
const uphill = Math.atan2(
  cable.to[0] - cable.from[0],
  cable.to[1] - cable.from[1],
);
for (const [x, z] of [cable.from, cable.to]) rect(x, z, 6.8, 5, uphill, 0.2);
rect(longTable.x, longTable.z, longTable.w, 2, 0, 0.1);
rect(...isle.bench.slice(0, 2), 1.7, 0.55, isle.bench[2], 0.2);
for (const [kind, x, z, s] of trees)
  disc(x, z, (kind === "oak" ? 0.42 : 0.26) * s + 0.3);
for (const [, x, z, s] of shrubs) disc(x, z, 0.5 * s);
for (const [kind, x, z, a] of parked)
  if (kind === "bike") rect(x, z, 0.5, 1.7, a, 0.2);
  else rect(x, z, 1.75, 4.2, a, 0.25);
for (const [x, z, a] of hawkers) rect(x, z, 2.9, 1.3, a, 0.2);
for (const [x, z, s] of boulders) if (s > 0.45) disc(x, z, s * 0.8 + 0.25);
for (const [kind, x, z, a] of cattle)
  if (kind.startsWith("Cow")) rect(x, z, 0.8, 2.3, a, 0.15);
  else rect(x, z, 0.45, 1.1, a, 0.15);
// The trough and the straw bales.
rect(124.5, -34, 2.6, 0.8);
rect(139.1, -35, 5.4, 1.6);
for (const [x, z, l, a] of fences) rect(x, z, l, 0.1, a);
for (const [x, z, a] of benches) rect(x, z, 1.7, 0.55, a, 0.2);
for (const [x, z] of lamps) disc(x, z, 0.36);
for (const [x, z] of cafeTables) disc(x, z, 1.35);
for (const [x, z, a, , l] of beached) rect(x, z, 1.2, l - 0.3, a, 0.15);
disc(...fountain, 2.5);
disc(campfire.x, campfire.z, 0.68);
for (const [x, z, a] of logs) rect(x, z, 1.5, 0.42, a, 0.2);
// The warning sign, and a rope from it down to the water.
disc(...cove.sign, 0.3);
for (const [, x, z] of warnings) disc(x, z, 0.3);
for (const [, , x, z] of boards) disc(x, z, 0.25);
rect(cove.sign[0], cove.sign[1] + 2.2, 0.1, 4.4);
rect(hut.x, hut.z, hut.w, hut.d, hut.a);
rect(...hutTable, 2.7, 1.9);
disc(...summitCross, 0.7);
rect(allotment.x, allotment.z, allotment.w, allotment.d);
for (let i = 0; i < 8; i++) {
  const a = (i * Math.PI) / 4 + Math.PI / 8;
  disc(
    bandstand.x + bandstand.r * Math.sin(a),
    bandstand.z + bandstand.r * Math.cos(a),
    0.36,
  );
}
const decks = [...piers, farPier];
export const pierAt = (x, z, pad = 0) =>
  decks.find(
    (p) =>
      (Math.abs(x - p.x) < p.w / 2 - 0.25 - pad &&
        z > p.from &&
        z < p.to - 0.3 - pad) ||
      (p.tee &&
        Math.abs(x - p.x) < p.tee / 2 - 0.25 - pad &&
        z > p.to - 3 + 0.25 + pad &&
        z < p.to - 0.3 - pad),
  );
export const bridgeAt = (x, z, pad = 0) =>
  bridges.find((b) => {
    const c = Math.cos(b.a),
      s = Math.sin(b.a);
    return (
      Math.abs((x - b.x) * c - (z - b.z) * s) < b.w / 2 &&
      Math.abs((x - b.x) * s + (z - b.z) * c) < b.d / 2 - 0.4 - pad
    );
  });
// Steep ground, sampled once on a one-meter grid.
const W = bounds.east - bounds.west + 5,
  H = bounds.south - bounds.north + 5,
  ground = new Float32Array(W * H),
  steep = new Uint8Array(W * H);
for (let j = 0; j < H; j++)
  for (let i = 0; i < W; i++)
    ground[j * W + i] = height(bounds.west - 2 + i, bounds.north - 2 + j);
for (let j = 1; j < H - 1; j++)
  for (let i = 1; i < W - 1; i++) {
    const n = j * W + i;
    steep[n] =
      Math.hypot(ground[n + 1] - ground[n - 1], ground[n + W] - ground[n - W]) /
        2 >
      1.05;
  }
// Dry ground on the island.
export const onIsle = (x, z, pad = 0) =>
  Math.hypot(x - isle.x, z - isle.z) < isle.r + 3 && height(x, z) > 0.15 + pad;
// In winter part of the bay freezes hard enough to walk on.
export const ice = { on: false };
export const onRink = (x, z, pad = 0) =>
  ((x - rink.x) / (rink.rx - pad)) ** 2 +
    ((z - rink.z) / (rink.rz - pad)) ** 2 <
  1;
// The strip of frozen shingle between the grass and the ice.
const icyShore = (x, z) =>
  Math.abs(x - rink.x) < 11 &&
  z < rink.z &&
  inland(x, z) < 1.2 &&
  onRink(x, z, -1.5);
export const free = (p, pad = 0) =>
  (ice.on &&
    (onRink(p[0], p[1], pad) ||
      (icyShore(p[0], p[1]) && open(p[0], p[1], pad)))) ||
  firm(p, pad) ||
  roam(p, pad);
// Anywhere at all on dry land that a person could put their feet, however
// steep or far from town. Only the lake, walls and tree trunks are in the way.
export const reach = { west: -1240, east: 1240, north: -1290, south: 1210 };
const outside = (x, z) =>
  Math.abs(x) > bounds.east - 2 || z < bounds.north + 2 || z >= bounds.south;
function roam([x, z], pad = 0) {
  if (!(x > reach.west && x < reach.east && z > reach.north && z < reach.south))
    return false;
  if (pierAt(x, z, pad)) return true;
  if (outside(x, z) ? height(x, z) < 0.16 + pad : inland(x, z) < 0.5 + pad)
    return false;
  return open(x, z, pad) && (!outside(x, z) || between(x, z, pad));
}
// Room between the trunks of the woods beyond the town.
let trunks = null;
function between(x, z, pad) {
  if (!trunks) {
    trunks = new Map();
    for (const [, u, v, s] of woods()) {
      const k = key(Math.floor(u / 5), Math.floor(v / 5));
      if (!trunks.has(k)) trunks.set(k, []);
      trunks.get(k).push([u, v, 0.26 * s + 0.3]);
    }
  }
  const i = Math.floor(x / 5),
    j = Math.floor(z / 5);
  for (let a = -1; a < 2; a++)
    for (let b = -1; b < 2; b++)
      for (const [u, v, r] of trunks.get(key(i + a, j + b)) || [])
        if (Math.hypot(u - x, v - z) < r + pad) return false;
  return true;
}
// The gentler ground in and around town, where residents keep to.
export function firm([x, z], pad = 0) {
  if (!(
    x > bounds.west + pad &&
    x < bounds.east - pad &&
    z > bounds.north + pad &&
    z < bounds.south
  ))
    return false;
  if (pierAt(x, z, pad)) return true;
  if (inland(x, z) < 0.5 + pad) return false;
  if (bridgeAt(x, z, pad)) return true;
  if (x > 25 && x < 100 && streamAt(x, z).d < 2 + pad) return false;
  // The grid lookup is cheap, so ask about roads only on steep ground.
  if (
    steep[
      Math.round(z - bounds.north + 2) * W + Math.round(x - bounds.west + 2)
    ] &&
    roadAt(x, z).d > 0.5
  )
    return false;
  return open(x, z, pad);
}
// What a horse will take on: the streets, the trails as far as the hut, and
// the open meadows of the valley floor. Never water, a pier, the ice, a bank
// too steep to stand on, or the rock steps behind the peak.
const steps = roads.trail.line.slice(-116),
  meadows = 20;
export function balk([x, z], pad = 0) {
  if (inland(x, z) < 0.5 + pad || pierAt(x, z)) return "water";
  if (!firm([x, z], pad))
    return x > bounds.west &&
      x < bounds.east &&
      z > bounds.north &&
      z < bounds.south
      ? x > 25 && x < 100 && streamAt(x, z).d < 2 + pad
        ? "water"
        : slope(x, z) > 0.5
          ? "steep"
          : "blocked"
      : "far";
  if (bridgeAt(x, z)) return null;
  if (z < -300 && steps.some((p) => distance(p, [x, z]) < 1.5)) return "steps";
  if (roadAt(x, z).d <= 0.6) return null;
  if (slope(x, z) > 0.5) return "steep";
  // Off the trail there is only the valley floor, and the level clearings.
  if (height(x, z) < meadows) return null;
  return flats.some(
    (f) => Math.abs(x - f.x) < f.w / 2 + 1 && Math.abs(z - f.z) < f.d / 2 + 1,
  )
    ? null
    : "steep";
}
export const bridle = (p, pad = 0) => !balk(p, pad + 0.15);
function open(x, z, pad) {
  const items = cells.get(key(Math.floor(x / 5), Math.floor(z / 5)));
  if (!items) return true;
  for (const blocked of items) if (blocked(x, z, pad)) return false;
  return true;
}
// What a step sounds like here.
export function underfoot(x, z) {
  if (pierAt(x, z, -0.4)) return "wood";
  if (ice.on && onRink(x, z)) return "ice";

  if (bridgeAt(x, z, -0.6)) return "cobble";
  if (Math.hypot(x - bandstand.x, z - bandstand.z) < bandstand.r) return "wood";
  if (z > bounds.south) return height(x, z) < 0.9 ? "gravel" : "grass";
  const road = roadAt(x, z);
  if (road.d < 0.1) return road.kind;
  if (x < -120 && [...footpath, ...spur].some((p) => distance(p, [x, z]) < 0.9))
    return "dirt";
  return inland(x, z) < 4 || height(x, z) > 190 ? "gravel" : "grass";
}
// Where feet touch down, including decks.
export function footing(x, z) {
  const p = pierAt(x, z, -0.4);
  const h = height(x, z);
  if (p) return Math.max(h, p.deck ?? 1.02);
  if (ice.on && onRink(x, z)) return Math.max(h, 0.05);
  const b = bridgeAt(x, z, -0.6);
  if (b) {
    const u = (x - b.x) * Math.cos(b.a) - (z - b.z) * Math.sin(b.a);
    return Math.max(
      h,
      b.y +
        0.42 * Math.cos((Math.min(1, Math.abs(u) / (b.w / 2)) * Math.PI) / 2),
    );
  }
  if (Math.hypot(x - bandstand.x, z - bandstand.z) < bandstand.r)
    return h + 0.45;
  return h;
}
export function clear(a, b, pad = 0) {
  return segment(free, a, b, pad);
}
export function segment(valid, a, b, pad = 0) {
  const n = Math.ceil(distance(a, b) / 0.09);
  for (let i = 1; i <= n; i++)
    if (
      !valid(
        [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n],
        i === n ? 0 : pad,
      )
    )
      return false;
  return true;
}
// A* over an eight-way grid, caching neighbors across people. An optional
// `cost` makes people prefer lanes to cutting across gardens and meadows.
export function navigation(
  valid,
  step = 0.5,
  area = [bounds.west, bounds.east, bounds.north, bounds.south],
  cost = null,
  most = 90000,
) {
  const clear = (a, b, pad) => segment(valid, a, b, pad),
    M = 65536,
    grid = new Map(),
    code = (x, z) => Math.round(x / step) * M + Math.round(z / step);
  function node(k) {
    let n = grid.get(k);
    if (n === undefined) {
      const x = Math.round(k / M),
        p = [x * step, (k - x * M) * step];
      n = valid(p, 0.07) ? { p, key: k, w: cost ? cost(p) : 1 } : null;
      grid.set(k, n);
    }
    return n;
  }
  function nearest([x, z]) {
    x = Math.max(area[0], Math.min(area[1], x));
    z = Math.max(area[2], Math.min(area[3], z));
    const k = code(x, z);
    for (let r = 0; r < 60; r++) {
      let best,
        d = Infinity;
      for (let j = -r; j <= r; j++)
        for (const off of [r * M + j, -r * M + j, j * M + r, j * M - r]) {
          const a = node(k + off);
          if (a) {
            const delta = distance([x, z], a.p);
            if (delta < d && (!valid([x, z]) || clear([x, z], a.p, 0))) {
              best = a;
              d = delta;
            }
          }
        }
      if (best) return best;
      if (r === 5 && valid([x, z])) break;
    }
  }
  const around = [1, -1, M, -M, M - 1, M + 1, 1 - M, -M - 1];
  function neighbors(n) {
    return (n.links ??= around
      .map((o) => node(n.key + o))
      .filter((o) => o && clear(n.p, o.p, 0.065))
      .map((o) => ({ to: o, d: (distance(n.p, o.p) * (n.w + o.w)) / 2 })));
  }
  function price(a, b) {
    const d = distance(a, b);
    if (!cost) return d;
    const n = Math.max(1, Math.ceil(d));
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      sum += cost([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
    return (sum * d) / n;
  }
  return function route(start, end) {
    const goal = end.slice(0, 2),
      direct = distance(start, goal);
    if (direct < (cost ? 7 : 170) && clear(start, goal, 0.065)) return [goal];
    const a = nearest(start),
      b = nearest(goal);
    if (!a || !b) return [];
    const parents = new Map([[a, null]]),
      spent = new Map([[a, 0]]),
      queue = [];
    function push(n, f) {
      let j = queue.length;
      while (j > 0 && queue[(j - 1) >> 1].f > f) {
        queue[j] = queue[(j - 1) >> 1];
        j = (j - 1) >> 1;
      }
      queue[j] = { n, f };
    }
    push(a, 0);
    const done = new Set();
    while (queue.length) {
      const { n } = queue[0],
        tail = queue.pop();
      if (n === b) break;
      if (queue.length) {
        let j = 0;
        while (j * 2 + 1 < queue.length) {
          let k = j * 2 + 1;
          if (queue[k + 1]?.f < queue[k].f) k++;
          if (queue[k].f >= tail.f) break;
          queue[j] = queue[k];
          j = k;
        }
        queue[j] = tail;
      }
      if (done.has(n)) continue;
      done.add(n);
      // Give up on somewhere cut off instead of searching the whole valley.
      if (done.size > most) return [];
      for (const { to, d } of neighbors(n)) {
        const g = spent.get(n) + d;
        if (g >= (spent.get(to) ?? Infinity)) continue;
        spent.set(to, g);
        parents.set(to, n);
        push(to, g + distance(b.p, to.p) * 1.1);
      }
    }
    if (!parents.has(b)) return [];
    const back = [];
    if (distance(b.p, goal) < 3 && clear(b.p, goal, 0.065))
      back.push({ p: goal, g: spent.get(b) + distance(b.p, goal) });
    for (let n = b; n; n = parents.get(n))
      back.push({ p: n.p, g: spent.get(n) });
    // Pull the string tight wherever a straight line costs no more.
    let from = start,
      at = 0;
    const path = [];
    while (back.length) {
      let j = back.length - 1;
      for (
        let k = j - 1;
        k >= 0 && (!cost || distance(from, back[k].p) < 34);
        k--
      ) {
        if (!clear(from, back[k].p, 0.065)) {
          if (cost) continue;
          break;
        }
        if (price(from, back[k].p) <= (back[k].g - at) * 1.04 + 0.3) j = k;
        else if (!cost) break;
      }
      from = back[j].p;
      at = back[j].g;
      path.push(from);
      back.length = j;
    }
    return path;
  };
}
export const surface = ([x, z]) => {
  if (pierAt(x, z) || bridgeAt(x, z)) return 1;
  const { d } = roadAt(x, z);
  return d < -0.2 ? 1 : d < 1 ? 1.35 : 2.1;
};
// Routes are remembered, and ice does not last, so they keep to the ground.
const afoot = navigation(firm, 1, undefined, surface),
  ahorse = navigation(bridle, 1, undefined, surface);

// Trails climb by switchbacks, so a grid search would wander all over the
// mountain before finding the way up. Hikers follow the trails themselves.
const paths = ["trail", "falls", "link", "spring"].map((k) => roads[k].line),
  posts = paths.flatMap((line) =>
    line.map((p, i) => ({ p, next: [], end: i === 0 })),
  );
{
  let n = 0;
  const join = (a, b) => {
    const d = distance(a.p, b.p);
    a.next.push([b, d]);
    b.next.push([a, d]);
  };
  const firsts = paths.map((line) => {
    const at = n;
    for (let i = 1; i < line.length; i++)
      join(posts[at + i - 1], posts[at + i]);
    n += line.length;
    return at;
  });
  // Where one trail meets another.
  firsts.forEach((at, k) => {
    for (const end of [posts[at], posts[at + paths[k].length - 1]]) {
      let best = null;
      posts.forEach((q, j) => {
        if (j >= at && j < at + paths[k].length) return;
        const d = distance(q.p, end.p);
        if (d < 6 && (!best || d < best.d)) best = { d, q };
      });
      if (best) join(end, best.q);
    }
  });
}
const mountain = (p) => p[1] < -156;
// Where to step onto the trails from a given point.
function access(p, valid) {
  const list = posts
    .map((n) => ({ n, d: distance(n.p, p) }))
    .sort((a, b) => a.d - b.d);
  if (!mountain(p) && list[0].d > 14)
    return list
      .filter((q) => q.n.end && !mountain(q.n.p))
      .map((q) => ({ ...q, d: q.d * 1.2 }));
  return [
    list.slice(0, 40).find((q) => segment(valid, p, q.n.p, 0.065)) || list[0],
  ];
}
function along(from, to) {
  const spent = new Map(from.map(({ n, d }) => [n, d])),
    parents = new Map(),
    goals = new Map(to.map(({ n, d }) => [n, d])),
    edge = new Set(spent.keys()),
    done = new Set();
  let best = null;
  while (edge.size) {
    let n = null;
    for (const q of edge) if (!n || spent.get(q) < spent.get(n)) n = q;
    edge.delete(n);
    done.add(n);
    const g = spent.get(n);
    if (best && g >= best.g) break;
    if (goals.has(n) && (!best || g + goals.get(n) < best.g))
      best = { n, g: g + goals.get(n) };
    for (const [q, d] of n.next)
      if (!done.has(q) && g + d < (spent.get(q) ?? Infinity)) {
        spent.set(q, g + d);
        parents.set(q, n);
        edge.add(q);
      }
  }
  if (!best) return null;
  const line = [];
  for (let n = best.n; n; n = parents.get(n)) line.unshift(n.p);
  return { line, length: best.g };
}
// Drop points that lie on a nearly straight stretch of tread.
function straighten(line, valid) {
  const out = [line[0]];
  for (let i = 0; i < line.length - 1;) {
    let j = i + 1;
    while (j + 1 < line.length && j - i < 12) {
      const a = line[i],
        b = line[j + 1],
        l = distance(a, b) || 1;
      const off = line
        .slice(i + 1, j + 1)
        .some(
          (q) =>
            Math.abs(
              (b[0] - a[0]) * (a[1] - q[1]) - (a[0] - q[0]) * (b[1] - a[1]),
            ) /
              l >
            0.22,
        );
      if (off || !segment(valid, a, b)) break;
      j++;
    }
    out.push(line[(i = j)]);
  }
  return out;
}
export function route(start, end, find = afoot, valid = free) {
  if (
    (!mountain(start) && !mountain(end)) ||
    (distance(start, end) < 12 && segment(valid, start, end, 0.065))
  )
    return find(start, end);
  const way = along(access(start, valid), access(end, valid));
  if (!way) return [];
  const line = straighten(way.line, valid),
    last = line.at(-1),
    goal = end.slice(0, 2);
  const before = distance(start, line[0]) > 0.05 ? find(start, line[0]) : [];
  if (!before.length && distance(start, line[0]) > 0.05) return [];
  const after = distance(last, goal) > 0.05 ? find(last, goal) : [];
  return [...before, ...line.slice(1), ...after];
}
// A patch of good ground with no way out of it. Finding that from the inside
// takes a moment; finding it from outside means searching the whole valley.
function pocket([x, z], start, most = 600) {
  const u = Math.round(x),
    v = Math.round(z),
    seen = new Set([key(u + 2000, v + 2000)]),
    edge = [[u, v]];
  while (edge.length) {
    const p = edge.pop();
    if (seen.size > most || distance(p, start) < 3) return false;
    for (const [i, j] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const q = [p[0] + i, p[1] + j],
        k = key(q[0] + 2000, q[1] + 2000);
      if (seen.has(k) || !segment(bridle, p, q)) continue;
      seen.add(k);
      edge.push(q);
    }
  }
  return true;
}
// The same on horseback, or nothing where a horse cannot go.
export function rideway(start, end) {
  if (!bridle(end) || pocket(end, start)) return [];
  const way = route(start, end, ahorse, bridle);
  let from = start;
  for (const p of way) {
    if (!segment((q) => bridle(q) || distance(q, start) < 1.5, from, p))
      return [];
    from = p;
  }
  return way;
}
// Out where there are no paths you pick your own way between the trees, round
// the lake if need be, keeping to the easier slopes and then to the lanes.
const pace = ([x, z]) => 1 + 2.5 * slope(x, z) ** 2;
const afield = navigation(
  free,
  6,
  [reach.west, reach.east, reach.north, reach.south],
  pace,
  30000,
);
export function wayfind(start, end) {
  const town = firm(start) && firm(end),
    known = town ? route(start, end) : [];
  if (known.length || town) return known;
  const goal = end.slice(0, 2);
  if (distance(start, goal) < 60 && clear(start, goal, 0.065)) return [goal];
  const line = afield(start, goal);
  if (!firm(goal)) return line;
  // Once back among the lanes, follow them.
  for (let i = 0; i < line.length; i++)
    if (firm(line[i]) && !mountain(line[i])) {
      const rest = route(line[i], goal);
      if (rest.length) return [...line.slice(0, i + 1), ...rest];
    }
  return line;
}
// Walking distance in meters, close enough for planning a day.
export const trek = (a, b) =>
  mountain(a) || mountain(b)
    ? (along(access(a, free), access(b, free))?.length ?? Infinity)
    : distance(a, b) * 1.25;
