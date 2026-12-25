// The riding stables at the top of Church Street: four open stalls under a
// slate roof, a tack rail, a trough and a rack of hay.
import { height } from "./terrain.js";
import { stables } from "./town.js";
const PI = Math.PI,
  old = 0x8f6a48,
  pale = 0xc59a6f,
  dark = 0x6b4c34;
// Where the horses that stay at home stand: [x, z, angle].
export const stalled = [-3.1, 1.05].map((u) => {
  const c = Math.cos(stables.a),
    n = Math.sin(stables.a),
    v = -0.35;
  return [stables.x + u * c + v * n, stables.z - u * n + v * c, stables.a];
});
export function drawStables(kit) {
  const { x, z, a, w, d } = stables,
    y = height(x, z),
    back = -d / 2,
    front = d / 2,
    stall = w / 4;
  kit.place(x, y, z, a);
  // A stone footing, deep enough for the slope it stands on.
  kit.box("stone", w + 0.5, 0.9, d + 0.5, 0, -0.4, 0, 0xb3ada2);
  kit.box("timber", w, 0.04, d, 0, 0.07, 0, 0xb99a66);
  // Boarded on three sides, open to the street.
  kit.box("timber", w, 2.7, 0.09, 0, 1.4, back + 0.05, old);
  for (const s of [-1, 1])
    kit.box("timber", 0.09, 2.7, d - 0.2, s * (w / 2 - 0.05), 1.4, 0, old);
  for (let i = 0; i <= 4; i++) {
    const u = -w / 2 + 0.09 + (i * (w - 0.18)) / 4;
    kit.box("beam", 0.18, 2.9, 0.18, u, 1.5, front - 0.1, dark);
    if (i && i < 4) {
      kit.box("timber", 0.08, 1.35, d - 0.5, u, 0.75, 0, pale);
      kit.box("beam", 0.12, 0.09, d - 0.4, u, 1.46, 0, dark);
    }
  }
  kit.box("beam", w + 0.3, 0.22, 0.2, 0, 2.9, front - 0.1, dark);
  // Half doors: the empty stalls stand open.
  for (const i of [0, 2]) {
    const u = -w / 2 + stall * (i + 0.5);
    kit.box("timber", stall - 0.3, 0.95, 0.07, u, 0.6, front - 0.1, 0x47645a);
    for (const s of [-0.62, 0.62])
      kit.box("beam", 0.09, 0.95, 0.03, u + s, 0.6, front - 0.05, 0xd9d3c4);
  }
  // Rafters, slates and the two gables.
  const rise = 1.35,
    run = d / 2 + 0.55,
    pitch = Math.atan2(rise, run),
    slope = Math.hypot(rise, run) + 0.05;
  for (const s of [-1, 1])
    kit.box(
      "shingle",
      w + 0.9,
      0.1,
      slope,
      0,
      3.02 + rise / 2,
      (s * run) / 2,
      0xb9a68f,
      s * pitch,
    );
  kit.box("beam", w + 1, 0.12, 0.2, 0, 3.06 + rise, 0, dark);
  for (const s of [-1, 1])
    for (let i = 0; i < 5; i++) {
      const h = rise * (1 - (i + 0.5) / 5),
        v = (run - 0.45) * (1 - i / 5);
      kit.box(
        "timber",
        0.07,
        rise / 5 + 0.01,
        2 * v,
        s * (w / 2 - 0.05),
        2.98 + rise - h,
        0,
        old,
      );
    }
  // Hay in the racks and loose straw underfoot.
  for (let i = 0; i < 4; i++) {
    const u = -w / 2 + stall * (i + 0.5);
    kit.box("timber", stall - 0.5, 0.42, 0.34, u, 1.15, back + 0.3, 0xd8b566);
    kit.box("beam", stall - 0.4, 0.05, 0.05, u, 1.02, back + 0.5, dark);
  }
  // Out in front: water, bales, saddles over a rail, and the fee box.
  kit.box("timber", 1.5, 0.5, 0.55, -1.05, 0.25, front + 0.5, old);
  kit.box("trim", 1.34, 0.02, 0.4, -1.05, 0.46, front + 0.5, 0x3d5e66);
  for (const [u, h] of [
    [3.1, 0.22],
    [3.75, 0.22],
    [3.4, 0.66],
  ])
    kit.box("timber", 0.6, 0.44, 0.45, u, h, front + 0.45, 0xd8b566);
  for (const s of [1.25, 2.65])
    kit.pole("beam", 0.05, 1, s, 0.5, front + 0.4, dark);
  kit.pole("beam", 0.05, 1.5, 1.95, 0.98, front + 0.4, dark, 0, PI / 2);
  for (const [u, c] of [
    [1.6, 0x6b3f24],
    [2.25, 0x4a2b18],
  ]) {
    kit.box("cloth", 0.44, 0.05, 0.62, u, 1.04, front + 0.4, 0x7a2f28);
    for (const s of [-1, 1])
      kit.box(
        "cloth",
        0.4,
        0.42,
        0.04,
        u,
        0.86,
        front + 0.4 + s * 0.13,
        c,
        s * -0.25,
      );
    kit.box("cloth", 0.36, 0.09, 0.3, u, 1.1, front + 0.4, c);
  }
  // The name over the front, under a horseshoe.
  kit.box("trim", 0.62, 0.62, 0.05, 0, 3.22, front + 0.06, 0x47645a);
  for (let i = 0; i < 9; i++) {
    const t = -0.75 * PI + (i * 1.5 * PI) / 8 + PI / 2;
    kit.box(
      "metal",
      0.075,
      0.075,
      0.04,
      Math.cos(t) * 0.19,
      3.24 + Math.sin(t) * 0.19,
      front + 0.1,
      0xd4d8da,
      0,
      0,
      t,
    );
  }
}
