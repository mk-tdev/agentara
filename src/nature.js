// Trees, boulders and garden fences that people have to walk around.
// Everything is placed from a fixed seed, so server and client agree.
import {
  bounds,
  foothill,
  hut,
  summitCross,
  blocks,
  roads,
  piers,
  pasture,
  pitch,
  allotment,
  bandstand,
  flats,
  plaza,
  publicSpots,
  benches,
  lamps,
  local,
  inland,
  shore,
  linden,
  stream,
  cafeTables,
  cabins,
  footpath,
  spur,
  hammock,
  telescope,
  isle,
  trestles,
  sledRun,
  bonfire,
  longTable,
  rail,
  porch,
  rows,
  pool,
  field,
  cable,
  bikeRack,
  hawkers,
  stables,
} from "./town.js";
import {
  height,
  slope,
  roadAt,
  blockAt,
  streamAt,
  fbm,
  smooth,
  openLater,
} from "./terrain.js";
// The mountain is planted separately, so the town below never changes.
const north = foothill;
export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const inside = (r, x, z, m) =>
  Math.abs(x - r.x) < r.w / 2 + m && Math.abs(z - r.z) < r.d / 2 + m;
const spotsList = [
  ...Object.values(publicSpots),
  ...blocks.map((b) => local([b.x, b.z, b.a], 0, b.d / 2 + 1.7)),
];
// Is this ground free for planting something with the given clearance?
export function open(x, z, m) {
  return (
    inland(x, z) > 2.5 + m &&
    roadAt(x, z).d > m + 0.5 &&
    blockAt(x, z) > m + 1.2 &&
    streamAt(x, z).d > 3.4 + m &&
    !inside(plaza, x, z, 3) &&
    !inside(pasture, x, z, 0.5 + m) &&
    !inside(pitch, x, z, 1 + m) &&
    !inside(allotment, x, z, 1 + m) &&
    Math.hypot(x - bandstand.x, z - bandstand.z) > bandstand.r + 1 + m &&
    !(x > -102 && x < -87 && z > 3 && z < 18) &&
    spotsList.every((p) => Math.hypot(p[0] - x, p[1] - z) > 2 + m) &&
    benches.every((p) => Math.hypot(p[0] - x, p[1] - z) > 1.2 + m) &&
    lamps.every((p) => Math.hypot(p[0] - x, p[1] - z) > 1 + m)
  );
}
// 0 in open meadow, 1 in thick forest.
export function forest(x, z) {
  const d = inland(x, z),
    n = fbm(x * 0.018 + 9, z * 0.018 - 4, 3);
  let f = smooth(100, 150, d + (n - 0.5) * 70);
  f = Math.max(
    f,
    smooth(138, 175, Math.abs(x) + (n - 0.5) * 50) * smooth(4, 22, d),
  );
  for (const q of flats) f *= smooth(7, 15, Math.hypot(x - q.x, z - q.z));
  f *= smooth(4, 20, Math.hypot((x - pasture.x) / 1.4, z - pasture.z) - 14);
  return f * (0.45 + 0.75 * n);
}
// kind, x, z, scale, turn
export const trees = [];
const taken = new Map();
function room(x, z, gap) {
  const u = Math.floor(x / 6),
    v = Math.floor(z / 6);
  for (let i = -1; i < 2; i++)
    for (let j = -1; j < 2; j++)
      for (const t of taken.get((u + i) * 4096 + v + j) || [])
        if (Math.hypot(t[1] - x, t[2] - z) < gap) return false;
  return true;
}
function plant(kind, x, z, s, r) {
  const t = [kind, x, z, s, r],
    k = Math.floor(x / 6) * 4096 + Math.floor(z / 6);
  if (!taken.has(k)) taken.set(k, []);
  taken.get(k).push(t);
  trees.push(t);
}
const rand = random(7);
plant("oak", linden[0], linden[1], 1.25, 1);
// The orchard, in slightly imperfect rows.
for (let i = 0; i < 6; i++)
  for (let j = 0; j < 4; j++) {
    const x = 64 + i * 6 + rand(),
      z = -74 + j * 6.4 + rand();
    if (open(x, z, 0.6)) plant("apple", x, z, 0.8 + rand() * 0.3, rand() * 6);
  }
