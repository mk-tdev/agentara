import {
  bounds,
  bridges,
  canal,
  coast,
  blocks,
  grove,
  parked,
  umbrellas,
  piers,
  dunes,
  lots,
  publicSpots,
} from "./town.js";
import { profiles, visitorId } from "./residents.js";
export { profiles, visitorId };
export const cafe = [-9, -2, 0.58],
  restaurant = [10, -5.6, -0.51],
  cinema = [0.7, -8, 0];
export const fountain = [-1, 0.3];
export const local = ([x, z, a], u, v) => [
  x + u * Math.cos(a) + v * Math.sin(a),
  z - u * Math.sin(a) + v * Math.cos(a),
];
export const tables = [
  [-2.53, 1.9],
  [2.45, 2.2],
]
  .map((p) => local(cafe, ...p))
  .concat(
    [
      [-2.35, 2],
      [2.35, 2],
    ].map((p) => local(restaurant, ...p)),
  );
export const trees = [
  [-4.6, -4.6],
  [5, -5.2],
  [-9, 6.4],
  [-4.7, 9.8],
  [12, -7.8],
];
export const pots = [
  [-3, 1.7],
  [0.9, 1.9],
  [-9.5, 4.2],
  [4.7, 4.7],
  [3.56, 5.83],
  [-7.2, 7.9],
  [-6.8, 8.4],
  [-4.6, -1.8],
];
export const spots = {
  coffee: [...local(cafe, 0, 1.48), "Cove Coffee"],
  cinema: [0.8, -6.5, "the cinema"],
  flowers: [-3.9, 2.1, "the flower beds"],
  water: [-0.8, 3.2, "the fountain"],
  sea: [4.1, 3.1, "the seafront"],
  walk: [0.1, 7.2, "the promenade"],
  market: [-2.8, -5.7, "Market Lane"],
  lunch: [...local(restaurant, 0, 1.48), "Blue Marlin"],
  plaza: [2.3, -0.5, "Fountain Square"],
  home: [-7.4, 5.8, "Olive Lane"],
  ...lots,
  ...publicSpots,
};
export const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const discs = [
  [...fountain, 2.15],
  ...tables.map((p) => [...p, 1.24]),
  ...trees.filter(([, z]) => z < 5).map((p) => [...p, 0.9]),
  ...pots.map((p) => [...p, 0.75]),
  [2.55, 6, 1.05],
  ...grove.map((p) => [...p, 0.56]),
  ...umbrellas.map((p) => [...p, 0.55]),
  [-16, 29, 2.35],
  [-1, -56, 1.8],
];
export const first = (i) => profiles[i]?.name.split(" ")[0] || "You";
export const money = (c) => "$" + (c / 100).toFixed(2);
export const clock = (t) =>
  (Math.floor(t / 60) % 12 || 12) +
  ":" +
  String(Math.floor(t % 60)).padStart(2, "0") +
  (Math.floor(t / 60) % 24 >= 12 ? " PM" : " AM");
// Index nearby footprints once. Both collision checks and navigation use this geometry.
const cells = new Map();
const bucket = (x, z) => Math.floor(x / 5) * 100 + Math.floor(z / 5);
function addShape(x, z, r, inside) {
  for (let u = Math.floor((x - r) / 5); u <= Math.floor((x + r) / 5); u++)
    for (let v = Math.floor((z - r) / 5); v <= Math.floor((z + r) / 5); v++) {
      const k = u * 100 + v;
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k).push(inside);
    }
}
for (const [a, b, r] of discs)
  addShape(
    a,
    b,
    r,
    (x, z, pad) => (a - x) ** 2 + (b - z) ** 2 < (r + pad) ** 2,
  );
function rect(x, z, w, d, a = 0) {
  const c = Math.cos(a),
    s = Math.sin(a);
  addShape(
    x,
    z,
    Math.hypot(w, d) / 2 + 1,
    (u, v, pad) =>
      Math.abs((u - x) * c - (v - z) * s) < w / 2 + 0.36 + pad &&
      Math.abs((u - x) * s + (v - z) * c) < d / 2 + 0.36 + pad,
  );
}
for (const { x, z, w, d, kind } of blocks) {
  rect(x, z, w, d);
  if (kind === "home")
    for (const side of [-1, 1])
      rect(x + side * 2.06, z + d / 2 + 0.71, 2.11, 1.02);
}
for (const b of [cafe, restaurant, cinema]) {
  rect(
    ...local(b, 0, 0.29),
    b === cinema ? 3.49 : 7.55,
    b === cinema ? 0.84 : 0.44,
    b[2],
  );
}

