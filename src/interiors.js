import * as T from "three";
import { makeCave } from "./cave.js";
import { makeFilm } from "./film.js";
import { rooms } from "./rooms.js";
import { blocks, cabins } from "./town.js";
import { Kit } from "./kit.js";
import { surface, paint } from "./assets.js";
import { random } from "./nature.js";
const PI = Math.PI;
const wood = 0xc79a6c,
  dark = 0x8f6a4a,
  iron = 0x2a2d2f;
let extra;
const kinds = Object.fromEntries(
  [...blocks, ...cabins].map((b) => [b.key, b.kind]),
);
kinds.hut = "cabin";
function goods(kit, type, w, y, rand, z = 0) {
  const n = (step) => Math.floor(w / step);
  const row = (step, fn) => {
    for (let i = 0; i < n(step); i++) fn(-w / 2 + (i + 0.5) * (w / n(step)), i);
  };
  const pick = (list) => list[Math.floor(rand() * list.length)];
  if (type === "books")
    row(0.052, (x) => {
      if (rand() < 0.08) return;
      const h = 0.19 + rand() * 0.09;
      kit.box(
        "trim",
        0.044,
        h,
        0.17,
        x,
        y + h / 2,
        z,
        pick([
          0x6b2f2a, 0x2f4a55, 0x8a7a55, 0x3d5340, 0xb9a98a, 0x57402f, 0x7d4d33,
          0x9b9484,
        ]),
        0,
        0,
        rand() < 0.1 ? 0.12 : 0,
      );
    });
  else if (type === "bread")
    row(0.24, (x, i) => {
      const g = new T.SphereGeometry(0.1, 10, 7).scale(
        i % 3 ? 1.1 : 0.8,
        0.65,
        i % 2 ? 1.4 : 0.9,
      );
      kit.add(
        "leaf",
        g,
        x,
        y + 0.06,
        z,
        0,
        rand() * 0.5,
        0,
        pick([0xb9793d, 0xa9652f, 0xc98f4d, 0xd3a363]),
      );
    });
  else if (type === "produce")
    row(0.42, (x, i) => {
      kit.box("timber", 0.36, 0.09, 0.32, x, y + 0.045, z, wood);
      const c = [0xa9342a, 0xcf8a2b, 0x7f9b3e, 0x5b3a52, 0xd8bc4a, 0x55752f][
        (i + Math.floor(y * 7)) % 6
      ];
      for (let k = 0; k < 11; k++)
        kit.ball(
          "leaf",
          0.045,
          x + (rand() - 0.5) * 0.28,
          y + 0.1 + rand() * 0.03,
          z + (rand() - 0.5) * 0.24,
          c,
          1,
        );
    });
  else if (type === "flowers")
    row(0.34, (x) => {
      kit.pole("metal", 0.075, 0.2, x, y + 0.1, z, 0x9aa3a3, 0, 0, 0.1);
      const c = pick([
        0xb3202c, 0xd9a0b0, 0xe6ddd0, 0xd2a22c, 0x7a5aa0, 0xd2702c,
      ]);
      for (let k = 0; k < 12; k++)
        kit.ball(
          "leaf",
          0.03 + rand() * 0.02,
          x + (rand() - 0.5) * 0.24,
          y + 0.24 + rand() * 0.16,
          z + (rand() - 0.5) * 0.22,
          k % 3 ? c : 0x4f6f35,
          0,
        );
    });
  else if (type === "cups" || type === "coffee")
    row(
      0.15,
      (x) =>
        rand() < 0.85 &&
        kit.pole(
          "trim",
          0.03,
          0.08,
          x,
          y + 0.04,
          z,
          pick([0xf0ebe0, 0xdcd3c2, 0x7f9a9c]),
          0,
          0,
          0.042,
          9,
        ),
    );
  else if (type === "plates")
    row(0.3, (x) => {
      for (let k = 0; k < 4; k++)
        kit.pole(
          "trim",
          0.09,
          0.012,
          x,
          y + 0.01 + k * 0.018,
          z,
          0xf0ebe0,
          0,
          0,
          0.12,
          14,
        );
    });
  else if (type === "bottles")
    row(0.12, (x) => {
      if (rand() < 0.1) return;
      const c = pick([0x3f5a37, 0x5a3322, 0x8a9a8c, 0xb58a3a]);
      kit.pole("trim", 0.034, 0.18, x, y + 0.09, z, c, 0, 0, 0.034, 9);
      kit.pole("trim", 0.013, 0.09, x, y + 0.22, z, c, 0, 0, 0.012, 7);
    });
  else if (type === "medicine")
    row(
      0.13,
      (x) =>
        rand() < 0.88 &&
        kit.box(
          "trim",
          0.09,
          0.09 + rand() * 0.1,
          0.09,
          x,
          y + 0.08,
          z,
          pick([0xeeeeea, 0xcfdedd, 0xb9d0c4, 0xe8d6c0]),
        ),
    );
  else if (type === "cheese")
    row(0.32, (x) =>
      kit.pole(
        "leaf",
        0.13,
        0.09,
        x,
        y + 0.045,
        z,
        pick([0xd9b45a, 0xe3c983, 0xc99a45]),
        0,
        0,
        0.13,
        18,
      ),
    );
  else
    row(0.3, (x, i) => {
      if (i % 2)
        kit.box(
          "metal",
          0.2,
          0.1,
          0.14,
          x,
          y + 0.05,
          z,
          pick([0x6d3b30, 0x46535a, 0x777]),
        );
      else
        kit.pole(
          "trim",
          0.05,
          0.14,
          x,
          y + 0.07,
          z,
          pick([0x8a7a55, 0x46535a, 0xa9652f]),
        );
    });
}
// A quilt with enough loft to tuck someone under, and room for their toes.
// `at` is how far along the bed this piece lies from the middle of the quilt.
function quilt(w, wide, long, at = 0) {
  const g = new T.BoxGeometry(wide, 0.24, long, 14, 2, 16),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) <= 0) continue;
    const x = p.getX(i) / (w / 2),
      z = p.getZ(i) + at,
      crown = 0.225 + 0.085 * Math.exp(-(((z - 0.57) / 0.2) ** 2));
    p.setY(
      i,
      crown * (1 - Math.min(1, x ** 6)) + Math.sin(z * 9 + x * 5) * 0.01,
    );
  }
  g.computeVertexNormals();
  return g;
}
const furniture = {
  counter(kit, { w, d, goods: g }, rand) {
    kit.box("timber", w, 0.9, d - 0.1, 0, 0.47, 0, 0xb58c66);
    kit.box("beam", w + 0.08, 0.06, d, 0, 0.95, 0, 0xd0a67c);
    kit.box("beam", w, 0.1, d - 0.06, 0, 0.05, 0, dark);
    for (let i = 0; i <= w / 0.9; i++)
      kit.box(
        "beam",
        0.05,
        0.8,
        0.03,
        -w / 2 + 0.05 + i * ((w - 0.1) / Math.floor(w / 0.9)),
        0.48,
        d / 2 - 0.04,
        dark,
      );
    kit.box("metal", 0.34, 0.22, 0.3, w / 2 - 0.55, 1.09, 0, iron);
    kit.box("trim", 0.3, 0.02, 0.2, w / 2 - 0.55, 1.22, 0.03, 0xc9c2b2, 0.5);
    if (g === "coffee") {
      kit.box("metal", 0.85, 0.42, 0.44, -w / 2 + 1.3, 1.19, -0.04, 0xb9bdbd);
      kit.box("metal", 0.9, 0.05, 0.5, -w / 2 + 1.3, 1.42, -0.04, 0x8b3a2c);
      for (const x of [-0.2, 0.2])
        kit.pole("metal", 0.035, 0.14, -w / 2 + 1.3 + x, 1.1, 0.24, iron);
      kit.pole("glass", 0.1, 0.3, -w / 2 + 2.05, 1.2, 0, 0xffffff, 0, 0, 0.14);
      kit.box("glass", 1.3, 0.34, 0.5, 0.75, 1.15, 0, 0xffffff);
    }
    if (g) {
      goods(kit, g === "coffee" ? "cups" : g, w * 0.3, 0.98, rand, -0.18);
    }
  },
  shelf(kit, { w, d, goods: g }, rand) {
    const h = 2.05;
    kit.box("beam", w, h, 0.03, 0, h / 2, -d / 2 + 0.02, 0xa88562);
    for (const s of [-1, 1])
      kit.box("beam", 0.05, h, d, s * (w / 2 - 0.025), h / 2, 0, 0xbd9670);
    for (let i = 0; i < 5; i++) {
      const y = 0.1 + i * 0.45;
      kit.box("beam", w - 0.04, 0.04, d - 0.02, 0, y, 0, 0xbd9670);
      if (i < 4 && g) goods(kit, g, w - 0.16, y + 0.02, rand);
    }
  },
  display(kit, { w, d, goods: g }, rand) {
    kit.box("timber", w - 0.1, 0.72, d - 0.1, 0, 0.36, 0, 0xb58c66);
    kit.box("beam", w, 0.05, d, 0, 0.75, 0, 0xd0a67c);
    for (const z of [-0.32, 0, 0.32]) goods(kit, g, w - 0.2, 0.78, rand, z);
  },
  plant(kit, _, rand) {
    kit.pole("stone", 0.17, 0.36, 0, 0.18, 0, 0xc08a6a, 0, 0, 0.23);
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4,
        t = 0.3 + rand() * 0.75;
      const g = new T.SphereGeometry(0.11, 6, 4).scale(0.45, 0.1, 1.5);
      kit.add(
        "leaf",
        g,
        Math.sin(a) * 0.2 * (0.6 + t * 0.4),
        0.42 + t * 0.85,
        Math.cos(a) * 0.2 * (0.6 + t * 0.4),
        0.75 - t * 0.9,
        a,
        0,
        [0x4c6d35, 0x5f8040, 0x3d5c2e][i % 3],
      );
    }
    kit.pole("beam", 0.02, 0.8, 0, 0.7, 0, 0x7b6a4c);
  },
  chair(kit) {
    kit.box("timber", 0.42, 0.04, 0.42, 0, 0.44, 0, wood);
    for (const x of [-1, 1]) {
      kit.box("timber", 0.04, 0.44, 0.04, x * 0.18, 0.22, 0.18, wood);
      kit.box("timber", 0.04, 0.92, 0.04, x * 0.18, 0.46, -0.19, wood);
    }
    for (const y of [0.62, 0.76, 0.89])
      kit.box("timber", 0.36, 0.07, 0.025, 0, y, -0.19, wood);
  },
  table(kit, { w, d }, rand) {
    kit.box("beam", w, 0.045, d, 0, 0.745, 0, 0xd0a67c);
    for (const x of [-1, 1])
      for (const z of [-1, 1])
        kit.box(
          "beam",
          0.06,
          0.72,
          0.06,
          x * (w / 2 - 0.08),
          0.36,
          z * (d / 2 - 0.08),
          0xb58c66,
        );
    if (d > 0.8) {
      kit.pole("trim", 0.045, 0.13, 0.05, 0.83, -0.3, 0x8fa3a3, 0, 0, 0.035);
      for (let k = 0; k < 5; k++)
        kit.ball(
          "leaf",
          0.03,
          0.05 + (rand() - 0.5) * 0.1,
          0.95 + rand() * 0.06,
          -0.3 + (rand() - 0.5) * 0.1,
          k % 2 ? 0xd9a0b0 : 0x5f8040,
          0,
        );
    } else
      kit.box("trim", 0.3, 0.015, 0.21, 0.1, 0.775, 0.05, 0xf3efe4, 0, 0.2);
  },
  board(kit, { w }) {
    kit.box("trim", w, 1.5, 0.05, 0, 1.75, 0, 0x2c4339);
    for (const y of [1, 2.5])
      kit.box("beam", w + 0.1, 0.07, 0.09, 0, y, 0.01, wood);
  },
  desk(kit, { w, d }) {
    kit.box("beam", w, 0.05, d, 0, 0.75, 0, 0xc79f77);
    for (const s of [-1, 1])
      kit.box(
        "timber",
        0.42,
        0.72,
        d - 0.1,
        s * (w / 2 - 0.25),
        0.37,
        0,
        0xb58c66,
      );
    kit.box("trim", 0.32, 0.02, 0.24, -0.1, 0.785, 0.1, 0xf3efe4, 0, 0.12);
    kit.box("trim", 0.22, 0.09, 0.3, w / 2 - 0.3, 0.82, -0.05, 0x46535a);
    kit.pole("metal", 0.012, 0.36, -w / 2 + 0.3, 0.95, -0.15, 0x6b7a5c);
    kit.add(
      "lamp",
      new T.ConeGeometry(0.1, 0.11, 14, 1, true),
      -w / 2 + 0.3,
      1.13,
      -0.1,
      0.25,
      0,
      0,
      0x7f9a76,
    );
  },
  bed(kit, { w, d }, rand, n) {
    kit.box("timber", w, 0.32, d, 0, 0.2, 0, 0xb98e63);
    kit.box("timber", w, 1.05, 0.07, 0, 0.52, -d / 2, 0xb98e63);
    kit.box("timber", w, 0.62, 0.06, 0, 0.31, d / 2, 0xb98e63);
    kit.box("cloth", w - 0.08, 0.17, d - 0.12, 0, 0.42, 0, 0xf1ece1);
    const c = [0x6f8794, 0x9a5b4c, 0x7c8b68, 0xc3a679, 0x8a7391][n % 5];
    const mid = d * 0.15,
      fold = -d * 0.15;
    kit.add("cloth", quilt(w, w + 0.05, d * 0.66), 0, 0.58, mid, 0, 0, 0, c);
    // The sheet turned down over its top edge.
    kit.add(
      "cloth",
      quilt(w, w + 0.08, 0.22, fold - mid),
      0,
      0.592,
      fold,
      0,
      0,
      0,
      0xf1ece1,
    );
    kit.add(
      "cloth",
      new T.SphereGeometry(0.3, 14, 8).scale(1.15, 0.28, 0.65),
      0,
      0.53,
      -d / 2 + 0.33,
      0,
      0,
      0,
      0xfaf7ef,
    );
  },
  bunk(kit, { w, d }, rand, n) {
    for (const x of [-1, 1])
      for (const z of [-1, 1])
        kit.box(
          "beam",
          0.09,
          2.25,
          0.09,
          (x * w) / 2,
          1.12,
          (z * d) / 2,
          0xb98e63,
        );
    const quilts = [0x8c3f2f, 0x4f6b74, 0x5d6b45, 0xb08a3c];
    [0, 1.13].forEach((y, k) => {
      kit.box("timber", w, 0.14, d, 0, y + 0.32, 0, 0xb98e63);
      kit.box("cloth", w - 0.1, 0.13, d - 0.1, 0, y + 0.44, 0, 0xf1ece1);
      kit.add(
        "cloth",
        quilt(w, w - 0.02, d * 0.64),
        0,
        y + 0.57,
        d * 0.15,
        0,
        0,
        0,
        quilts[(n + k * 2) % 4],
      );
      kit.add(
        "cloth",
        new T.SphereGeometry(0.28, 14, 8).scale(1.15, 0.28, 0.62),
        0,
        y + 0.53,
        -d / 2 + 0.33,
        0,
        0,
        0,
        0xfaf7ef,
      );
    });
    kit.box(
      "timber",
      0.04,
      0.22,
      d * 0.6,
      w / 2 - 0.02,
      1.68,
      -d * 0.18,
      0xb98e63,
    );
    // Ladder at the foot.
    for (const x of [-0.18, 0.18])
      kit.box("beam", 0.05, 1.7, 0.05, x, 0.85, d / 2 + 0.07, 0xc9a27a);
    for (let i = 0; i < 5; i++)
      kit.box(
        "beam",
        0.36,
        0.04,
        0.05,
        0,
        0.25 + i * 0.32,
        d / 2 + 0.07,
        0xc9a27a,
      );
  },
  stove(kit) {
    kit.box("stone", 1.5, 0.06, 1.2, 0, 0.03, 0.1, 0x9a958c);
    kit.box("metal", 0.85, 0.62, 0.6, 0, 0.56, 0, iron);
    kit.box("metal", 0.95, 0.05, 0.7, 0, 0.9, 0, 0x1c1f21);
    for (const x of [-1, 1])
      for (const z of [-1, 1])
        kit.box("metal", 0.07, 0.24, 0.07, x * 0.36, 0.14, z * 0.23, iron);
    kit.box("metal", 0.5, 0.36, 0.03, 0, 0.58, 0.31, 0x15181a);
    kit.box("lamp", 0.38, 0.22, 0.02, 0, 0.58, 0.325, 0xff8a35);
    for (const x of [-0.09, 0.09])
      kit.box("metal", 0.03, 0.24, 0.02, x, 0.58, 0.34, iron);
    kit.pole("metal", 0.075, 2.9, -0.2, 2.35, -0.12, iron, 0, 0, 0.075, 14);
    // A kettle and the soup.
    kit.pole("metal", 0.15, 0.2, 0.2, 1.02, 0.02, 0x8b3a2c, 0, 0, 0.15, 18);
    kit.ball("metal", 0.1, -0.22, 1.0, 0.16, 0x9aa3a3, 2);
    for (let i = 0; i < 14; i++)
      kit.pole(
        "beam",
        0.065,
        0.42,
        0.85 + (i % 4) * 0.14,
        0.1 + Math.floor(i / 4) * 0.13,
        0,
        0xc9a27a,
        PI / 2,
      );
  },
  stairs(kit, { w, d }) {
    const n = 11;
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + ((i + 0.5) * w) / n;
      kit.box("timber", w / n + 0.05, 0.05, d, x, (i + 1) * 0.24, 0, 0xc59a6f);
      kit.box(
        "timber",
        0.03,
        0.24,
        d,
        x - w / n / 2,
        (i + 0.5) * 0.24,
        0,
        0xa97c55,
      );
      if (i % 2 === 0)
        kit.box(
          "beam",
          0.05,
          0.85,
          0.05,
          x,
          (i + 1) * 0.24 + 0.42,
          d / 2 - 0.05,
          0xb58c66,
        );
    }
    kit.box(
      "beam",
      0.07,
      0.07,
      Math.hypot(w, n * 0.24),
      0,
      n * 0.12 + 1,
      d / 2 - 0.05,
      0xd0a67c,
      Math.atan2(n * 0.24, w),
      PI / 2 + PI,
      0,
    );
  },
  treadmill(kit) {
    kit.box("trim", 0.8, 0.16, 1.9, 0, 0.09, 0, 0x33383b);
    kit.box("trim", 0.56, 0.02, 1.7, 0, 0.18, 0, 0x17191a);
    for (const s of [-1, 1]) {
      kit.box("metal", 0.05, 1.25, 0.05, s * 0.38, 0.7, -0.82, 0x9aa0a3, 0.12);
      kit.box("metal", 0.04, 0.04, 0.6, s * 0.38, 1, -0.55, 0x9aa0a3);
    }
    kit.box("trim", 0.74, 0.3, 0.06, 0, 1.33, -0.9, 0x24282a, -0.4);
  },
  rack(kit, { w }) {
    for (const s of [-1, 1])
      kit.box("metal", 0.07, 1.05, 0.5, (s * w) / 2.1, 0.52, 0, iron);
    for (const y of [0.35, 0.8]) {
      kit.box("metal", w, 0.05, 0.32, 0, y, 0, iron);
      for (let i = 0; i < w / 0.45; i++) {
        const x = -w / 2 + 0.3 + i * 0.44,
          r = 0.06 + (i % 5) * 0.012;
        kit.pole("metal", 0.018, 0.3, x, y + 0.12, 0, 0xa5abad, PI / 2);
        for (const z of [-0.13, 0.13])
          kit.pole("trim", r, 0.08, x, y + 0.12, z, 0x25282a, PI / 2);
      }
    }
  },
  mat: (kit, { w, d }) => kit.box("cloth", w, 0.025, d, 0, 0.015, 0, 0x54707a),
  bench(kit, { w, d }) {
    kit.box("timber", w, 0.06, d, 0, 0.45, 0, wood);
    for (const s of [-1, 1])
      kit.box("timber", w - 0.1, 0.42, 0.07, 0, 0.21, s * (d / 2 - 0.3), wood);
  },
  stage(kit, { w, d }) {
    kit.box("timber", w, 0.35, d + 0.5, 0, 0.17, 0.2, 0x9a7350);
    kit.box("screen", w * 0.72, 3.1 * 0.82, 0.05, 0, 2.2, 0.02, 0xffffff);
    for (const s of [-1, 1])
      for (let i = 0; i < 7; i++)
        kit.add(
          "cloth",
          new T.CylinderGeometry(0.13, 0.15, 3.3, 8),
          s * (w * 0.37 + 0.12 + i * 0.2),
          1.85,
          0.12,
          0,
          0,
          0,
          0x7d2a2a,
        );
    for (let i = 0; i < 26; i++)
      kit.add(
        "cloth",
        new T.SphereGeometry(0.24, 8, 6).scale(1, 1.1, 0.5),
        -w / 2 + 0.2 + (i * (w - 0.4)) / 25,
        3.4,
        0.2,
        0,
        0,
        0,
        0x7d2a2a,
      );
  },
  seat(kit) {
    kit.box("cloth", 0.6, 0.16, 0.56, 0, 0.4, 0.02, 0x7d2a2a);
    kit.box("cloth", 0.6, 0.75, 0.14, 0, 0.72, -0.28, 0x7d2a2a, -0.12);
    for (const s of [-1, 1]) {
      kit.box("timber", 0.08, 0.58, 0.55, s * 0.37, 0.3, 0, 0x8a6547);
      kit.box("beam", 0.1, 0.05, 0.5, s * 0.37, 0.61, 0.02, wood);
    }
  },
  projector(kit) {
    kit.box("beam", 1.5, 0.06, 0.7, 0, 0.95, 0, wood);
    for (const x of [-0.65, 0.65])
      kit.box("beam", 0.07, 0.95, 0.6, x, 0.47, 0, wood);
    kit.box("metal", 0.3, 0.42, 0.55, 0, 1.2, 0, 0x4a4f50);
    for (const z of [-0.12, 0.3])
      kit.pole(
        "metal",
        0.24,
        0.04,
        0.02,
        1.62,
        z,
        0x8a8f8f,
        0,
        PI / 2,
        0.24,
        20,
      );
    kit.pole("glass", 0.06, 0.18, 0, 1.24, -0.36, 0xffffff, PI / 2);
  },
  altar(kit, { w, d }) {
    kit.box("stone", w, 0.95, d - 0.2, 0, 0.48, 0, 0xdcd4c6);
    kit.box("cloth", w + 0.1, 0.05, d - 0.05, 0, 0.98, 0, 0xf6f2e8);
    kit.box("cloth", 0.5, 0.75, 0.02, 0, 0.62, d / 2 - 0.05, 0x59703f);
    for (const x of [-0.85, 0.85]) {
      kit.pole("metal", 0.05, 0.22, x, 1.1, 0, 0xc8a750, 0, 0, 0.02);
      kit.pole("lamp", 0.025, 0.24, x, 1.33, 0, 0xfff6e0);
    }
    kit.box("beam", 0.1, 1.7, 0.08, 0, 2.7, -d / 2 - 0.5, 0x8f6a4a);
    kit.box("beam", 0.95, 0.1, 0.08, 0, 3.05, -d / 2 - 0.5, 0x8f6a4a);
  },
  organ(kit, { w, d }) {
    kit.box("beam", w, 1.25, d - 0.35, 0, 0.62, -0.15, 0x9c7450);
    kit.box("trim", w * 0.6, 0.05, 0.28, 0, 0.8, 0.32, 0xf4efe2);
    kit.box("beam", w, 0.25, 0.7, 0, 1.35, -0.2, 0x9c7450);
    for (let i = 0; i < 19; i++) {
      const u = Math.abs(i - 9) / 9;
      kit.pole(
        "metal",
        0.045,
        1.2 + u * 1.3,
        -w / 2 + 0.15 + i * ((w - 0.3) / 18),
        2.05 + u * 0.65,
        -0.2,
        0xcfc8b4,
      );
    }
  },
  pew(kit, { w }) {
    kit.box("timber", w, 0.05, 0.42, 0, 0.44, 0, 0xa87c55);
    kit.box("timber", w, 0.5, 0.05, 0, 0.7, -0.23, 0xa87c55, -0.1);
    for (const s of [-1, 0, 1])
      kit.box(
        "timber",
        0.06,
        s ? 0.95 : 0.44,
        0.5,
        s * (w / 2 - 0.03),
        s ? 0.48 : 0.22,
        0,
        0x97704c,
      );
  },
  piano(kit, { w }) {
    const dark = 0x6b432c;
    kit.box("beam", w, 1.18, 0.34, 0, 0.6, -0.13, dark);
    kit.box("beam", w + 0.06, 0.04, 0.42, 0, 1.2, -0.12, dark);
    kit.box("beam", w, 0.09, 0.3, 0, 0.66, 0.18, dark);
    for (const s of [-1, 1]) {
      kit.box("beam", 0.05, 0.26, 0.32, s * (w / 2 - 0.025), 0.75, 0.18, dark);
      kit.box("beam", 0.06, 0.62, 0.07, s * (w / 2 - 0.05), 0.31, 0.28, dark);
    }
    kit.box("trim", w - 0.12, 0.022, 0.15, 0, 0.72, 0.24, 0xf6f1e2);
    for (let i = 0; i < 48; i++) {
      const x = -w / 2 + 0.075 + (i * (w - 0.15)) / 47;
      if (i) kit.box("beam", 0.002, 0.003, 0.15, x, 0.733, 0.24, 0x40352c);
      if (![2, 6].includes(i % 7))
        kit.box("trim", 0.013, 0.02, 0.09, x + 0.014, 0.742, 0.21, 0x111113);
    }
    kit.box("beam", 0.62, 0.3, 0.02, 0, 0.98, 0.07, dark, -0.18);
    for (const s of [-0.105, 0.105])
      kit.box("trim", 0.2, 0.27, 0.004, s, 0.99, 0.086, 0xf4efdf, -0.18);
    for (const s of [-0.07, 0.07])
      kit.box("metal", 0.05, 0.02, 0.12, s, 0.05, 0.1, 0xc8a750);
    kit.pole("metal", 0.05, 0.02, 0.6, 1.23, -0.1, 0xc8a750);
    kit.pole("trim", 0.022, 0.16, 0.6, 1.32, -0.1, 0xf6efdc);
  },
  stool(kit, { w, d }) {
    kit.box("cloth", w, 0.07, d, 0, 0.45, 0, 0x5b2a26);
    kit.box("beam", w, 0.05, d, 0, 0.395, 0, 0x6b432c);
    for (const x of [-1, 1])
      for (const z of [-1, 1])
        kit.box(
          "beam",
          0.045,
          0.38,
          0.045,
          x * (w / 2 - 0.04),
          0.19,
          z * (d / 2 - 0.04),
          0x6b432c,
        );
  },
  // Brick, with an iron door and a warm mouth.
  oven(kit, { w, d }) {
    kit.box("stone", w, 1.75, d - 0.1, 0, 0.87, -0.05, 0xb98a72);
    kit.box("stone", w + 0.1, 0.12, d, 0, 1.79, -0.03, 0xa9a097);
    kit.box("stone", 0.6, 1.2, 0.5, 0, 2.4, -0.2, 0xb98a72);
    kit.box("metal", 0.78, 0.46, 0.03, 0, 1.12, d / 2 - 0.1, 0x2a2d2f);
    kit.box("lamp", 0.62, 0.3, 0.02, 0, 1.12, d / 2 - 0.08, 0xff7a2a);
    for (let i = -2; i < 3; i++)
      kit.box(
        "metal",
        0.02,
        0.32,
        0.02,
        i * 0.13,
        1.12,
        d / 2 - 0.065,
        0x2a2d2f,
      );
    kit.box("beam", w + 0.06, 0.05, 0.2, 0, 0.82, d / 2 - 0.02, wood);
  },
  workbench(kit, { w, d }, rand) {
    kit.box("beam", w, 0.1, d, 0, 0.86, 0, wood);
    for (const x of [-1, 1])
      for (const z of [-1, 1])
        kit.box(
          "beam",
          0.1,
          0.82,
          0.1,
          x * (w / 2 - 0.12),
          0.41,
          z * (d / 2 - 0.1),
          0xa98058,
        );
    kit.box("beam", w - 0.2, 0.05, d - 0.2, 0, 0.25, 0, 0xa98058);
    for (let i = 0; i < 6; i++)
      kit.box(
        i % 2 ? "metal" : "timber",
        0.05 + rand() * 0.1,
        0.05,
        0.25 + rand() * 0.2,
        -w / 2 + 0.4 + i * 0.36,
        0.94,
        (rand() - 0.5) * 0.35,
        i % 2 ? 0x7c8284 : 0xa9652f,
        0,
        rand() * 3,
      );
    kit.box(
      "metal",
      0.2,
      0.17,
      0.26,
      w / 2 - 0.25,
      0.99,
      d / 2 - 0.12,
      0x45555c,
    );
  },
  hull(kit, { d }) {
    for (const z of [-1.2, 1.2])
      kit.box("beam", 1.5, 0.3, 0.16, 0, 0.15, z, 0xa98058);
    const rows = 12,
      rim = 12,
      pos = [],
      uv = [],
      idx = [];
    for (let i = 0; i <= rows; i++)
      for (let j = 0; j <= rim; j++) {
        const t = i / rows,
          a = (j / rim) * PI,
          b = 0.8 * Math.sin(Math.min(1, t * 0.86 + 0.15) * PI) ** 0.62;
        pos.push(
          -Math.cos(a) * b,
          1.05 + 0.2 * Math.abs(t - 0.4) ** 2 * 3 - Math.sin(a) ** 0.7 * 0.75,
          (t - 0.5) * d,
        );
        uv.push(t * d, j * 0.15);
        if (i && j) {
          const c = i * (rim + 1) + j;
          idx.push(c - rim - 2, c - 1, c, c - rim - 2, c, c - rim - 1);
        }
      }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    kit.add("hull", g, 0, 0, 0, 0, 0, 0, 0xd9ad7b);
    for (let i = 1; i < 7; i++)
      kit.box(
        "timber",
        1.3,
        0.05,
        0.06,
        0,
        0.75,
        (i / 7 - 0.5) * d * 0.8,
        0xb98e63,
      );
  },
  hay(kit, { w, d }) {
    for (let i = 0; i < 9; i++) {
      const y = Math.floor(i / 4);
      kit.box(
        "hay",
        w / 2 - 0.05,
        0.55,
        d / 2 - 0.05,
        ((i % 2) - 0.5) * (w / 2) * (y > 1 ? 0 : 1),
        0.28 + y * 0.56,
        ((Math.floor(i / 2) % 2) - 0.5) * (d / 2) * (y > 1 ? 0 : 1),
        0xcbb068,
      );
    }
  },
  lumber(kit, { w, d }) {
    for (let y = 0; y < 7; y++)
      for (let x = 0; x < 5; x++)
        if (y < 5 || x < 3)
          kit.box(
            "timber",
            0.24,
            0.09,
            d - ((x * y) % 3) * 0.2,
            -w / 2 + 0.18 + x * 0.27,
            0.1 + y * 0.12,
            0,
            [0xd9b88f, 0xc7a076, 0xcfa97e][(x + y) % 3],
          );
  },
  kitchen(kit, { w, d }, rand) {
    kit.box("timber", w, 0.86, d - 0.06, 0, 0.45, 0, 0x8ea08e);
    kit.box("beam", w + 0.02, 0.05, d, 0, 0.9, 0, 0xd0a67c);
    kit.box("metal", 0.62, 0.72, 0.03, -w * 0.18, 0.46, d / 2 - 0.02, 0x2c3032);
    kit.box("glass", 0.45, 0.3, 0.02, -w * 0.18, 0.45, d / 2, 0xffffff);
    for (const x of [-0.14, 0.14])
      for (const z of [-0.14, 0.14])
        kit.pole(
          "metal",
          0.09,
          0.02,
          -w * 0.18 + x,
          0.935,
          z,
          0x1f2223,
          0,
          0,
          0.09,
          16,
        );
    kit.pole(
      "metal",
      0.12,
      0.13,
      -w * 0.18 + 0.14,
      1,
      -0.1,
      0xa5543f,
      0,
      0,
      0.12,
      16,
    );
    kit.box("metal", 0.55, 0.05, 0.4, w * 0.22, 0.905, 0, 0xaeb4b5);
    kit.pole("metal", 0.015, 0.3, w * 0.22, 1.07, -0.22, 0xaeb4b5);
    for (const s of [-1, 1]) {
      kit.box(
        "timber",
        w * 0.4,
        0.62,
        0.32,
        s * w * 0.28,
        1.95,
        -d / 2 + 0.18,
        0x8ea08e,
      );
      kit.ball(
        "metal",
        0.02,
        s * w * 0.28 + 0.1,
        1.75,
        -d / 2 + 0.36,
        0xb79a5a,
      );
    }
    kit.box("beam", w * 0.14, 0.04, 0.25, 0, 1.75, -d / 2 + 0.14, wood);
    goods(kit, "cups", w * 0.3, 0.93, rand, -0.12);
  },
  sofa(kit, { w, d }) {
    const c = 0x6f7f74;
    kit.box("cloth", w, 0.26, d, 0, 0.24, 0, c);
    kit.box("cloth", w, 0.6, 0.24, 0, 0.62, -d / 2 + 0.12, c, -0.1);
    for (const s of [-1, 1]) {
      kit.box("cloth", 0.2, 0.42, d, s * (w / 2 - 0.1), 0.42, 0, c);
      kit.box(
        "cloth",
        w / 2 - 0.24,
        0.13,
        d - 0.26,
        s * (w / 4 - 0.1),
        0.4,
        0.1,
        0x7d8d81,
      );
      kit.add(
        "cloth",
        new T.SphereGeometry(0.24, 10, 8).scale(1, 0.9, 0.4),
        s * w * 0.32,
        0.68,
        -0.13,
        -0.3,
        0,
        0,
        s > 0 ? 0xc38a5c : 0xe2d8c2,
      );
    }
  },
  // Two tiers of larch, worn smooth.
  steps(kit, { w, d }) {
    for (const [y, z, deep] of [
      [0.2, d * 0.24, d * 0.52],
      [0.55, -d * 0.24, d * 0.52],
    ]) {
      for (let i = 0; i < 4; i++)
        kit.box(
          "timber",
          w,
          0.045,
          deep / 4 - 0.02,
          0,
          y,
          z + ((i - 1.5) * deep) / 4,
          0xe0b98a,
        );
      kit.box(
        "timber",
        w,
        0.05,
        0.05,
        0,
        y - 0.07,
        z + deep / 2 - 0.05,
        0xb98e63,
      );
      for (const s of [-0.46, 0, 0.46])
        kit.box(
          "beam",
          0.07,
          y,
          0.07,
          s * w,
          y / 2,
          z + deep / 2 - 0.12,
          0xb98e63,
        );
    }
  },
  // The sauna stove, piled with stones, and a pail with its ladle.
  rocks(kit, _, rand) {
    kit.box("metal", 0.7, 0.7, 0.6, 0, 0.42, 0, iron);
    kit.box("lamp", 0.34, 0.2, 0.02, 0, 0.34, 0.31, 0xff8a35);
    kit.pole("metal", 0.07, 2.4, 0, 1.9, -0.2, iron, 0, 0, 0.07, 14);
    for (let i = 0; i < 34; i++)
      kit.add(
        "stone",
        new T.IcosahedronGeometry(0.06 + rand() * 0.045, 1).scale(1.2, 0.8, 1),
        (rand() - 0.5) * 0.56,
        0.8 + rand() * 0.12,
        (rand() - 0.5) * 0.46,
        rand(),
        rand() * 6,
        0,
        0x8d8880,
      );
    for (const s of [-1, 1])
      kit.box("timber", 0.04, 0.5, 1, s * 0.5, 0.5, 0, 0xc59a6f);
    kit.pole("timber", 0.13, 0.26, -0.72, 0.13, 0.3, 0xd2a878, 0, 0, 0.15, 14);
    kit.pole("timber", 0.012, 0.44, -0.66, 0.36, 0.3, 0xc59a6f, 0.2, -0.5);
  },
  rug(kit, { w, d }) {
    kit.box("cloth", w, 0.015, d, 0, 0.008, 0, 0xa8584a);
    kit.box("cloth", w - 0.3, 0.018, d - 0.3, 0, 0.009, 0, 0xe2d2b4);
    kit.box("cloth", w - 0.5, 0.02, d - 0.5, 0, 0.01, 0, 0x7a4038);
    kit.box("cloth", w - 1.1, 0.022, d - 1.1, 0, 0.011, 0, 0xc9a878);
  },
};
// What shows through the windows: soft sky, ridge line, trees.
function view() {
  return paint(1024, 512, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h);
    s.addColorStop(0, "#9fc0dc");
    s.addColorStop(0.6, "#e4ecec");
    g.fillStyle = s;
    g.fillRect(0, 0, w, h);
    g.filter = "blur(3px)";
    const ridge = (y, a, c, f) => {
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(0, h);
      for (let x = 0; x <= w; x += 6)
        g.lineTo(
          x,
          y +
            a *
              (Math.sin(x * f) +
                0.5 * Math.sin(x * f * 2.7 + 1) +
                0.25 * Math.sin(x * f * 7)),
        );
      g.lineTo(w, h);
      g.fill();
    };
    ridge(230, 60, "#b4c2cd", 0.012);
    ridge(300, 34, "#8fa399", 0.017);
    ridge(370, 18, "#5e7a58", 0.03);
    ridge(430, 8, "#7d9355", 0.02);
  });
}
let scenery;
const film = makeFilm();
export function makeRoom(key, materials, env) {
  if (key === "cave") return makeCave(env, materials);
  const { w, d, items } = rooms[key],
    kind = kinds[key],
    grand = ["church", "cinema"].includes(key),
    rustic = ["barn", "cabin"].includes(kind) && key !== "gym",
    h =
      key === "church"
        ? 6.2
        : grand || key === "gym"
          ? 4.4
          : rustic
            ? 3.7
            : 2.95,
    seed = [...key].reduce((a, c) => a * 31 + c.charCodeAt(0), 7),
    rand = random(seed);
  extra ??= {
    parquet: surface("herringbone_parquet", 1.6),
    deck: surface("wood_floor_deck", 2.2, { normalMap: null }),
    hay: surface("leafy_grass", 1, { color: 0xffe9b0 }),
    screen: new T.MeshStandardMaterial({
      color: 0x111111,
      emissive: 0xffffff,
      emissiveIntensity: 0.9,
      emissiveMap: paint(1024, 576, (g, W, H) => {
        const s = g.createLinearGradient(0, 0, 0, H);
        s.addColorStop(0, "#28374a");
        s.addColorStop(0.55, "#d98d5b");
        s.addColorStop(0.62, "#3c4a55");
        s.addColorStop(1, "#141d26");
        g.fillStyle = s;
        g.fillRect(0, 0, W, H);
        g.fillStyle = "#fbe3b0";
        g.beginPath();
        g.arc(700, 300, 34, 0, 7);
        g.fill();
        g.fillStyle = "#0e151c";
        g.fillRect(330, 330, 240, 34);
        g.fillRect(390, 296, 120, 36);
        g.fillRect(470, 250, 20, 50);
      }),
    }),
  };
  const mats = { ...materials, ...extra };
  // Room glass is not lit from behind the way street windows are at night.
  mats.glass = extra.pane ??= new T.MeshStandardMaterial({
    color: 0x9fb3b8,
    roughness: 0.08,
    transparent: true,
    opacity: 0.35,
    vertexColors: true,
  });
  mats.lamp = extra.bulb ??= new T.MeshStandardMaterial({
    emissive: 0xffd9a0,
    emissiveIntensity: 1.8,
    vertexColors: true,
  });
  const scene = new T.Scene();
  scene.background = new T.Color(0x20252a);
  scene.environment = env;
  scene.environmentIntensity = 0.32;
  const floor = rustic
    ? ["timber", 0xe0c4a2]
    : key === "church"
      ? ["cobble", 0xf0ebe0]
      : ["school", "gym", "clinic", "hall", "library"].includes(key) ||
          rand() < 0.5
        ? ["parquet", 0xffffff]
        : ["timber", 0xcdbba0];
  const paintwork = rustic
    ? 0xc9a27a
    : {
        coffee: 0xe6d8bf,
        books: 0x8fa093,
        cinema: 0x6b3b3b,
        clinic: 0xe4ece8,
        church: 0xf4efe4,
        bakery: 0xf0dfc4,
        florist: 0xdde5d4,
        lunch: 0xd9c19c,
      }[key] ||
      [0xe9dfcc, 0xdcd9c8, 0xd4dcd6, 0xe8d6c6, 0xf0e8d8][
        seed % 5 < 0 ? 0 : Math.abs(seed) % 5
      ];
  const base = new Kit();
  base.box(floor[0], w, 0.2, d, 0, -0.1, 0, floor[1]);
  const walls = [];
  // Four walls built separately, so the ones in the way can step aside.
  for (const [len, x, z, a, side] of [
    [w, 0, -d / 2, 0, "back"],
    [d, w / 2, 0, -PI / 2, "right"],
    [d, -w / 2, 0, PI / 2, "left"],
    [w, 0, d / 2, PI, "front"],
  ]) {
    const k = new Kit();
    k.place(x, 0, z, a);
    const mat = rustic ? "timber" : "plaster";
    const holes = [];
    const blocked = (u) =>
      items.some((o) => {
        const c = Math.cos(a),
          s = Math.sin(a),
          lx = (o.x - x) * c - (o.z - z) * s,
          lz = (o.x - x) * s + (o.z - z) * c;
        const wide = Math.abs(Math.sin(o.a - a)) > 0.7 ? o.d : o.w;
        return (
          lz < 0.9 &&
          [
            "shelf",
            "organ",
            "stage",
            "board",
            "kitchen",
            "altar",
            "bunk",
            "stairs",
          ].includes(o.type) &&
          Math.abs(lx - u) < wide / 2 + 0.75
        );
      });
    if (side === "front") holes.push([0, 0, 1.5, 2.25, true]);
    if (key !== "cinema") {
      const step = key === "church" ? 3 : 2.9,
        n = Math.floor((len - 1) / step);
      for (let i = 0; i < n; i++) {
        const u = (i - (n - 1) / 2) * step;
        if (side === "front" && Math.abs(u) < 1.7) continue;
        if (blocked(u)) continue;
        holes.push(
          key === "church" ? [u, 1.6, 1.1, 2.9] : [u, 0.95, 1.35, 1.35],
        );
      }
    }
    holes.sort((p, q) => p[0] - q[0]);
    let from = -len / 2;
    for (const [u, y, hw, hh, isDoor] of [...holes, [len / 2 + 0.5, 0, 1, 0]]) {
      const to = Math.min(len / 2, u - hw / 2);
      if (to > from)
        k.box(
          mat,
          to - from,
          h,
          0.16,
          (from + to) / 2,
          h / 2,
          -0.08,
          paintwork,
        );
      if (hh) {
        if (y) k.box(mat, hw, y, 0.16, u, y / 2, -0.08, paintwork);
        k.box(mat, hw, h - y - hh, 0.16, u, (h + y + hh) / 2, -0.08, paintwork);
        for (const s of [-1, 1])
          k.box(
            "trim",
            0.08,
            hh,
            0.22,
            u + s * (hw / 2 - 0.02),
            y + hh / 2,
            -0.06,
            0xf4efe4,
          );
        k.box("trim", hw + 0.12, 0.08, 0.22, u, y + hh, -0.06, 0xf4efe4);
        if (isDoor) {
          k.box("timber", hw - 0.1, hh - 0.04, 0.06, u, hh / 2, -0.1, 0x9a7350);
          k.box(
            "glass",
            hw * 0.5,
            hh * 0.4,
            0.08,
            u,
            hh * 0.68,
            -0.1,
            0xffffff,
          );
          k.ball("metal", 0.04, u + 0.55, 1.05, -0.03, 0xb79a5a);
        } else {
          k.box("trim", hw + 0.2, 0.05, 0.34, u, y - 0.01, 0.02, 0xf4efe4);
          k.box("trim", 0.05, hh, 0.05, u, y + hh / 2, -0.08, 0xf4efe4);
          k.box("trim", hw, 0.04, 0.05, u, y + hh * 0.62, -0.08, 0xf4efe4);
          k.box("glass", hw, hh, 0.02, u, y + hh / 2, -0.09, 0xffffff);
          if (kind === "home" || kind === "inn")
            for (const s of [-1, 1])
              for (let i = 0; i < 3; i++)
                k.add(
                  "cloth",
                  new T.CylinderGeometry(0.06, 0.07, hh + 0.3, 7),
                  u + s * (hw / 2 + 0.03 + i * 0.09),
                  y + hh / 2 - 0.05,
                  0.08,
                  0,
                  0,
                  0,
                  [0xd9cbb0, 0xa9b5a4, 0xc49a84][Math.abs(seed) % 3],
                );
        }
      }
      from = u + hw / 2;
    }
    k.box(
      "trim",
      len,
      0.12,
      0.03,
      0,
      0.06,
      0.015,
      rustic ? 0xa98058 : 0xf4efe4,
    );
    if (key !== "church")
      k.box(
        "beam",
        len,
        0.12,
        0.1,
        0,
        h - 0.1,
        0.04,
        rustic ? 0xa98058 : 0xc9a884,
      );
    // Pictures on empty stretches.
    if (!rustic && !grand)
      for (let u = -len / 2 + 1.45; u < len / 2 - 1; u += 2.9)
        if (
          !blocked(u) &&
          !holes.some((q) => Math.abs(q[0] - u) < q[2] / 2 + 0.55) &&
          rand() < 0.8
        ) {
          k.box("beam", 0.56, 0.44, 0.03, u, 1.65, 0.02, 0x8f6a4a);
          k.box(
            "trim",
            0.48,
            0.36,
            0.035,
            u,
            1.65,
            0.022,
            [0x8fa7b5, 0xb7a27a, 0x7f9276, 0xc7b7a0][Math.floor(rand() * 4)],
          );
          k.add(
            "trim",
            new T.ConeGeometry(0.15, 0.17, 4),
            u,
            1.6,
            0.042,
            0,
            PI / 4,
            0,
            0x5c6f68,
          );
        }
    const g = k.build(mats, false);
    g.userData.normal = new T.Vector3(Math.sin(a), 0, Math.cos(a));
    g.userData.at = new T.Vector3(x, 0, z);
    walls.push(g);
    scene.add(g);
  }
  const top = new Kit();
  top.box(
    rustic || key === "lunch" ? "timber" : "plaster",
    w,
    0.1,
    d,
    0,
    h + 0.05,
    0,
    rustic ? 0xc9a27a : 0xf6f1e6,
  );
  for (let x = -w / 2 + 1; x < w / 2; x += 1.6)
    top.box(
      "beam",
      0.16,
      0.2,
      d,
      x,
      h - 0.08,
      0,
      rustic || kind === "home" || kind === "inn" ? 0xb08a64 : 0xe6dccb,
    );
  items.forEach((o, i) => {
    base.place(o.x, 0, o.z, o.a);
    furniture[o.type](base, o, rand, i);
  });
  // Pendant lights in rows down the room.
  const lights = [];
  const cols = w > 9 ? 2 : 1,
    rows = d > 9 ? 2 : 1;
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) {
      const x = ((i + 0.5) / cols - 0.5) * w,
        z = ((j + 0.5) / rows - 0.5) * d,
        y = Math.min(h - 0.65, key === "church" ? 4.3 : 2.45);
      top.place(x, 0, z);
      top.pole("metal", 0.008, h - y, 0, (h + y) / 2, 0, iron, 0, 0, 0.008, 5);
      top.add(
        "metal",
        new T.ConeGeometry(0.2, 0.16, 20, 1, true),
        0,
        y + 0.04,
        0,
        0,
        0,
        0,
        [0x3e5248, 0x7b3a31, 0x33383b][Math.abs(seed) % 3],
      );
      top.ball("lamp", 0.06, 0, y, 0, 0xfff1d6, 2);
      const l = new T.PointLight(0xffd2a0, 9, 13, 1.6);
      l.position.set(x, y - 0.12, z);
      lights.push(l);
      scene.add(l);
    }
  const ceiling = top.build(mats, false);
  scene.add(base.build(mats), ceiling);
  scenery ??= view();
  const outside = new T.Mesh(
    new T.CylinderGeometry(26, 26, 22, 48, 1, true),
    new T.MeshBasicMaterial({ map: scenery, side: T.BackSide, fog: false }),
  );
  scenery.wrapS = T.MirroredRepeatWrapping;
  scenery.repeat.set(4, 1);
  outside.position.y = 1.5;
  scene.add(outside);
  const sky = new T.HemisphereLight(0xe9f1fa, 0xa08a70, 1.1),
    sun = new T.DirectionalLight(0xffe9c8, 2.2);
  sun.position.set(-w * 0.7, 8, d * 0.95);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  let still = null;
  const beam = new T.PointLight(0xdfe4ea, 0, 14, 1.3);
  if (key === "cinema") {
    beam.position.set(0, 2.4, -d / 2 + 1.6);
    scene.add(beam);
  }
  const r = Math.max(w, d) * 0.75;
  Object.assign(sun.shadow.camera, {
    left: -r,
    right: r,
    top: r,
    bottom: -r,
    near: 0.5,
    far: 40,
  });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 5;
  scene.add(sky, sun);
  return {
    key,
    scene,
    walls,
    h,
    outside,
    update(eye, camera, night, t = 0, dt = 0, walker = null, showing = false) {
      if (key === "cinema") {
        still ??= extra.screen.emissiveMap;
        const on = showing ? film.map : still;
        // The screen measures its picture in meters.
        const o = items.find((q) => q.type === "stage");
        on.repeat.set(1 / (o.w * 0.72), 1 / (3.1 * 0.82));
        if (showing) film.update(t);
        if (extra.screen.emissiveMap !== on) extra.screen.emissiveMap = on;
        // The picture lights the front rows, and never quite evenly.
        beam.intensity = showing
          ? 9 + 2.4 * Math.sin(t * 11) * Math.sin(t * 7.3)
          : 0;
      }
      ceiling.visible = eye;
      outside.visible = eye;
      for (const g of walls)
        g.visible =
          eye ||
          g.userData.normal.dot(camera.position.clone().sub(g.userData.at)) >
            0.2;
      sky.intensity =
        (eye ? 1.05 : 1.35) * (1 - night * 0.55) * (showing ? 0.5 : 1);
      sun.intensity = 1.9 * (1 - night) * (showing ? 0.1 : 1);
      for (const l of lights)
        l.intensity = (5 + night * 7) * (showing ? 0.05 : 1);
      outside.material.color.setScalar(1 - night * 0.93);
    },
  };
}