// Garden trees, two or so to each home.
for (const b of blocks)
  if (b.kind === "home")
    for (const [u, v] of [
      [-0.5, -0.5],
      [0.5, -0.5],
      [0.5, 0.5],
    ]) {
      if (rand() < 0.3) continue;
      const [x, z] = local(
        [b.x, b.z, b.a],
        u * (b.w + 5) + rand(),
        v * (b.d + 6) + rand(),
      );
      if (open(x, z, 0.5) && room(x, z, 4.5))
        plant(
          ["birch", "apple", "oak", "birch"][Math.floor(rand() * 4)],
          x,
          z,
          0.62 + rand() * 0.28,
          rand() * 6,
        );
    }
// Shade trees along the promenade.
for (let x = -114; x < 112; x += 11.5) {
  const z = shore(x) - 12.4 + rand();
  if (open(x, z, 0.7) && room(x, z, 6))
    plant(
      rand() < 0.6 ? "birch" : "oak",
      x,
      z,
      0.85 + rand() * 0.3,
      rand() * 6,
    );
}
// Then let the park fill in loosely and the forest thicken uphill.
for (let i = 0; i < 9000; i++) {
  const x = bounds.west - 6 + rand() * (bounds.east - bounds.west + 12),
    z = north - 6 + rand() * 262,
    f = forest(x, z),
    park = x > -112 && x < -30 && z > 6 && z < 40 ? 0.035 : 0.006;
  if (rand() > f + park) continue;
  const wild = f > 0.12;
  if (!room(x, z, wild ? 3.1 : 7) || !open(x, z, wild ? 0.8 : 1.2)) continue;
  plant(
    wild
      ? rand() < 0.76
        ? "pine"
        : rand() < 0.5
          ? "spruce"
          : "birch"
      : rand() < 0.5
        ? "oak"
        : "birch",
    x,
    z,
    (wild ? 0.7 : 0.8) + rand() * 0.55,
    rand() * 6,
  );
}
export const boulders = [];
for (let i = 0; i < 420; i++) {
  const x = bounds.west + rand() * 304,
    z = north + rand() * 250,
    s = 0.35 + rand() ** 3 * 1.7;
  if (rand() > 0.16 + forest(x, z) || !open(x, z, s) || !room(x, z, 1.6 + s))
    continue;
  boulders.push([x, z, s, rand() * 6]);
}
for (let i = 4; i < stream.length; i += 3) {
  const side = rand() < 0.5 ? -1 : 1,
    p = stream[i],
    x = p[0] + side * (2.3 + rand() * 1.3),
    z = p[1] + rand() * 2;
  if (
    z > north &&
    inland(x, z) > 3 &&
    roadAt(x, z).d > 1.6 &&
    blockAt(x, z) > 2
  )
    boulders.push([x, z, 0.3 + rand() * 0.55, rand() * 6]);
}
const wild = random(23);
for (let i = 0; i < 9000; i++) {
  const x = bounds.west - 6 + wild() * (bounds.east - bounds.west + 12),
    z = bounds.north - 6 + wild() * (north - bounds.north),
    s = 0.7 + wild() * 0.6,
    pick = wild(),
    turn = wild() * 6;
  // Thinning toward the tree line, which wanders like the snow above it.
  const y = height(x, z),
    line = 176 + fbm(x * 0.01, z * 0.01, 2) * 60;
  if (wild() > forest(x, z) * (1 - 0.75 * smooth(line - 90, line, y))) continue;
  if (y > line || !room(x, z, 3.2) || !open(x, z, 1.1) || slope(x, z) > 1.15)
    continue;
  plant(
    y < 90 && pick < 0.08 ? "birch" : pick < 0.6 ? "pine" : "spruce",
    x,
    z,
    s * (1 - 0.35 * smooth(line - 70, line, y)),
    turn,
  );
}
for (let i = 0; i < 700; i++) {
  const x = bounds.west + wild() * 304,
    z = bounds.north + wild() * (north - bounds.north),
    s = 0.3 + wild() ** 3 * 1.9,
    turn = wild() * 6;
  if (
    slope(x, z) > 1.3 ||
    !open(x, z, s + 0.3) ||
    !room(x, z, 1.6 + s) ||
    Math.hypot(x - hut.x, z - hut.z) < 8 + s ||
    Math.hypot(x - summitCross[0], z - summitCross[1]) < 2 + s
  )
    continue;
  boulders.push([x, z, s, turn]);
}
// Later sites are cleared after planting, so nothing else has to move.
const sites = [
  ...cabins.map((b) => [b.x, b.z, Math.hypot(b.w, b.d) / 2 + 2.6]),
  ...cabins.map((b) => [b.x, b.z + b.d / 2 + 2, 2.6]),
  ...[...footpath, ...spur].map(([x, z]) => [x, z, 1.7]),
  [hammock.x, hammock.z, 4],
  [...telescope, 1.6],
  ...trestles.map(([x, z]) => [x, z, 2.2]),
  ...Array.from({ length: 24 }, (_, i) => [
    sledRun.from[0] + ((sledRun.to[0] - sledRun.from[0]) * i) / 22,
    sledRun.from[1] + ((sledRun.to[1] - sledRun.from[1]) * i) / 22,
    3,
  ]),
  [bonfire.x, bonfire.z, 7.5],
  [longTable.x - 2.5, longTable.z, 4],
  [longTable.x + 2.5, longTable.z, 4],
  [...rail, 4],
  [porch.bench[0], porch.bench[1], 2.4],
  [rows.x - 2.5, rows.z + 2, 4],
  [rows.x + 2.5, rows.z + 2, 4],
  [pool.x, pool.z, 8],
  [pool.x + 5, pool.z + 7, 6],
  ...roads.spring.line.map(([x, z]) => [x, z, 2]),
  [field.x, field.z, 11],
  [bikeRack[0], bikeRack[1], 2],
  [stables.x + 1.5, stables.z, 7],
  // Church Street keeps its view of the water.
  [1, 41, 5],
  [1, 48, 5],
  ...hawkers.map(([x, z]) => [x + Math.sign(x) * 1.2, z, 3.4]),
  [...cable.from, 7],
  [...cable.to, 6],
  // The cabins need a lane through the lower woods.
  ...Array.from({ length: 34 }, (_, i) => [
    cable.from[0] + ((cable.to[0] - cable.from[0]) * i) / 100,
    cable.from[1] + ((cable.to[1] - cable.from[1]) * i) / 100,
    i < 12 ? 5.2 : 3.6,
  ]),
];
for (const list of [trees, boulders])
  for (let i = list.length - 1; i >= 0; i--) {
    const [x, z] = list === trees ? list[i].slice(1) : list[i];
    // The telescope looks down on the town, so its line of sight is kept open.
    const dx = x - telescope[0],
      dz = z - telescope[1],
      view = Math.atan2(dx, dz) - Math.atan2(-telescope[0], -telescope[1]);
    if (
      sites.some(([u, v, r]) => Math.hypot(u - x, v - z) < r) ||
      (list === trees && Math.hypot(dx, dz) < 105 && Math.abs(view) < 0.13)
    )
      list.splice(i, 1);
  }
