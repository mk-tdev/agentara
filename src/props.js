import * as T from "three";
import { weathered } from "./weather.js";
import { moored } from "./water.js";
import { Kit, slab, prism } from "./kit.js";
import {
  fountain,
  benches,
  lamps,
  piers,
  bridges,
  bandstand,
  pasture,
  pitch,
  allotment,
  cafeTables,
  shore,
  publicSpots,
  blocks,
  local,
} from "./town.js";
import { height, streamLevel, plazaLevel } from "./terrain.js";
import { fences, random } from "./nature.js";
import { model, texture, paint } from "./assets.js";
const PI = Math.PI;
const iron = 0x25292b;
export function makeProps(scene, materials, waves) {
  const kit = new Kit(),
    rand = random(77);
  const ground = (x, z, a = 0, y = 0) => kit.place(x, height(x, z) + y, z, a);
  for (const [x, z, a] of benches) {
    ground(x, z, a);
    for (let i = 0; i < 4; i++)
      kit.box("timber", 1.8, 0.045, 0.1, 0, 0.45, -0.17 + i * 0.125, 0xc59a6f);
    for (let i = 0; i < 3; i++)
      kit.box(
        "timber",
        1.8,
        0.1,
        0.04,
        0,
        0.6 + i * 0.14,
        -0.27 - i * 0.03,
        0xc59a6f,
        -0.18,
      );
    for (const s of [-0.75, 0.75]) {
      kit.box("metal", 0.06, 0.45, 0.45, s, 0.22, 0, iron);
      kit.box("metal", 0.05, 0.55, 0.05, s, 0.7, -0.3, iron, -0.18);
    }
  }
  for (const [x, z] of lamps) {
    ground(x, z);
    kit.pole("metal", 0.1, 0.5, 0, 0.25, 0, iron, 0, 0, 0.07);
    kit.pole("metal", 0.05, 3, 0, 1.9, 0, iron, 0, 0, 0.04);
    kit.box("lamp", 0.24, 0.34, 0.24, 0, 3.55, 0, 0xfff0cf);
    for (const s of [-1, 1])
      for (const t of [-1, 1])
        kit.box("metal", 0.025, 0.4, 0.025, s * 0.13, 3.55, t * 0.13, iron);
    kit.add(
      "metal",
      new T.ConeGeometry(0.27, 0.2, 4),
      0,
      3.84,
      0,
      0,
      PI / 4,
      0,
      iron,
    );
    kit.box("metal", 0.3, 0.04, 0.3, 0, 3.36, 0, iron);
  }
  for (const [x, z, l, a, kind] of fences) {
    const rail = kind === "rail",
      n = Math.max(1, Math.round(l / (rail ? 2.4 : 0.17)));
    for (let i = 0; i <= n; i++) {
      const u = (i / n - 0.5) * l,
        px = x + u * Math.cos(a),
        pz = z - u * Math.sin(a);
      ground(px, pz, a);
      if (rail) {
        kit.box("beam", 0.13, 1.25, 0.13, 0, 0.55, 0, 0xb39572);
        if (i < n) {
          const q = l / n,
            nx = px + q * Math.cos(a),
            nz = pz - q * Math.sin(a),
            t = Math.atan2(height(nx, nz) - height(px, pz), q);
          for (const y of [0.45, 0.95])
            kit.box(
              "beam",
              q / Math.cos(t),
              0.1,
              0.05,
              q / 2,
              y + Math.tan(t) * q * 0.5,
              0.05,
              0xb39572,
              0,
              0,
              t,
            );
        }
      } else
        kit.box(
          "timber",
          0.1,
          0.8 + (i % 2) * 0.05,
          0.03,
          0,
          0.42,
          0,
          0xe0c8a6,
        );
    }
    if (!rail)
      for (const y of [0.28, 0.62]) {
        const m = height(x, z);
        kit.place(x, m, z, a);
        const e1 = height(x - (Math.cos(a) * l) / 2, z + (Math.sin(a) * l) / 2),
          e2 = height(x + (Math.cos(a) * l) / 2, z - (Math.sin(a) * l) / 2);
        kit.box(
          "timber",
          l,
          0.07,
          0.035,
          0,
          y + (e1 + e2) / 2 - m,
          -0.03,
          0xd2b793,
          0,
          0,
          Math.atan2(e2 - e1, l),
        );
      }
  }
  // Fountain: octagonal basin, a carved column and three spouts.
  kit.place(fountain[0], plazaLevel, fountain[1]);
  kit.add(
    "stone",
    new T.CylinderGeometry(2.35, 2.5, 0.75, 8, 1, true),
    0,
    0.37,
    0,
    0,
    0,
    0,
    0xe0d9cc,
  );
  kit.add(
    "stone",
    new T.CylinderGeometry(2.05, 2.05, 0.75, 8, 1, true).scale(-1, 1, 1),
    0,
    0.37,
    0,
    0,
    0,
    0,
    0xb9b2a6,
  );
  kit.add(
    "stone",
    new T.RingGeometry(2, 2.45, 8),
    0,
    0.75,
    0,
    -PI / 2,
    0,
    0,
    0xe6dfd2,
  );
  kit.pole("stone", 0.5, 0.9, 0, 0.45, 0, 0xd8d0c2, 0, 0, 0.36, 8);
  kit.pole("stone", 0.26, 1.6, 0, 1.6, 0, 0xd8d0c2, 0, 0, 0.2, 8);
  kit.add(
    "stone",
    new T.LatheGeometry(
      [
        [0.16, 0],
        [0.55, 0.1],
        [0.82, 0.3],
        [0.78, 0.32],
        [0.3, 0.2],
      ].map((p) => new T.Vector2(...p)),
      20,
    ),
    0,
    1.3,
    0,
    0,
    0,
    0,
    0xe0d9cc,
  );
  kit.ball("stone", 0.27, 0, 2.55, 0, 0xe0d9cc, 2);
  // Café and inn terraces.
  for (const [x, z] of cafeTables) {
    ground(x, z, (x + z) % 3);
    kit.pole("metal", 0.03, 0.72, 0, 0.36, 0, iron);
    kit.add(
      "beam",
      new T.CylinderGeometry(0.42, 0.42, 0.04, 20),
      0,
      0.73,
      0,
      0,
      0,
      0,
      0xc59a6f,
    );
    kit.pole("beam", 0.025, 2.5, 0, 1.3, 0, 0xc59a6f);
    kit.add(
      "cloth",
      new T.ConeGeometry(1.45, 0.5, 8, 1, true),
      0,
      2.45,
      0,
      0,
      0,
      0,
      z < 0 ? 0xe8dcc4 : 0x8a4038,
    );
    for (const a of [0.6, 2.7, 4.8]) {
      const u = Math.sin(a) * 0.82,
        v = Math.cos(a) * 0.82;
      kit.box("timber", 0.4, 0.04, 0.4, u, 0.45, v, 0xb98e63, 0, a);
      kit.box(
        "timber",
        0.4,
        0.45,
        0.035,
        u + Math.sin(a) * 0.19,
        0.72,
        v + Math.cos(a) * 0.19,
        0xb98e63,
        0,
        a,
      );
      for (const s of [-1, 1])
        for (const t of [-1, 1])
          kit.pole(
            "metal",
            0.014,
            0.45,
            u + s * 0.16,
            0.22,
            v + t * 0.16,
            iron,
            0,
            0,
            0.014,
            5,
          );
    }
  }
  const decking = (x, z0, z1, w, y) => {
    kit.place(0, 0, 0);
    const n = Math.round((z1 - z0) / 0.24);
    for (let i = 0; i < n; i++)
      kit.box(
        "timber",
        w + (rand() - 0.5) * 0.06,
        0.06,
        0.215,
        x,
        y,
        z0 + (i + 0.5) * ((z1 - z0) / n),
        [0xc2a585, 0xb39678, 0xceb497][i % 3],
      );
    for (const s of [-1, 1]) {
      kit.box(
        "beam",
        0.16,
        0.2,
        z1 - z0,
        x + s * (w / 2 - 0.2),
        y - 0.14,
        (z0 + z1) / 2,
        0xa1886c,
      );
      for (let z = z0 + 1; z < z1; z += 3) {
        const b = height(x + (s * w) / 2, z);
        kit.pole(
          "beam",
          0.12,
          y + 0.65 - b + 0.5,
          x + s * (w / 2 + 0.02),
          (y + 0.65 + b - 0.5) / 2,
          z,
          0x9b8468,
        );
      }
    }
  };
  for (const p of piers) {
    decking(p.x, p.from, p.to, p.w, 1);
    if (p.tee) decking(p.x, p.to - 3, p.to, p.tee, 1.005);
  }
  for (const b of bridges) {
    kit.place(b.x, b.y, b.z, b.a);
    const n = 28,
      arc = (u) => 0.42 * Math.cos((Math.abs(u) / (b.w / 2)) * (PI / 2));
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n - 0.5) * (b.w + 0.4),
        t = Math.atan2(arc(u + 0.1) - arc(u - 0.1), 0.2);
      kit.box(
        "cobble",
        (b.w + 0.4) / n + 0.03,
        0.2,
        b.d,
        u,
        arc(u) - 0.12,
        0,
        0xd9d4ca,
        0,
        0,
        t,
      );
      for (const s of [-1, 1]) {
        kit.box(
          "stone",
          (b.w + 0.4) / n + 0.03,
          0.95,
          0.32,
          u,
          arc(u) + 0.4,
          s * (b.d / 2 - 0.05),
          0xd8d0c2,
          0,
          0,
          t,
        );
        kit.box(
          "stone",
          (b.w + 0.4) / n + 0.04,
          0.12,
          0.42,
          u,
          arc(u) + 0.92,
          s * (b.d / 2 - 0.05),
          0xe6dfd2,
          0,
          0,
          t,
        );
      }
    }
    const ring = [];
    for (let i = 0; i <= 14; i++) {
      const a = PI - (i / 14) * PI;
      ring.push([Math.cos(a) * 2.7, -1.75 + Math.sin(a) * 1.6]);
    }
    const face = [
      [-b.w / 2, -0.05],
      [-b.w / 2, -2.6],
      [-2.7, -2.6],
      ...ring,
      [2.7, -2.6],
      [b.w / 2, -2.6],
      [b.w / 2, -0.05],
      [2, 0.3],
      [0, 0.4],
      [-2, 0.3],
    ];
    for (const s of [-1, 1])
      kit.add(
        "stone",
        prism(face, 0.3),
        0,
        0,
        s * (b.d / 2 - 0.06),
        0,
        0,
        0,
        0xcfc6b8,
      );
  }
  // Bandstand.
  const by = height(bandstand.x, bandstand.z);
  kit.place(bandstand.x, by, bandstand.z);
  kit.add(
    "stone",
    new T.CylinderGeometry(3.6, 3.8, 0.55, 8),
    0,
    0.17,
    0,
    0,
    PI / 8,
    0,
    0xd8cfc0,
  );
  kit.add(
    "timber",
    new T.CylinderGeometry(3.45, 3.45, 0.06, 8),
    0,
    0.45,
    0,
    0,
    PI / 8,
    0,
    0xc7a27a,
  );
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4 + PI / 8,
      x = bandstand.r * Math.sin(a),
      z = bandstand.r * Math.cos(a);
    kit.box("beam", 0.16, 2.9, 0.16, x, 1.9, z, 0xe6d9c2, 0, a);
    const m = a + PI / 8;
    if (i !== 7) {
      const r = bandstand.r * Math.cos(PI / 8),
        l = 2 * bandstand.r * Math.sin(PI / 8);
      kit.box(
        "beam",
        l,
        0.08,
        0.08,
        r * Math.sin(m),
        1.35,
        r * Math.cos(m),
        0xe6d9c2,
        0,
        m,
      );
      for (let k = -4; k <= 4; k++)
        kit.box(
          "beam",
          0.05,
          0.85,
          0.05,
          r * Math.sin(m) + k * 0.27 * Math.cos(m),
          0.92,
          r * Math.cos(m) - k * 0.27 * Math.sin(m),
          0xe6d9c2,
          0,
          m,
        );
    }
  }
  kit.add(
    "shingle",
    new T.ConeGeometry(4.5, 1.9, 8, 1),
    0,
    4.25,
    0,
    0,
    PI / 8,
    0,
    0xb3a48e,
  );
  kit.ball("metal", 0.18, 0, 5.3, 0, 0xb79a5a);
  // Playground.
  const [px, pz] = [-95, 7];
  ground(px, pz);
  for (const s of [-1, 1])
    for (const t of [-1, 1])
      kit.pole("beam", 0.07, 2.9, s * 1.9, 1.3, t * 0.65, 0xb98e63, -t * 0.42);
  kit.pole("beam", 0.07, 4.2, 0, 2.55, 0, 0xb98e63, 0, PI / 2);
  for (const s of [-0.9, 0.9]) {
    kit.box("timber", 0.5, 0.05, 0.22, s, 0.5, 0, 0x8a4038);
    for (const t of [-1, 1])
      kit.pole(
        "metal",
        0.012,
        2.05,
        s + t * 0.23,
        1.53,
        0,
        0x555555,
        0,
        0,
        0.012,
        5,
      );
  }
  ground(px + 5.4, pz + 1, 0.5);
  for (const s of [-0.7, 0.7])
    for (const t of [-0.7, 0.7])
      kit.box("beam", 0.13, 3.2, 0.13, s, 1.6, t, 0xb98e63);
  kit.box("timber", 1.6, 0.08, 1.6, 0, 1.6, 0, 0xc59a6f);
  for (const s of [-1, 1])
    kit.box(
      "shingle",
      1.15,
      0.06,
      1.9,
      s * 0.45,
      3.4,
      0,
      0xa09382,
      0,
      0,
      -s * 0.75,
    );
  kit.box("metal", 0.6, 0.04, 2.9, 0, 0.85, 1.95, 0xa8b0b4, 0.56);
  for (let i = 0; i < 5; i++)
    kit.box("beam", 0.9, 0.06, 0.08, 0, 0.3 + i * 0.3, -0.78, 0xb98e63);
  ground(px + 1, pz + 5.5);
  kit.box("timber", 3, 0.08, 0.28, 0, 0.55, 0, 0x4f6b52, 0, 0, 0.16);
  kit.pole("stone", 0.18, 0.5, 0, 0.25, 0, 0xaaaaaa);
  // Football pitch goals and markings.
  for (const s of [-1, 1]) {
    ground(pitch.x + s * (pitch.w / 2 - 1), pitch.z);
    for (const t of [-1.8, 1.8])
      kit.pole("trim", 0.05, 2.1, 0, 1.05, t, 0xf0f0ea);
    kit.pole("trim", 0.05, 3.6, 0, 2.1, 0, 0xf0f0ea, PI / 2);
    kit.pole("trim", 0.03, 3.6, s * 0.9, 0.05, 0, 0xf0f0ea, PI / 2);
    for (const t of [-1.8, 1.8])
      kit.box(
        "trim",
        2.3,
        0.04,
        0.04,
        s * 0.45,
        1.05,
        t,
        0xf0f0ea,
        0,
        0,
        -s * 1.17,
      );
  }
  // Allotments: raised beds, rows of vegetables, a pumpkin with ambitions.
  for (let r = 0; r < 4; r++) {
    const z = allotment.z - 3 + r * 2;
    ground(allotment.x, z);
    kit.box("timber", 11.6, 0.35, 1.3, 0, 0.08, 0, 0xa8845f);
    kit.box("leaf", 11.4, 0.05, 1.15, 0, 0.27, 0, 0x4a3625);
    for (let i = 0; i < 30; i++) {
      const x = -5.4 + i * 0.37;
      for (const t of [-0.3, 0.3])
        kit.ball(
          "leaf",
          [0.13, 0.17, 0.1, 0.15][r] * (0.8 + rand() * 0.5),
          x + rand() * 0.1,
          0.36,
          t + rand() * 0.1,
          [0x5b7d35, 0x3f6330, 0x7c9a4a, 0x52702f][r],
          r === 1 ? 1 : 0,
        );
    }
    if (r === 3)
      for (const x of [-4.4, -1.1, 0.6, 3.8])
        kit.ball("leaf", x === 0.6 ? 0.42 : 0.22, x, 0.5, 0.1, 0xc9701f, 2);
  }
  // Farmyard.
  ground(124.5, -34);
  kit.box("beam", 2.6, 0.5, 0.8, 0, 0.4, 0, 0xa1886c);
  for (let i = 0; i < 6; i++) {
    ground(
      141 - (i % 3) * 1.9,
      -35 + Math.floor(i / 3) * 0.2 + (i > 2 ? 0 : 0),
    );
    kit.pole(
      "cloth",
      0.75,
      1.3,
      0,
      0.75 + Math.floor(i / 3) * 1.4,
      0,
      0xc9ab62,
      PI / 2,
      0,
      0.75,
      18,
    );
  }
  // Churchyard.
  const ch = blocks.find((b) => b.key === "church");
  for (let i = 0; i < 22; i++) {
    const [x, z] = local(
      [ch.x, ch.z, ch.a],
      -11.5 - (i % 3) * 2 + rand() * 0.4,
      -7 + Math.floor(i / 3) * 1.9 + rand() * 0.4,
    );
    ground(x, z, (rand() - 0.5) * 0.3);
    if (i % 4 === 0) {
      kit.box("stone", 0.13, 1.1, 0.12, 0, 0.5, 0, 0xb5b0a4);
      kit.box("stone", 0.6, 0.13, 0.12, 0, 0.72, 0, 0xb5b0a4);
    } else {
      kit.box(
        "stone",
        0.6,
        0.75,
        0.14,
        0,
        0.3,
        0,
        [0xb5b0a4, 0xa39e92, 0xc4bfb2][i % 3],
        (rand() - 0.5) * 0.1,
      );
      kit.add(
        "stone",
        new T.CylinderGeometry(0.3, 0.3, 0.14, 14, 1),
        0,
        0.67,
        0,
        PI / 2,
        0,
        0,
        0xb5b0a4,
      );
    }
  }
  // The lookout railing.
  for (let i = 0; i <= 6; i++) {
    const x = -61 + i * 1.7;
    ground(x, -145.2);
    kit.box("beam", 0.12, 1.2, 0.12, 0, 0.5, 0, 0xa1886c);
    if (i < 6)
      for (const y of [0.55, 1])
        kit.box("beam", 1.7, 0.09, 0.06, 0.85, y, 0, 0xa1886c);
  }
  // Boats at the moorings, plus one under repair.
  const boat = (kit, x, z, a, color, l = 3.8, sail = false, y = 0.02) => {
    kit.place(x, y, z, a);
    const rows = 11,
      rim = 13,
      pos = [],
      uv = [],
      idx = [];
    for (let i = 0; i <= rows; i++) {
      const t = i / rows,
        w =
          0.72 *
          Math.pow(Math.sin(Math.min(1, t * 0.86 + 0.16) * PI), 0.62) *
          (l / 3.8),
        lift = 0.18 * Math.pow(Math.abs(t - 0.42) * 1.7, 2.2);
      for (let j = 0; j <= rim; j++) {
        const q = (j / rim) * PI;
        pos.push(
          -Math.cos(q) * w,
          0.46 + lift - Math.pow(Math.sin(q), 0.7) * 0.62,
          (t - 0.5) * l,
        );
        uv.push(t * l, (j / rim) * 1.8);
        if (i && j) {
          const c = i * (rim + 1) + j;
          idx.push(c - rim - 2, c - 1, c, c - rim - 2, c, c - rim - 1);
        }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    kit.add("hull", g, 0, 0, 0, 0, 0, 0, color);
    for (const q of [-0.2, 0.22])
      kit.box("timber", 1.25 * (l / 3.8), 0.05, 0.28, 0, 0.32, q * l, 0xc59a6f);
    if (sail) {
      kit.pole("beam", 0.045, l * 1.35, 0, l * 0.72, l * 0.08, 0xc59a6f);
      kit.pole("beam", 0.03, l * 0.55, 0, 0.95, -l * 0.17, 0xc59a6f, PI / 2);
      const s = new T.BufferGeometry();
      s.setAttribute(
        "position",
        new T.Float32BufferAttribute(
          [
            0,
            1,
            l * 0.06,
            0,
            1.02,
            -l * 0.42,
            0.12,
            l * 1.34,
            l * 0.06,
            0,
            0.9,
            l * 0.14,
            0,
            l * 1.2,
            l * 0.1,
            0.1,
            0.75,
            l * 0.46,
          ],
          3,
        ),
      );
      s.setAttribute(
        "uv",
        new T.Float32BufferAttribute(new Array(12).fill(0), 2),
      );
      s.computeVertexNormals();
      kit.add("cloth", s, 0, 0, 0, 0, 0, 0, 0xeee6d4);
    }
  };
  materials.hull = materials.timber.clone();
  materials.hull.side = T.DoubleSide;
  weathered(materials.hull);
  // Each moored boat rides the water on its own.
  const riding = moored.map(([x, z, a, color, l, sail]) => {
    const own = new Kit();
    boat(own, 0, 0, 0, color, l, sail);
    const o = own.build(materials);
    o.position.set(x, 0, z);
    o.rotation.set(0, a, 0, "YXZ");
    scene.add(o);
    return { o, a, l, k: x * 0.7 + z };
  });
  boat(
    kit,
    33,
    shore(33) - 2.4,
    1.9,
    0xb98e63,
    3.6,
    false,
    height(33, shore(33) - 2.4) + 0.12,
  );
  boat(
    kit,
    -96,
    shore(-96) - 1.6,
    1.2,
    0x5e7f8c,
    3.4,
    false,
    height(-96, shore(-96) - 1.6) + 0.1,
  );

  // Swim platform ladder and beach huts.
  for (let i = 0; i < 3; i++) {
    const x = -106 + i * 3.2,
      z = shore(x) - 12.6;
    ground(x, z);
    kit.box(
      "timber",
      2,
      2.1,
      1.8,
      0,
      1.1,
      0,
      [0xd9c7a6, 0x9fb3b3, 0xc98f7c][i],
    );
    for (const s of [-1, 1])
      kit.box(
        "shingle",
        1.4,
        0.07,
        2.3,
        s * 0.55,
        2.5,
        0,
        0xa09382,
        0,
        0,
        -s * 0.6,
      );
    kit.box("trim", 0.8, 1.7, 0.05, 0, 0.95, 0.92, 0xf0ebdf);
  }
  // Market stalls on the square.
  for (const [x, z, c, a] of [
    [12.4, 16.2, 0x4d6146, -0.5],
    [-14.6, 10.6, 0x8c3f2f, 1.4],
  ]) {
    ground(x, z, a);
    kit.box("timber", 2.4, 0.85, 1, 0, 0.42, 0, 0xb98e63);
    for (const s of [-1.15, 1.15])
      for (const t of [-0.45, 0.55])
        kit.box("beam", 0.07, 2.3, 0.07, s, 1.15, t, 0xb98e63);
    for (let i = 0; i < 6; i++)
      kit.box(
        "cloth",
        0.44,
        0.03,
        1.7,
        -1.1 + i * 0.44,
        2.36,
        0.1,
        i % 2 ? 0xeee4d0 : c,
        0.2,
      );
    for (let i = 0; i < 4; i++)
      for (let k = 0; k < 14; k++)
        kit.ball(
          "leaf",
          0.075,
          -0.85 + i * 0.57 + (rand() - 0.5) * 0.4,
          0.92 + rand() * 0.07,
          (rand() - 0.5) * 0.7,
          [0xa92b22, 0xc98a2a, 0x7c9a3c, 0xd2702c][i],
          1,
        );
  }
  const root = kit.build(materials);
  scene.add(root);

  const pool = new T.Mesh(
    new T.CircleGeometry(2.05, 8),
    new T.MeshStandardMaterial({
      color: 0x52777a,
      roughness: 0.06,
      metalness: 0.2,
      normalMap: waves,
      normalScale: new T.Vector2(0.16, 0.16),
      transparent: true,
      opacity: 0.88,
      envMapIntensity: 1.6,
    }),
  );
  pool.rotation.x = -PI / 2;
  pool.position.set(fountain[0], plazaLevel + 0.6, fountain[1]);
  scene.add(pool);
  // Falling water as droplets along simple arcs.
  const drops = new T.InstancedMesh(
    new T.IcosahedronGeometry(0.022, 0),
    new T.MeshStandardMaterial({
      color: 0xdff0f4,
      roughness: 0.1,
      emissive: 0x6f8a92,
      emissiveIntensity: 0.35,
    }),
    260,
  );
  drops.frustumCulled = false;
  scene.add(drops);
  // Chimney smoke.
  const puff = paint(64, 64, (g) => {
      const q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      q.addColorStop(0, "rgba(255,255,255,.55)");
      q.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = q;
      g.fillRect(0, 0, 64, 64);
    }),
    smoke = [];
  blocks.forEach((b, i) => {
    if (b.kind !== "home" || i % 3) return;
    const [x, z] = local([b.x, b.z, b.a], b.w * 0.24, -b.d * 0.18);
    for (let k = 0; k < 7; k++) {
      const s = new T.Sprite(
        new T.SpriteMaterial({
          map: puff,
          transparent: true,
          depthWrite: false,
          color: 0xdadde0,
        }),
      );
      s.userData = {
        x,
        y: b.y + (b.floors > 1 ? 10 : 7.4),
        z,
        k: k / 7 + i * 0.13,
      };
      smoke.push(s);
      scene.add(s);
    }
  });
  // Livestock and lake birds.
  const herd = [];
  // Biscuit moves about, and lives in dog.js.
  const place = async (name, list, scale) => {
    const src = (await model(`people/${name}.glb`)).scene;
    const map = texture(`people/${name}_body.webp`, true, false);
    map.flipY = true;
    const { clone } = await import("three/examples/jsm/utils/SkeletonUtils.js");
    for (const [x, z, a, float] of list) {
      const o = clone(src);
      o.traverse((n) => {
        if (n.isMesh) {
          n.material = new T.MeshStandardMaterial({
            map,
            roughness: 0.9,
            alphaTest: 0.4,
          });
          n.castShadow = true;
        }
      });
      o.scale.setScalar(0.01 * scale);
      o.position.set(x, float ? 0 : height(x, z), z);
      o.rotation.y = a;
      scene.add(o);
      const neck = o.getObjectByName("cow_Neck");
      herd.push({
        o,
        x,
        z,
        a,
        float,
        neck,
        px: 0,
        pz: 0,
        rest: neck?.quaternion.clone(),
        k: herd.length * 1.7,
      });
    }
  };
  const ready = Promise.all([
    place(
      "Cow_Brown_01",
      [
        [127, -52, 0.6],
        [138, -44, 2.4],
        [142, -57, 4],
      ],
      1,
    ),
    place(
      "Cow_Black_01",
      [
        [131, -42, 5],
        [122, -57, 1.4],
      ],
      1,
    ),
    place(
      "Goat_White_01",
      [
        [146, -40, 1],
        [144.5, -41.5, 3],
      ],
      1,
    ),
    place(
      "Sheep_White_01",
      [
        [146, -51, 2],
        [148, -53, 0.4],
        [145.4, -54, 5],
      ],
      1,
    ),
    place("Horse_Brown_01", [[121, -39, 2.2]], 1),

    place(
      "Bird_Duck_Male_01",
      [
        [-22, shore(-22) + 5, 1, 1],
        [-24, shore(-22) + 6.5, 1.3, 1],
        [66, shore(66) + 6, 4, 1],
      ],
      1,
    ),
    place(
      "Bird_Duck_Female_01",
      [
        [-20.6, shore(-22) + 6.4, 1.1, 1],
        [64.4, shore(66) + 5, 4.2, 1],
      ],
      1,
    ),
  ]);
  const m = new T.Matrix4(),
    turn = new T.Quaternion(),
    axis = new T.Vector3(0, 0, 1);
  // Every lamp throws a soft pool on the ground after dark.
  const pools = new T.InstancedMesh(
    new T.PlaneGeometry(15, 15).rotateX(-PI / 2),
    new T.MeshBasicMaterial({
      map: paint(128, 128, (g) => {
        const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        r.addColorStop(0, "rgba(255,170,80,1)");
        r.addColorStop(0.25, "rgba(255,140,56,.42)");
        r.addColorStop(1, "rgba(255,120,40,0)");
        g.fillStyle = r;
        g.fillRect(0, 0, 128, 128);
      }),
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -8,
      polygonOffsetUnits: -40,
      fog: false,
    }),
    lamps.length,
  );
  lamps.forEach(([x, z], i) => {
    const up = new T.Vector3(
      height(x - 3, z) - height(x + 3, z),
      6,
      height(x, z - 3) - height(x, z + 3),
    ).normalize();
    pools.setMatrixAt(
      i,
      new T.Matrix4().compose(
        new T.Vector3(x, height(x, z) + 0.12, z),
        new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), up),
        new T.Vector3(1, 1, 1),
      ),
    );
  });
  pools.frustumCulled = false;
  scene.add(pools);
  // A few real lights follow the viewer from lamp to lamp.
  const glows = Array.from({ length: 6 }, () => {
    const l = new T.PointLight(0xffb866, 0, 17, 1.7);
    scene.add(l);
    return l;
  });
  let sorted = 0;
  return {
    ready,
    herd,
    update(t, night, focus, camera, { dt, visitor, stir }) {
      for (const { o, a, l, k } of riding) {
        const slow = 4 / l;
        o.position.y = 0.02 + Math.sin(t * 0.9 * slow + k) * 0.022;
        o.rotation.set(
          Math.sin(t * 0.75 * slow + k * 2) * 0.014,
          a + Math.sin(t * 0.11 + k) * 0.06,
          Math.sin(t * 1.05 * slow + k) * 0.032,
        );
      }
      for (let i = 0; i < drops.count; i++) {
        const p = (t * 0.9 + i * 0.618) % 1,
          a = (i % 8) * (PI / 4),
          r = 0.75 + p * 0.95;
        m.makeTranslation(
          fountain[0] + Math.sin(a) * r,
          plazaLevel + 1.62 + p * 0.35 - p * p * 1.4,
          fountain[1] + Math.cos(a) * r,
        );
        drops.setMatrixAt(i, m);
      }
      drops.instanceMatrix.needsUpdate = true;
      for (const s of smoke) {
        const u = s.userData,
          p = (t * 0.055 + u.k) % 1;
        s.position.set(
          u.x + p * 2.6 + Math.sin(t * 0.3 + u.k * 9) * p,
          u.y + p * 6,
          u.z + p * 1.1,
        );
        s.scale.setScalar(0.5 + p * 2.7);
        s.material.opacity = 0.3 * Math.sin(p * PI) * (1 - night * 0.6);
      }
      for (const h of herd) {
        if (h.float) {
          const o = h.o.position,
            dx = o.x - visitor[0],
            dz = o.z - visitor[1],
            d = Math.hypot(dx, dz) || 1,
            // Ducks keep their distance, and drift back once you have gone.
            shy = d < 5.5 ? (1 - d / 5.5) * 2.4 : 0,
            fx = (dx / d) * shy - h.px * 0.07,
            fz = (dz / d) * shy - h.pz * 0.07;
          if (height(o.x + fx * 0.4, o.z + fz * 0.4) < -0.2) {
            h.px += fx * dt;
            h.pz += fz * dt;
          }
          o.x = h.x + Math.sin(t * 0.11 + h.k) * 2.4 + h.px;
          o.z = h.z + Math.cos(t * 0.08 + h.k) * 1.6 + h.pz;
          o.y = -0.03 + Math.sin(t * 1.6 + h.k) * 0.015;
          const way =
            shy > 0.15
              ? Math.atan2(fx, fz)
              : h.a + Math.sin(t * 0.09 + h.k) * 0.8;
          h.o.rotation.y +=
            Math.atan2(
              Math.sin(way - h.o.rotation.y),
              Math.cos(way - h.o.rotation.y),
            ) *
            (1 - Math.exp(-dt * (shy ? 4 : 1)));
          stir.hull(h, o.x, o.z, h.o.rotation.y, 0.3, 0.24, 0.02, 0.2);
        } else if (h.neck) {
          turn.setFromAxisAngle(
            axis,
            0.45 * Math.max(0, Math.sin(t * 0.18 + h.k)),
          );
          h.neck.quaternion.copy(h.rest).multiply(turn);
        }
      }
      if (night > 0.02 && t - sorted > 0.7) {
        sorted = t;
        const list = lamps
          .map((l) => [Math.hypot(l[0] - focus.x, l[1] - focus.z), l])
          .sort((a, b) => a[0] - b[0]);
        glows.forEach((g, i) => {
          const [x, z] = list[i][1];
          g.position.set(x, height(x, z) + 3.5, z);
        });
      }
      for (const g of glows) g.intensity = night * 16;
      pools.visible = night > 0.02;
      pools.material.opacity = night * 0.85;
    },
  };
}
