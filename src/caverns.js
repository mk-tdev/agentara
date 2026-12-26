// The cave behind Silver Falls: chambers, passages, and what stands in them.
// Meters, in the room's own coordinates, with the way in at the south end.
// Walking, the walls, the roof and the camera all read the same shapes.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
  mix = (a, b, k) => a + (b - a) * k,
  smooth = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
export const size = { w: 74, d: 74 };
export const chambers = [
  {
    key: "glow",
    name: "the Glowing Pool",
    x: 0,
    z: 29.6,
    rx: 6.9,
    rz: 6.3,
    y: 0,
    h: 5,
  },
  {
    key: "columns",
    name: "the Hall of Columns",
    x: -15,
    z: 9,
    rx: 10.5,
    rz: 9,
    y: -1.6,
    h: 11,
  },
  {
    key: "crystals",
    name: "the Crystal Chamber",
    x: -25,
    z: -17,
    rx: 6.6,
    rz: 7,
    y: -3.2,
    h: 6.5,
  },
  {
    key: "lake",
    name: "the Underground Lake",
    x: 5,
    z: -15,
    rx: 13,
    rz: 10.5,
    y: -5,
    h: 9.5,
  },
  {
    key: "paintings",
    name: "the Painted Gallery",
    x: 23,
    z: 7,
    rx: 5.4,
    rz: 9,
    y: -2,
    h: 5.2,
  },
  {
    key: "skylight",
    name: "the Skylight",
    x: 25,
    z: -28,
    rx: 5.2,
    rz: 5.2,
    y: -3.4,
    h: 8,
  },
];
// [from, to] with a radius at each end: [x, floor, z, radius].
export const passages = [
  [
    [0, 0, 32, 1.8],
    [0, 0, 38, 1.7],
  ],
  [
    [-4.6, 0, 27, 1.7],
    [-8.4, -0.7, 21.5, 1.35],
    [-11, -1.4, 15, 1.8],
  ],
  [
    [4.8, 0, 27.4, 1.5],
    [11, -0.6, 23, 1.05],
    [16.5, -1.2, 21.4, 1.1],
    [21.4, -1.9, 14, 1.6],
  ],
  [
    [-20, -1.7, 2.5, 1.6],
    [-25.6, -2.4, -3.6, 1.15],
    [-25, -3.1, -11.5, 1.6],
  ],
  [
    [-9.6, -1.7, 3, 1.8],
    [-6.6, -3, -2.4, 1.5],
    [-2, -4.8, -8, 2],
  ],
  [
    [22, -2.1, 0, 1.6],
    [20.4, -3.2, -5, 1.3],
    [14.4, -4.8, -9.6, 1.9],
  ],
  [
    [-21, -3.2, -20.6, 1.5],
    [-14.6, -4, -26.4, 0.95],
    [-7.4, -4.8, -23.6, 1.2],
    [-1.5, -5, -20.6, 1.8],
  ],
  [
    [12.6, -5, -21.4, 1.8],
    [18.4, -4, -26, 1.4],
    [22, -3.4, -27.4, 1.8],
  ],
];
// Up through the roof of the last chamber, to daylight.
export const shaft = { x: 26.4, z: -29.2, r: 1.75, top: 24 };
export const ladder = [27, -30.9];
// Where the shaft comes out on the mountain, and where you stand up there.
export const hatch = [56.8, -258.9];
export const pond = { x: 0.4, z: 27.3, w: 7, d: 4.6 };
export const lake = { x: 6, z: -15, rx: 8.6, rz: 6.6, y: -5.12 };
// Stones across it, from bank to bank.
export const stones = Array.from({ length: 13 }, (_, i) => [
  mix(-3.2, 15.2, i / 12),
  -15 + Math.sin(i * 0.9) * 0.34,
]);
// Columns from floor to roof, and stumps on the floor: [x, z, radius, tall].
export const pillars = [
  [-15.6, 9.6, 0.85, 1],
  [-19.8, 11.6, 0.55, 1],
  [-10.6, 6.2, 0.62, 1],
  [-18.6, 5.2, 0.7, 1],
  [-12.6, 13, 0.42, 1],
  [-22.2, 8.2, 0.4, 1],
  [-16.4, 14.2, 0.45, 0],
  [-8.4, 10.2, 0.5, 0],
  [-14, 4, 0.36, 0],
  [-21, 14, 0.4, 0],
  [-13, 9, 0.3, 0],
  [-5.6, 31.8, 0.55, 0],
  [5.6, 32.2, 0.6, 0],
  [-2.8, -22, 0.55, 0],
  [15.8, -14.6, 0.5, 0],
  [1.4, -6.6, 0.45, 0],
  [20.6, -31, 0.5, 0],
];
export const crystals = [
  [-29.4, -16, 1.15],
  [-27.6, -21.2, 0.95],
  [-21.6, -13.4, 0.7],
  [-25.2, -17.6, 0.8],
];
// Lamps the first explorers left behind, still burning.
export const lamps = [
  [-9.6, 19.4],
  [-17.6, 1.4],
  [18.4, 19],
  [-3.4, -10.4],
  [13.4, -22.2],
  [-21.6, -20.4],
];
const legs = passages.flatMap((p, k) =>
  p.slice(1).map((b, i) => ({ a: p[i], b, k })),
);
// Every shape near a point: how far in, its floor and how high it is.
function shapes(x, z, visit) {
  for (const c of chambers) {
    const u = (x - c.x) / c.rx,
      v = (z - c.z) / c.rz,
      q = Math.hypot(u, v);
    if (q < 1.7) visit(q, Math.min(c.rx, c.rz), c.y, c.h);
  }
  for (const { a, b } of legs) {
    const dx = b[0] - a[0],
      dz = b[2] - a[2],
      k = clamp(
        ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz),
        0,
        1,
      ),
      r = mix(a[3], b[3], k),
      q = Math.hypot(x - a[0] - dx * k, z - a[2] - dz * k) / r;
    if (q < 3) visit(q, r, mix(a[1], b[1], k), clamp(r * 1.55, 1.95, 3), true);
  }
}
// Meters to the nearest wall at floor level. Negative inside the rock.
export function within(x, z) {
  let best = -9;
  shapes(x, z, (q, r) => (best = Math.max(best, (1 - q) * r)));
  return best;
}
export function floorAt(x, z) {
  let sum = 0,
    total = 0;
  shapes(x, z, (q, r, y) => {
    const w = Math.exp((1 - q) * r * 2.2);
    sum += w * y;
    total += w;
  });
  return total ? sum / total : 0;
}
// What stands over one spot, so that a whole column of air can be read at once.
export function over(x, z) {
  const list = [];
  shapes(x, z, (...s) => list.push(s));
  return list;
}
// How far into open air a point is. Zero on the rock itself.
export function air(x, y, z, list = over(x, z)) {
  let best = -9,
    sum = 0;
  for (const [q, r, base, h] of list) {
    const v = (y - base) / h,
      a = (1 - Math.sqrt(q ** 2.4 + Math.abs(v) ** 2.4)) * Math.min(r, h);
    if (a > -4) sum += Math.exp(a * 4);
    best = Math.max(best, a);
  }
  if (sum) best = Math.log(sum) / 4;
  if (y > 0) {
    const s = shaft.r - Math.hypot(x - shaft.x, z - shaft.z);
    best = Math.max(best, Math.min(s, shaft.top - y));
  }
  return best;
}
// The bottom, which dips under the pool and the lake.
export function bedAt(x, z) {
  const p = Math.hypot(
      (x - pond.x) / (pond.w / 2 + 0.2),
      (z - pond.z) / (pond.d / 2 + 0.2),
    ),
    l = Math.hypot(
      (x - lake.x) / (lake.rx + 0.3),
      (z - lake.z) / (lake.rz + 0.3),
    );
  return (
    floorAt(x, z) - 1.5 * smooth(1.05, 0.55, p) - 2.6 * smooth(1.04, 0.5, l)
  );
}
// Height of the roof over a spot, found by feeling upward.
export function roofAt(x, z) {
  const list = over(x, z);
  let y = floorAt(x, z) + 0.6;
  while (y < 13 && air(x, y, z, list) > 0.02) y += 0.12;
  return y;
}
const wetIn = (x, z, r) =>
  ((x - lake.x) / (lake.rx + r)) ** 2 + ((z - lake.z) / (lake.rz + r)) ** 2 <
    1 &&
  !(
    x > -3.6 &&
    x < 15.6 &&
    Math.abs(z - lake.z - Math.sin(((x + 3.2) / 18.4) * 10.8) * 0.34) < 0.95 - r
  );
