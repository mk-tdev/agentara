// Wild things worth picking, built small and exact, since you kneel to them.
import * as T from "three";
import { Kit } from "./kit.js";
import { random } from "./nature.js";
const PI = Math.PI;
const petal = (w, l, curl = 0.3) => {
  const g = new T.PlaneGeometry(w, l, 2, 4).translate(0, l / 2, 0),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = p.getY(i) / l;
    p.setX(i, p.getX(i) * Math.sin(PI * (0.12 + 0.8 * v)) * 1.1);
    p.setZ(i, curl * l * v * v);
  }
  g.computeVertexNormals();
  return g;
};
function leafy(k, rand, n, long, color, wide = 0.16, spread = 0.16) {
  for (let i = 0; i < n; i++) {
    const a = rand() * 6.28,
      r = rand() * spread;
    k.add(
      "cloth",
      petal(long * wide * 2, long * (0.7 + rand() * 0.5), 0.45),
      Math.sin(a) * r,
      0,
      Math.cos(a) * r,
      0.35 + rand() * 0.5,
      a,
      0,
      color,
    );
  }
}
function stems(k, rand, n, tall, spread, top) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + rand(),
      r = spread * Math.sqrt((i + 0.4) / n),
      h = tall * (0.75 + rand() * 0.4),
      x = Math.sin(a) * r,
      z = Math.cos(a) * r;
    k.pole("leaf", 0.004, h, x, h / 2, z, 0x5f7a3b, 0, 0, 0.003, 5);
    top(x, h, z, a);
  }
}
const blossom = (k, x, y, z, a, n, w, l, color, heart, open = 1.25) => {
  for (let i = 0; i < n; i++)
    k.add(
      "cloth",
      petal(w, l, 0.15),
      x,
      y,
      z,
      open,
      a + (i / n) * 2 * PI,
      0,
      color,
    );
  k.ball("leaf", w * 0.55, x, y + 0.004, z, heart, 1);
};
// Canes arching out from one root, with leaves along them and fruit between.
function berries(k, rand, n, r, tall, spread, color, bush) {
  const dark = new T.Color(bush).multiplyScalar(0.7).getHex(),
    canes = Math.round(15 + spread * 30),
    tips = [];
  for (let i = 0; i < canes; i++) {
    const a = i * 2.4 + rand() * 0.6,
      q = spread * (0.25 + 0.75 * Math.sqrt((i + 0.5) / canes)),
      h = tall * (1.05 - 0.55 * (q / spread) ** 2) * (0.85 + rand() * 0.3),
      curve = new T.QuadraticBezierCurve3(
        new T.Vector3(0, 0, 0),
        new T.Vector3(Math.sin(a) * q * 0.45, h * 1.15, Math.cos(a) * q * 0.45),
        new T.Vector3(Math.sin(a) * q, h * 0.8, Math.cos(a) * q),
      );
    k.add(
      "beam",
      new T.TubeGeometry(curve, 7, 0.0035 + tall * 0.003, 5),
      0,
      0,
      0,
      0,
      0,
      0,
      0x6a4a36,
    );
    for (let j = 0; j < 11; j++) {
      const u = 0.22 + 0.78 * ((j + rand()) / 11),
        c = curve.getPoint(u),
        s = 0.7 + rand() * 0.6;
      k.add(
        "cloth",
        petal((0.028 + tall * 0.05) * s, (0.04 + tall * 0.075) * s, 0.25),
        ...c,
        0.75 + rand() * 0.8,
        a + (j % 2 ? 1.2 : -1.2) + rand() * 0.8,
        0,
        rand() < 0.55 ? bush : dark,
      );
      if (u > 0.55) tips.push(c);
    }
  }
  for (let i = 0; i < n; i++) {
    const c = tips[Math.floor(rand() * tips.length)];
    k.ball(
      "trim",
      r * (0.8 + rand() * 0.4),
      c.x + (rand() - 0.5) * r * 2.4,
      c.y + r * (1.1 + rand() * 1.6),
      c.z + (rand() - 0.5) * r * 2.4,
      // Some are always still ripening.
      color === 0x241726 && rand() < 0.3 ? 0x94283c : color,
      1,
    );
  }
}
function mushroom(k, x, z, h, cap, stem, top, flat, funnel) {
  k.pole(
    "leaf",
    h * 0.24,
    h,
    x,
    h / 2,
    z,
    stem,
    0,
    0,
    h * (funnel ? 0.34 : 0.17),
    12,
  );
  const g = funnel
    ? new T.CylinderGeometry(cap, h * 0.3, h * 0.55, 16, 2, true)
    : new T.SphereGeometry(cap, 16, 9, 0, 2 * PI, 0, PI / 2).scale(1, flat, 1);
  if (funnel) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i));
      p.setY(
        i,
        p.getY(i) + Math.sin(a * 5 + x * 90) * 0.12 * h * (p.getY(i) > 0),
      );
    }
    g.computeVertexNormals();
  }
  k.add("cloth", g, x, h * (funnel ? 0.95 : 0.92), z, 0, 0, 0, top);
}
const recipes = {
  cowslip(k, r) {
    leafy(k, r, 16, 0.13, 0x6d8a48, 0.24, 0.12);
    stems(k, r, 9, 0.24, 0.16, (x, y, z, a) => {
      for (let i = 0; i < 6; i++)
        k.add(
          "cloth",
          new T.ConeGeometry(0.011, 0.034, 6, 1, true),
          x + Math.sin(a + i) * 0.022,
          y - 0.012,
          z + Math.cos(a + i) * 0.022,
          0.6,
          a + i,
          0,
          0xf2cf3a,
        );
    });
  },
  violet(k, r) {
    leafy(k, r, 22, 0.09, 0x4d6b35, 0.42, 0.17);
    stems(k, r, 14, 0.12, 0.18, (x, y, z, a) =>
      blossom(k, x, y, z, a, 5, 0.016, 0.024, 0x6a3f9e, 0xf0c94a, 0.95),
    );
  },
  garlic(k, r) {
    leafy(k, r, 30, 0.24, 0x4f7a34, 0.17, 0.2);
    stems(k, r, 9, 0.27, 0.18, (x, y, z, a) => {
      for (let i = 0; i < 7; i++)
        blossom(
          k,
          x + Math.sin(i * 2.4) * 0.022,
          y + (i % 3) * 0.009,
          z + Math.cos(i * 2.4) * 0.022,
          a + i,
          6,
          0.007,
          0.018,
          0xf6f6ee,
          0xcfd9a0,
        );
    });
  },
  bilberry: (k, r) => berries(k, r, 58, 0.013, 0.22, 0.3, 0x2f3c78, 0x5f8344),
  strawberry(k, r) {
    berries(k, r, 18, 0.013, 0.1, 0.25, 0xc42a22, 0x5d8a3d);
    stems(k, r, 5, 0.12, 0.2, (x, y, z, a) =>
      blossom(k, x, y, z, a, 5, 0.014, 0.014, 0xf7f5ee, 0xe5c33e),
    );
  },
  aster(k, r) {
    leafy(k, r, 16, 0.09, 0x6f8553, 0.2, 0.13);
    stems(k, r, 11, 0.19, 0.17, (x, y, z, a) =>
      blossom(k, x, y, z, a, 14, 0.007, 0.028, 0x8c74c4, 0xeab52e),
    );
  },
  chanterelle(k, r) {
    leafy(k, r, 14, 0.07, 0x5d6c33, 0.12, 0.22);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        q = 0.06 + 0.055 * Math.sqrt(i);
      mushroom(
        k,
        Math.sin(a) * q,
        Math.cos(a) * q,
        0.05 + r() * 0.03,
        0.035 + r() * 0.015,
        0xe8b04a,
        0xeaa52d,
        1,
        true,
      );
    }
  },
  porcini(k, r) {
    leafy(k, r, 12, 0.07, 0x5d6c33, 0.12, 0.22);
    for (const [x, z, h] of [
      [0, 0, 0.1],
      [0.13, 0.05, 0.065],
      [-0.07, 0.12, 0.05],
    ])
      mushroom(k, x, z, h, h * 0.62, 0xe2d2b2, 0x7d4a28, 0.62);
  },
  blackberry: (k, r) =>
    berries(k, r, 64, 0.021, 0.55, 0.42, 0x241726, 0x62793d),
  rosehip(k, r) {
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4,
        lean = 0.2 + r() * 0.5;
      k.pole(
        "beam",
        0.007,
        0.8,
        Math.sin(a) * lean * 0.4,
        0.36,
        Math.cos(a) * lean * 0.4,
        0x6b4434,
        Math.cos(a) * lean,
        -Math.sin(a) * lean,
        0.004,
        5,
      );
      for (let j = 0; j < 4; j++) {
        const q = 0.3 + r() * 0.5;
        k.add(
          "trim",
          new T.SphereGeometry(0.015, 9, 7).scale(1, 1.4, 1),
          Math.sin(a) * lean * q * 1.05 + (r() - 0.5) * 0.05,
          q * 0.86,
          Math.cos(a) * lean * q * 1.05 + (r() - 0.5) * 0.05,
          0,
          0,
          0,
          0xc02a1c,
        );
      }
    }
  },
  cone(k, r) {
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4,
        q = 0.07 + 0.07 * Math.sqrt(i),
        turn = r() * 6;
      for (let j = 0; j < 7; j++) {
        const u = j / 6;
        k.add(
          "beam",
          new T.ConeGeometry(0.022 * Math.sin(0.5 + u * 2.3), 0.026, 8),
          Math.sin(a) * q + Math.sin(turn) * (u - 0.5) * 0.11,
          0.026,
          Math.cos(a) * q + Math.cos(turn) * (u - 0.5) * 0.11,
          PI / 2,
          turn,
          0,
          j % 2 ? 0xa8794a : 0x8b5f38,
        );
      }
    }
  },
  holly(k, r) {
    berries(k, r, 60, 0.015, 0.5, 0.3, 0xd0261c, 0x2a5a34);
    leafy(k, r, 26, 0.12, 0x24532f, 0.26, 0.24);
  },
};
export function grow(kind, seed, materials) {
  const k = new Kit();
  k.place(0, 0, 0);
  recipes[kind](k, random(seed));
  return k.build(materials, false);
}