openLater();
// The island has one old oak and a few birches.
for (const [kind, u, v, s] of [
  ["oak", 1.8, -1.6, 1.15],
  ["birch", -4.6, -3.2, 0.8],
  ["birch", 5.4, 2.6, 0.72],
  ["pine", -1.6, -6, 0.62],
])
  trees.push([kind, isle.x + u, isle.z + v, s, u]);
for (const [u, v, s] of [
  [-7.4, 1.6, 1],
  [-6.6, 2.9, 0.6],
  [6.9, -3.4, 1.2],
  [2.4, 7.2, 0.8],
])
  boulders.push([isle.x + u, isle.z + v, s, v]);
// Palms and flowers came to the streets last of all, so nothing else moved.
export const shrubs = [];
const late = random(61),
  // Palms lean, and shrubs spread, so both keep clear of doors and views.
  fits = (x, z, m, gap) =>
    open(x, z, m) &&
    room(x, z, gap) &&
    sites.every(([u, v, r]) => Math.hypot(u - x, v - z) > r + m) &&
    shrubs.every((s) => Math.hypot(s[1] - x, s[2] - z) > 1.5 + m) &&
    boulders.every((s) => Math.hypot(s[0] - x, s[1] - z) > s[2] + m);
// Cars, vans and motorbikes pulled up on the verge: [kind, x, z, turn, paint].
export const parked = [];
const paints = [0xb9b2a0, 0xf2f1ea, 0x8e2b2f, 0x2f6fa8, 0x3c7a5a, 0xd8a436];
for (const [key, kind, start, side] of [
  ["main", "van", 28, 1],
  ["millWest", "car", 24, -1],
  ["millEast", "car", 26, 1],
  ["millWest", "bike", 34, 1],
  ["upperWest", "car", 24, -1],
  ["upperWest", "bike", 46, 1],
  ["upperWest", "van", 80, 1],
  ["upperEast", "car", 36, 1],
  ["upperEast", "bike", 58, -1],
  ["upperEast", "car", 76, -1],
  ["millWest", "car", 72, 1],
  ["millEast", "van", 62, -1],
  ["millEast", "bike", 40, -1],
  ["millWest", "bike", 100, -1],
  ["millEast", "car", 108, 1],
]) {
  const { line, width } = roads[key];
  for (let i = start; i < Math.min(start + 24, line.length - 4); i++) {
    const [p, q] = [line[i], line[i + 2]],
      l = Math.hypot(q[0] - p[0], q[1] - p[1]),
      [ux, uz] = [(q[0] - p[0]) / l, (q[1] - p[1]) / l],
      off = width / 2 + (kind === "bike" ? 1.5 : 1.95),
      at = (u) => [
        p[0] + uz * side * off + ux * u,
        p[1] - ux * side * off + uz * u,
      ],
      half = kind === "bike" ? 0.5 : 2;
    if (
      [-half, 0, half].every((u) =>
        fits(...at(u), kind === "bike" ? 0.7 : 1.1, 3),
      ) &&
      parked.every((c) => Math.hypot(c[1] - p[0], c[2] - p[1]) > 9)
    ) {
      parked.push([
        kind,
        ...at(0),
        Math.atan2(ux, uz) + (kind === "bike" ? 1.1 : side > 0 ? 0 : Math.PI),
        paints[parked.length % paints.length],
      ]);
      break;
    }
  }
}
for (const [kind, x, z] of parked)
  sites.push([x, z, kind === "bike" ? 1.4 : 2.9]);