export function open([x, z], pad = 0) {
  const r = 0.3 + pad;
  if (!Number.isFinite(x + z) || within(x, z) < r + 0.25) return false;
  if (z > size.d / 2 - r) return false;
  if (
    Math.abs(x - pond.x) < pond.w / 2 + r &&
    Math.abs(z - pond.z) < pond.d / 2 + r &&
    ((x - pond.x) / (pond.w / 2 + r)) ** 2 +
      ((z - pond.z) / (pond.d / 2 + r)) ** 2 <
      1
  )
    return false;
  if (wetIn(x, z, r - 0.2)) return false;
  for (const [u, v, s] of pillars)
    if (Math.hypot(u - x, v - z) < s + r) return false;
  for (const [u, v, s] of crystals)
    if (Math.hypot(u - x, v - z) < s + r) return false;
  return true;
}
// Which chamber somebody is standing in, if it is one worth naming.
export const chamberAt = ([x, z]) =>
  chambers.find((c) => ((x - c.x) / c.rx) ** 2 + ((z - c.z) / c.rz) ** 2 < 0.7);
// Daylight reaches in from the falls and down the shaft, and no further.
export const daylit = ([x, z]) =>
  Math.max(
    smooth(16, 7, Math.hypot(x, z - 37)),
    smooth(9, 3, Math.hypot(x - shaft.x, z - shaft.z)),
  );