for (const [x, z, a] of parked) rect(x, z, a ? 1.55 : 3.4, a ? 3.4 : 1.55);
for (const b of [cafe, restaurant, cinema, [-12.6, 6, 1.2]])
  rect(...local(b, 0, -3), 8, 6, b[2]);
addShape(
  -60,
  -7,
  5,
  (x, z, pad) =>
    ((x + 60) / (4.4 + pad)) ** 2 + ((z + 7) / (3.2 + pad)) ** 2 < 1,
);
export function free([x, z], pad = 0) {
  if (
    !Number.isFinite(x + z) ||
    x < bounds.west + 0.4 + pad ||
    z < bounds.north + 0.4 + pad
  )
    return false;
  if (z > 35.6 - pad)
    return piers.some(
      ([u, w, l]) =>
        Math.abs(x - u) < w / 2 - 0.25 - pad && z < 36 + l - 0.4 - pad,
    );
  if (
    Math.abs(x - canal) < 3.35 + pad &&
    !bridges.some((b) => Math.abs(z - b) < 2.5 - pad)
  )
    return false;
  const distance = (x - coast(z)) * 0.83845;
  if (distance > -0.62 - pad) {
    const along = -0.545 * (x - 8.85) + z * 0.83845;
    if (
      !dunes.some(
        ([v, w, d]) =>
          ((along - v) / (w - 0.32 - pad)) ** 2 +
            (distance / (d - 0.32 - pad)) ** 2 <
          1,
      )
    )
      return false;
  }
  const items = cells.get(bucket(x, z));
  return !items || !items.some((blocked) => blocked(x, z, pad));
}
export function clear(a, b, pad = 0) {
  return segment(free, a, b, pad);
}
export function segment(valid, a, b, pad = 0) {
  const n = Math.ceil(distance(a, b) / 0.055);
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
// A* over an eight-way half-meter grid. Cache walkable neighbors across agents.
export function navigation(valid, step = 0.5, bounds = [-70, 50, -63, 48]) {
  const free = valid;
  const clear = (a, b, pad) => segment(valid, a, b, pad);
  const grid = new Map();
  const code = (x, z) => Math.round(x / step) * 512 + Math.round(z / step);
  function node(key) {
    if (!grid.has(key)) {
      const x = Math.round(key / 512),
        p = [x * step, (key - x * 512) * step];
      grid.set(key, free(p, 0.07) ? { p, key } : null);
    }
    return grid.get(key);
  }
  function nearest([x, z]) {
    z = Math.max(bounds[2], Math.min(bounds[3], z));
    x = Math.max(bounds[0], Math.min(bounds[1], x));
    const key = code(x, z);
    for (let r = 0; r < 100; r++) {
      let best,
        d = Infinity;
      for (let j = -r; j <= r; j++)
        for (const off of [
          r * 512 + j,
          -r * 512 + j,
          j * 512 + r,
          j * 512 - r,
        ]) {
          const a = node(key + off);
          if (a) {
            const delta = distance([x, z], a.p);
            if (delta < d && (!free([x, z]) || clear([x, z], a.p, 0))) {
              best = a;
              d = delta;
            }
          }
        }
      if (best) return best;
      if (r === 3 && free([x, z])) break;
    }
  }
  function neighbors(n) {
    return (n.links ??= [1, -1, 512, -512, 511, 513, -511, -513]
      .map((offset) => node(n.key + offset))
      .filter((o) => o && clear(n.p, o.p, 0.065)));
  }
  return function route(start, end) {
    const goal = end.slice(0, 2);
    if (distance(start, goal) < 170 && clear(start, goal, 0.065)) return [goal];
    const a = nearest(start),
      b = nearest(goal);
    if (!a || !b) return [];
    const parents = new Map([[a, null]]),
      cost = new Map([[a, 0]]),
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
      for (const next of neighbors(n)) {
        const g = cost.get(n) + distance(n.p, next.p);
        if (g >= (cost.get(next) ?? Infinity)) continue;
        cost.set(next, g);
        parents.set(next, n);
        push(next, g + distance(b.p, next.p) * 1.12);
      }
    }
    if (!parents.has(b)) return [];
    const reverse = [];
    if (distance(b.p, goal) < 3 && clear(b.p, goal, 0.065)) reverse.push(goal);
    for (let n = b; n; n = parents.get(n)) reverse.push(n.p);
    let from = start;
    const path = [];
    while (reverse.length) {
      let j = reverse.length - 1;
      while (j > 0 && clear(from, reverse[j - 1], 0.065)) j--;
      from = reverse[j];
      path.push(from);
      reverse.length = j;
    }
    return path;
  };
}
export const route = navigation(free);