for (const [key, step] of [
  ["promenade", 6],
  ["main", 5],
  ["millWest", 6],
  ["millEast", 6],
  ["upperWest", 7],
  ["upperEast", 7],
  ["park", 9],
]) {
  const { line, width } = roads[key];
  for (let i = 3; i < line.length - 3; i += step)
    for (const side of [-1, 1]) {
      const [p, q] = [line[i], line[i + 2]],
        l = Math.hypot(q[0] - p[0], q[1] - p[1]),
        off = width / 2 + 1.75 + late() * 2.6,
        x = p[0] + ((q[1] - p[1]) / l) * side * off + late() - 0.5,
        z = p[1] - ((q[0] - p[0]) / l) * side * off + late() - 0.5,
        pick = late(),
        size = late(),
        turn = late() * 6.28;
      if (pick < 0.34) {
        if (fits(x, z, 0.7, 5)) plant("palm", x, z, 0.72 + size * 0.5, turn);
      } else if (fits(x, z, 0.75, 2.2))
        shrubs.push([
          pick < 0.84 ? "bougainvillea" : "banana",
          x,
          z,
          0.75 + size * 0.45,
          turn,
          Math.floor((0.35 + 0.65 * late()) * (i % 3 ? 4 : 6)),
        ]);
    }
}
// A flowering corner for every garden.
for (const b of blocks)
  if (b.garden)
    for (const s of [-1, 1]) {
      const [x, z] = local(
          [b.x, b.z, b.a],
          s * (b.w / 2 + 1.7 + late()),
          b.d / 2 - 1 + late() * 2,
        ),
        kind = late() < 0.6 ? "bougainvillea" : "banana",
        size = 0.7 + late() * 0.4;
      if (fits(x, z, 0.6, 2))
        shrubs.push([kind, x, z, size, late() * 6, Math.floor(late() * 6)]);
    }