export const ladderNear = (me) =>
  me.room === "cave" &&
  !me.at &&
  Math.hypot(me.pos[0] - ladder[0], me.pos[1] - ladder[1]) < 2.4;
export const hatchNear = (me) =>
  !me.room &&
  !me.at &&
  Math.hypot(me.pos[0] - hatch[0], me.pos[1] - hatch[1]) < 2.8;
// The mouth in the cliff and the hole on the ledge, in the valley's own
// coordinates, and the shader that cuts the terrain away over them.
export const den = { x: 50, y: 86.5, z: -225.2, w: 1.5, h: 2.75 },
  well = { x: hatch[0], z: hatch[1] - 1.6, r: 0.95 };
// Walking into the dark is how you go in.
export const inMouth = ([x, z]) =>
  z < den.z && z > den.z - 3 && Math.abs(x - den.x) < den.w + 0.15;
export const entering = (pos, angle) => inMouth(pos) && Math.cos(angle) < -0.2;
const n = (v) => v.toFixed(3);
export const cutGLSL = `
if(vW.z<${n(den.z)}&&vW.z>${n(den.z - 5)}&&vW.y>${n(den.y - 0.3)}){
 vec2 a=vec2(abs(vW.x-${n(den.x)})/${n(den.w)},max(vW.y-${n(den.y)},0.)/${n(den.h)});
 if(pow(a.x,2.6)+pow(a.y,2.6)<1.)discard;}
if(vW.y>120.&&distance(vW.xz,vec2(${n(well.x)},${n(well.z)}))<${n(well.r)})discard;`;
// And walking back out toward the falls is how you leave.
export const leaving = ([x, z], angle) =>
  z > size.d / 2 - 1.05 && Math.abs(x) < 1.8 && Math.cos(angle) > 0.4;
