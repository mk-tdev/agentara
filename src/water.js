// Where boats can go, shared by the server and the browser.
import { crewed } from "./crowd.js";
import { lake, shore, cove } from "./town.js";
import { course } from "./almanac.js";
import { height } from "./terrain.js";
import { pierAt, free, distance, ice, onRink } from "./map.js";
import { landing, ferryAt } from "./crossing.js";
const end = shore(1) + 27;
// Boats anyone may take out, and where each one belongs.
export const fleet = [
  { kind: "rowboat", x: 32.5, z: shore(30) + 10, a: 0 },
  { kind: "kayak", x: 28, z: shore(30) + 10.4, a: 0, color: 0xb5301a },
  { kind: "kayak", x: 28, z: shore(30) + 5.6, a: 0, color: 0xd08f0c },
  {
    kind: "kayak",
    x: -80.5,
    z: shore(-84) + 5.4,
    a: Math.PI / 2,
    color: 0x1d6b69,
  },
  { kind: "rowboat", x: -87.5, z: shore(-84) + 5.6, a: -Math.PI / 2 },
  { kind: "sailboat", x: -79.2, z: shore(-84) + 10.8, a: 0.12 },
  // These lie at anchor. Swim out to one, or step in from the Town Pier.
  { kind: "sailboat", x: 3.7, z: end - 12, a: 0.05, color: 0xe8e0d0 },
  { kind: "rowboat", x: -1.7, z: end - 15, a: 3.1, color: 0x5e7f8c },
  { kind: "rowboat", x: 4.6, z: end - 20, a: 0.12, color: 0xa8564a },
  { kind: "sailboat", x: 58, z: shore(58) + 34, a: 0.9, color: 0xe8e0d0 },
  { kind: "sailboat", x: -52, z: shore(-52) + 62, a: 2.3, color: 0xd8cbb2 },
  { kind: "sailboat", x: -20, z: shore(-20) + 120, a: 4, color: 0xe8e0d0 },
];
export const craft = () => fleet.map(({ x, z, a }) => ({ x, z, a }));
// The outline of every kind of boat at the waterline, from the same curves that
// draw it: points around the hull, with the bow at +z.
const outline = (long, wide) => {
  const rows = Array.from({ length: 10 }, (_, i) => i / 9);
  return [
    ...rows.map((t) => [wide(t), (t - 0.5) * long]),
    ...rows.reverse().map((t) => [-wide(t), (t - 0.5) * long]),
  ];
};
const tub = (k) => (t) =>
  k * Math.max(0, Math.sin(Math.min(1, t * 0.86 + 0.16) * Math.PI)) ** 0.62;
const shapes = {
  kayak: outline(4.3, (t) => 0.33 * Math.max(0, Math.sin(Math.PI * t)) ** 0.7),
  rowboat: outline(4.2, tub(0.74)),
  sailboat: outline(4.2, tub(0.74)),
  ferry: [
    [2.4, -8.75],
    [2.63, 2.5],
    [1.88, 6.5],
    [0, 9.25],
    [-1.88, 6.5],
    [-2.63, 2.5],
    [-2.4, -8.75],
  ],
};
// One boat on the water. A diver deeper than `under` passes beneath it.
export function hull(kind, x, z, a, shape = shapes[kind]) {
  const c = Math.cos(a),
    s = Math.sin(a);
  return {
    x,
    z,
    rim: shape.map(([u, v]) => [x + u * c + v * s, z - u * s + v * c]),
    reach: Math.max(...shape.map(([u, v]) => Math.hypot(u, v))),
    under: kind === "ferry" ? -1.2 : -0.9,
  };
}
// Every boat there is right now, except the one you are sitting in.
export function hulls(s, mine) {
  const f = ferryAt(s.time);
  return [
    ...(s.craft || []).flatMap((c, i) =>
      i === mine || !fleet[i] ? [] : [hull(fleet[i].kind, c.x, c.z, c.a)],
    ),
    hull("ferry", f.x, f.z, f.a),
  ];
}
// How far a point is from a hull, negative inside, and which way is out.
export function gapTo({ rim }, [x, z]) {
  let d = Infinity,
    out = [1, 0],
    inside = false;
  rim.forEach(([ax, az], i) => {
    const [bx, bz] = rim[(i + 1) % rim.length],
      ex = bx - ax,
      ez = bz - az,
      t = Math.max(
        0,
        Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1)),
      ),
      u = x - ax - ex * t,
      w = z - az - ez * t,
      l = Math.hypot(u, w);
    if (az > z !== bz > z && x < ax + ((z - az) / ez) * ex) inside = !inside;
    if (l < d && l > 1e-9) [d, out] = [l, [u / l, w / l]];
  });
  return inside ? { d: -d, out: out.map((k) => -k) } : { d, out };
}
// The gap between one hull and the nearest of many.
export function clearance(a, list) {
  let near = Infinity;
  for (const b of list) {
    const apart = Math.hypot(a.x - b.x, a.z - b.z) - a.reach - b.reach;
    near = Math.min(
      near,
      apart > 0
        ? apart
        : Math.min(
            ...a.rim.map((p) => gapTo(b, p).d),
            ...b.rim.map((p) => gapTo(a, p).d),
          ),
    );
  }
  return near;
}
// An arm's length of water between a swimmer and any planking.
export const berth = 0.7;
const touching = (pos, list, pad) =>
  list.reduce((worst, h) => {
    if (Math.hypot(pos[0] - h.x, pos[1] - h.z) > h.reach + pad) return worst;
    const g = gapTo(h, pos);
    return g.d < Math.min(pad, worst?.d ?? pad) ? g : worst;
  }, null);