// And a loose row of palms behind the beach.
for (let x = -124; x < 114; x += 5.5) {
  const u = x + late() * 3,
    z = shore(u) - 11.6 - late() * 4;
  if (fits(u, z, 0.6, 4.4))
    plant("palm", u, z, 0.8 + late() * 0.45, late() * 6.28);
}
// Garden fences: [x, z, length, angle]. The gate lines up with the front door.
export const fences = [];
for (const b of blocks)
  if (b.garden)
    for (const s of [-1, 1]) {
      const half = b.w / 2 + 1.4,
        gate = 1.1,
        v = b.d / 2 + 3.9;
      const [x, z] = local([b.x, b.z, b.a], (s * (half + gate)) / 2, v);
      if (roadAt(x, z).d > 0.5) fences.push([x, z, half - gate, b.a]);
    }
for (const [u, v, a] of [
  [0, -0.5, 0],
  [0, 0.5, 0],
])
  fences.push([
    pasture.x + u * pasture.w,
    pasture.z + v * pasture.d,
    pasture.w,
    a,
    "rail",
  ]);
// A gateway stands open on the town side, and another on the far side.
for (const u of [-0.5, 0.5])
  for (const v of [-1, 1]) {
    const l = (pasture.d - pasture.gate) / 2;
    fences.push([
      pasture.x + u * pasture.w,
      pasture.z + (v * (pasture.gate + l)) / 2,
      l,
      Math.PI / 2,
      "rail",
    ]);
  }
export { cafeTables };

// The woods beyond the town: up the slopes and all the way round the lake.
// Nobody lives there, so they are only planted once somebody asks.
let beyond = null;
export function woods() {
  if (beyond) return beyond;
  beyond = [];
  const r = random(99);
  for (let i = 0; i < 60000 && trees.length + beyond.length < 21000; i++) {
    const x = (r() - 0.5) * 1700,
      z = -640 + r() * 1750;
    if (
      x > bounds.west - 5 &&
      x < bounds.east + 5 &&
      z > bounds.north - 5 &&
      z < bounds.south + 20
    )
      continue;
    const d = inland(x, z);
    if (d < 5) continue;
    const y = height(x, z);
    if (y > 176 + fbm(x * 0.01, z * 0.01, 2) * 60 || slope(x, z) > 1.15)
      continue;
    if (
      r() >
      smooth(4, 60, d) * (0.25 + 1.1 * fbm(x * 0.012 + 5, z * 0.012, 3))
    )
      continue;
    const kind = r() < 0.6 ? "pine" : "spruce",
      size = 0.75 + r() * 0.6;
    beyond.push([kind, x, z, size, r() * 6]);
  }
  return beyond;
}
