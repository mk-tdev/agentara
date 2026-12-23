// Where boats can go, shared by the server and the browser.
import { lake, shore, cove } from "./town.js";
import { height } from "./terrain.js";
import { pierAt, free, distance } from "./map.js";
import { landing } from "./crossing.js";
const end = shore(1) + 27;
// Boats that never leave their moorings: x, z, angle, color, length, sail.
export const moored = [
  [3.7, end - 12, 0.05, 0xe8e0d0, 5.4, true],
  [-1.7, end - 15, 3.1, 0x5e7f8c, 4.2],
  [4.6, end - 20, 0.12, 0xa8564a, 4],
  [58, shore(58) + 34, 0.9, 0xe8e0d0, 6, true],
  [-52, shore(-52) + 62, 2.3, 0xd8cbb2, 6, true],
  [-20, shore(-20) + 120, 4, 0xe8e0d0, 6, true],
];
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
];
export const craft = () => fleet.map(({ x, z, a }) => ({ x, z, a }));
// Deep enough to float, and clear of piers and moorings.
export function afloat([x, z]) {
  if (!Number.isFinite(x + z)) return false;
  if (Math.hypot((x - lake.x) / lake.rx, (z - lake.z) / lake.rz) > 1.03)
    return false;
  if (height(x, z) > -0.28 || pierAt(x, z, -0.8)) return false;
  if (
    Math.abs(x - landing[0] + 5.6) < 2.8 &&
    Math.abs(z - landing[1] - 6) < 15.8
  )
    return false;
  if (Math.hypot(cove.buoy[0] - x, cove.buoy[1] - z) < 1.2) return false;
  return moored.every(([u, w]) => Math.hypot(u - x, w - z) > 1.7);
}
// The nearest dry spot to step onto from a boat, if there is one.
export function landfall(pos, ok = free) {
  for (let r = 1; r <= 5.2; r += 0.35)
    for (let i = 0; i < 20; i++) {
      const a = (i * Math.PI) / 10,
        c = [pos[0] + Math.sin(a) * r, pos[1] + Math.cos(a) * r];
      if (ok(c)) return c;
    }
}
// A boat within reach of someone standing on the shore or a pier.
export function boatNear(s, pos, range = 3.4) {
  let best = -1,
    near = range;
  s.craft?.forEach((c, i) => {
    const d = distance([c.x, c.z], pos);
    if (d < near) [near, best] = [d, i];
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