// Where a swimmer ends up who has come up against a boat, or been met by one:
// alongside it, or back where they came from, or the nearest open water.
export function fend(pos, list, from = null) {
  let at = pos;
  for (let i = 0; i < 4; i++) {
    const g = touching(at, list, berth);
    if (!g) break;
    const k = berth - g.d + 0.002;
    at = [at[0] + g.out[0] * k, at[1] + g.out[1] * k];
  }
  if (at === pos) return pos;
  const good = (c) => swimmable(c) && !touching(c, list, berth);
  if (good(at)) return at;
  if (from && good(from)) return from;
  for (let r = 0.4; r < 9; r += 0.4)
    for (let i = 0; i < 20; i++) {
      const a = (i * Math.PI) / 10,
        c = [pos[0] + Math.sin(a) * r, pos[1] + Math.cos(a) * r];
      if (good(c)) return c;
    }
  return pos;
}
// The highest a diver may rise here without a boat overhead.
export const lidAt = (pos, list) =>
  Math.min(
    -0.55,
    ...list.filter((h) => touching(pos, [h], berth)).map((h) => h.under),
  );
// Deep enough to float, and clear of piers and buoys.
export function afloat([x, z]) {
  if (!Number.isFinite(x + z)) return false;
  if (Math.hypot((x - lake.x) / lake.rx, (z - lake.z) / lake.rz) > 1.03)
    return false;
  if (height(x, z) > -0.28 || pierAt(x, z, -0.8)) return false;
  if (ice.on && onRink(x, z, -0.8)) return false;
  if (
    Math.abs(x - landing[0] + 5.6) < 2.8 &&
    Math.abs(z - landing[1] - 6) < 15.8
  )
    return false;
  if (
    [cove.buoy, ...course.buoys].some(
      ([u, w]) => Math.hypot(u - x, w - z) < 1.2,
    )
  )
    return false;
  return true;
}
// Shallow or deep, this is water a person can be in, right across the lake. The
// alligators keep their distance, and the signs say the rest.
// Boats are not counted here, because a diver can pass beneath them. See `fend`.
export function swimmable([x, z], pad = 0) {
  if (!Number.isFinite(x + z)) return false;
  const h = height(x, z);
  if (h > 0.16 - pad || pierAt(x, z, -0.45)) return false;
  if (ice.on && onRink(x, z, -0.4)) return false;
  return true;
}
export const deepAt = ([x, z]) => -height(x, z);
// Where a jump off the end of a pier lands, if there is room for one.
export function plunge(p) {
  const pier = !p.room && pierAt(...p.pos);
  // The end of the Town Pier belongs to the ferry.
  if (!pier || pier.key === "pier" || pier.to - p.pos[1] > 2.2) return null;
  const to = [p.pos[0], pier.to + 2.3];
  return swimmable(to) && deepAt(to) > 1.6 ? to : null;
}
// Water within a step or two of dry land, to wade into.
export function wade(p) {
  if (p.room || pierAt(...p.pos)) return null;
  for (let r = 0.6; r < 5.2; r += 0.3)
    for (let i = 0; i < 16; i++) {
      const a = p.angle + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI) / 8,
        c = [p.pos[0] + Math.sin(a) * r, p.pos[1] + Math.cos(a) * r];
      if (swimmable(c) && deepAt(c) > 0.05) return c;
    }
  return null;
}
// The nearest dry spot to step onto from a boat, if there is one. Where the
// lake shelves gently a boat grounds well out, and you splash in the rest.
export function landfall(pos, ok = free) {
  const reach = deepAt(pos) < 0.6 ? 14 : 5.2;
  for (let r = 1; r <= reach; r += 0.35)
    for (let i = 0; i < 20; i++) {
      const a = (i * Math.PI) / 10,
        c = [pos[0] + Math.sin(a) * r, pos[1] + Math.cos(a) * r];
      if (ok(c)) return c;
    }
}
// A boat within reach of someone on the shore, on a pier or in the water.
export function boatNear(s, pos, range = 3.6) {
  let best = -1,
    near = range;
  s.craft?.forEach((c, i) => {
    // The sailboat rides off a longer line, clear of the swimmers.
    const d =
      distance([c.x, c.z], pos) - (fleet[i]?.kind === "sailboat" ? 0.9 : 0);
    if (d < near && !crewed(s, i)) [near, best] = [d, i];
  });
  return best;
}
// The ferry's deck: inside the rail, outside the cabin.
export function onDeck([x, z], pad = 0) {
  const side = Math.abs(x),
    beam =
      z < 2.5
        ? 2.12
        : z < 6.5
          ? 2.12 - (z - 2.5) * 0.14
          : 1.56 - (z - 6.5) * 0.6;
  if (z < -8.3 + pad || z > 8 - pad || side > beam - pad) return false;
  if (side < 1.86 + pad && z > -6.35 - pad && z < 1.85 + pad) return false;
  return !(side < 1.5 && z < -7.15 + pad);
}
