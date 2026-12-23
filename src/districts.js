import * as T from "three";
import {
  blocks,
  canal,
  bridges,
  parked,
  grove,
  roads,
  umbrellas,
  bounds,
  coast,
  piers,
  dunes,
} from "./town.js";
const pi = Math.PI;
const ivory = 0xffedca,
  teal = 0x246d68,
  terra = 0xc45338,
  blue = 0x3c647e,
  timber = 0x92512f,
  trim = 0xffffed,
  glass = 0x294c57,
  dark = 0x2d4249;
export function buildDistricts({
  box,
  at,
  ball,
  put,
  cyl,
  mesh,
  sign,
  occlude,
  rand,
  pick,
  shade,
  leaf,
  cylinder,
  taper,
  paving,
}) {
  const { west, north, south } = bounds;
  const grass = 0x95bb55;
  const ground = paving();
  ground.repeat.set(0.12, 0.12);
  const pavingMat = new T.MeshStandardMaterial({ map: ground });
  function shore(points) {
    const shape = new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z)));
    const geo = new T.ShapeGeometry(shape);
    mesh(geo, pavingMat, 0, 0, 0, -pi / 2);
    for (let i = 0; i < points.length; i++) {
      const [x, z] = points[i],
        [a, b] = points[(i + 1) % points.length];
      const length = Math.hypot(x - a, z - b);
      at((x + a) / 2, 0, (z + b) / 2, -Math.atan2(b - z, a - x), () => {
        box(0xc29671, 0, -0.78, 0, length, 1.55, 0.2);
        box(ivory, 0, -0.095, 0, length, 0.18, 0.28);
      });
    }
  }
  shore([
    [west, north],
    [canal - 3, north],
    [canal - 3, south],
    [west, south],
  ]);
  shore([
    [canal + 3, north],
    [coast(north), north],
    [coast(south), south],
    [canal + 3, south],
  ]);
  // Bathing coves along the eastern shoreline.
  at(8.85, 0, 0, -Math.atan(0.65), () => {
    for (const [v, w, d] of dunes) {
      put(cylinder, 0xf2cf86, 0, -0.7, v, d, 1.39, w);
      put(cylinder, 0xe4b779, 0, -1, v, d + 0.5, 1.18, w + 0.4);
    }
  });
  for (const [x, z] of umbrellas)
    at(x, 0, z, 0.45, () => {
      const hue = pick([0xe25538, 0x23828d, 0xffa525]);
      cyl(timber, 0, 1.16, 0, 0.04, 2.35);
      cyl(hue, 0, 2.1, 0, 1.45, 0.48, new T.ConeGeometry(1, 1, 10));
      cyl(trim, 0, 1.86, 0, 1.45, 0.09);
      box(hue, 1, 0.02, 0, 0.9, 0.03, 2.1);
      for (let j of [-1, 1]) box(trim, 1, 0.04, j * 0.86, 0.88, 0.02, 0.15);
    });
  for (const [x, w, l] of piers) {
    for (let j = 0; j < l * 3; j++)
      box(shade(timber), x, -0.125, 36 + j / 3, w, 0.25, 0.321);
    for (let j = 0; j < l; j += 2)
      for (const s of [-1, 1])
        cyl(0x70462f, x + (s * w) / 2, -0.46, 36 + j, 0.15, 2);
  }
  function boat(x, z, a, hue, sail) {
    at(x, -1.24, z, a, () => {
      ball(ivory, 0, 0, 0, 1.12, 0.66, 2.62);
      ball(hue, 0, 0.26, 0, 1.08, 0.51, 2.53);
      ball(ivory, 0, 0.44, 0, 0.98, 0.46, 2.34);
      box(timber, 0, 0.89, 0.2, 1.35, 0.14, 2.6);
      if (sail) {
        cyl(timber, 0, 3, 0, 0.055, 5);
        const geo = new T.BufferGeometry();
        geo.setAttribute(
          "position",
          new T.Float32BufferAttribute(
            [
              0, 1.44, 1.85, 0, 1.44, 0, 0, 5.26, 0, 0, 1.47, -0.19, 0, 1.47,
              -1.53, 0, 4.6, -0.19,
            ],
            3,
          ),
        );
        geo.computeVertexNormals();
        mesh(
          geo,
          new T.MeshStandardMaterial({ color: trim, side: T.DoubleSide }),
          0,
          0,
          0,
        );
      } else {
        box(trim, 0, 1.35, 0.4, 1.28, 1, 1.4);
        box(glass, 0, 1.59, 0.4, 1.31, 0.41, 1.44);
        box(hue, 0, 1.91, 0.4, 1.57, 0.11, 1.62);
      }
    });
  }
  for (let [x, w, l] of piers)
    for (const s of [-1, 1])
      boat(
        x + s * (w / 2 + 1.72),
        36 + l * 0.54,
        0.12 * s,
        pick([terra, blue, teal]),
        s < 0,
      );
  for (const [x, z] of [
    [-34, -34],
    [-34, 3],
    [-34, 26],
    [35, -21],
    [11, 18],
    [-52, 51],
    [51, -41],
  ])
    boat(x, z, x === -34 ? 0.12 : 1.2, pick([terra, blue, teal]), z > 8);
  // Streets, surface markings, bridges, parked cars.
  for (const [x, z, u, v] of roads) {
    const length = Math.hypot(x - u, z - v);
    at((x + u) / 2, 0, (z + v) / 2, x === u ? pi / 2 : 0, () => {
      box(0xb6a899, 0, 0.006, 0, length, 0.014, 6.1);
      box(0x697578, 0, 0.018, 0, length, 0.013, 4.96);
      for (let j = -length / 2 + 0.7; j < length / 2; j += 2.3)
        box(0xffefcb, j, 0.028, 0, 1.1, 0.008, 0.072);
      for (let s of [-1, 1])
        box(ivory, 0, 0.029, s * 2.32, length, 0.01, 0.065);
      for (let j = -length / 2 + 2; j < length / 2; j += 13)
        for (let s of [-1, 1]) {
          const side = s * 2.8;
          cyl(dark, j, 1.49, side, 0.052, 3);
          cyl(dark, j, 0.28, side, 0.122, 0.55);
          cyl(0xffca65, j, 3.05, side, 0.2, 0.44);
          cyl(dark, j, 3.34, side, 0.28, 0.18, taper);
        }
    });
  }
  for (const z of bridges) {
    for (const x of [-53, -34, -15])
      for (let s of [-1, 1])
        for (let j = -4; j <= 4; j++)
          box(trim, x + s * 3.7, 0.043, j * 0.48 + z, 1.28, 0.01, 0.24);
    box(0xad8064, canal, -0.45, z, 6, 0.86, 6);
    for (const s of [-1, 1]) {
      box(ivory, canal, 0.83, z + s * 2.78, 6.4, 0.15, 0.22);
      for (let x = -3; x <= 3; x++)
        box(0xd5bb93, canal + x, 0.4, z + s * 2.78, 0.28, 0.86, 0.3);
    }
  }
  for (const [x, z, a] of parked)
    at(x, 0, z, (a * pi) / 2, () => {
      const c = pick([0xee6a42, 0xeab732, 0x608fb6, 0x21785f, 0xece9db]);
      box(c, 0, 0.57, 0, 3.41, 0.61, 1.55);
      box(glass, -0.08, 1.05, 0, 2.13, 0.57, 1.48);
      box(c, -0.08, 1.38, 0, 2.16, 0.13, 1.5);
      box(c, -0.19, 1.11, 0, 0.088, 0.56, 1.51);
      for (const s of [-1, 1]) {
        box(ivory, s * 1.7, 0.44, 0, 0.09, 0.15, 1.47);
        for (const j of [-1, 1]) {
          put(
            cylinder,
            0x232937,
            s * 1.11,
            0.37,
            j * 0.74,
            0.336,
            0.2,
            0.336,
            pi / 2,
          );
          put(
            cylinder,
            0x9fa7aa,
            s * 1.11,
            0.37,
            j * 0.855,
            0.18,
            0.05,
            0.18,
            pi / 2,
          );
          box(
            s > 0 ? ivory : terra,
            s * 1.71,
            0.69,
            j * 0.5,
            0.061,
            0.21,
            0.31,
          );
        }
      }
      occlude(0, 0, 5, 2.7);
    });
  // A green belt with walking paths, a lily pond, garden beds and court.
  box(grass, -53, 0.006, -1, 30, 0.01, 27);
  for (let x of [-54, -51]) box(0xe9c991, x, 0.021, -1, 1.42, 0.014, 27);
  for (let z of [-2, 9.5]) box(0xe9c991, -53, 0.022, z, 30, 0.012, 1.62);
  put(cylinder, ivory, -60, 0.05, -7, 4.47, 0.17, 3.29);
  put(cylinder, 0x359eaa, -60, 0.146, -7, 4.24, 0.04, 3.06);
  for (let i = 0; i < 27; i++) {
    const a = i * 2.4,
      r = rand() * 0.6 + 0.38;
    cyl(
      0x528544,
      -60 + Math.sin(a) * 3.9 * r,
      0.18,
      -7 + Math.cos(a) * 2.66 * r,
      0.19,
      0.04,
    );
  }
  for (let j = 0; j < 4; j++) {
    box(0x835234, -63, 0.18, -13 + j * 0.69, 5, 0.28, 0.58);
    for (let i = 0; i < 13; i++)
      put(
        leaf,
        pick([0x5b963d, 0xb3c43d, 0xe35744]),
        -65.4 + i * 0.39,
        0.4,
        -13 + j * 0.69,
        0.23,
        0.24,
        0.23,
      );
  }
  at(-45.5, 0, 5, 0, () => {
    box(0xc56949, 0, 0.03, 0, 10, 0.05, 6.55);
    for (const s of [-1, 1]) {
      box(trim, s * 4.79, 0.065, 0, 0.08, 0.01, 6.23);
      box(trim, 0, 0.065, s * 3.12, 9.62, 0.01, 0.08);
      box(0x387d80, s * 3.57, 0.065, 0, 2.39, 0.01, 2.4);
      cyl(dark, 5 * s, 1.57, 0, 0.059, 3.1);
      box(trim, 4.85 * s, 3, 0, 0.11, 1, 1.7);
      mesh(
        new T.TorusGeometry(0.32, 0.045, 6, 20),
        new T.MeshStandardMaterial({ color: terra }),
        s * 4.43,
        2.73,
        0,
        pi / 2,
      );
    }
    box(trim, 0, 0.065, 0, 0.08, 0.01, 6.27);
    mesh(
      new T.TorusGeometry(0.96, 0.045, 6, 24),
      new T.MeshStandardMaterial({ color: trim }),
      0,
      0.075,
      0,
      pi / 2,
    );
  });
  for (const [x, z] of grove) {
    const h = 2.7 + rand() * 1.8;
    cyl(timber, x, h * 0.38, z, 0.16, h * 0.78, taper);
    occlude(x, z, 3.9);
    const c = pick([
      0x4b853c, 0x729d31, 0x80a933, 0x388452, 0xd28838, 0x54893f,
    ]);
    if (rand() < 0.25)
      put(leaf, shade(0x24603f), x, h * 0.88, z, 0.93, 2.52, 0.93);
    else {
      put(leaf, c, x, h * 0.84, z, 1.63, 1.54, 1.59);
      for (let j = 0; j < 26; j++) {
        const angle = rand() * pi * 2,
          y = rand() * 2 - 1,
          r = Math.sqrt(1 - y * y) * 1.3;
        put(
          leaf,
          shade(c, 0.66),
          x + Math.sin(angle) * r,
          h * 0.84 + y * 1.19,
          z + Math.cos(angle) * r,
          0.61,
          0.62,
          0.66,
          j,
          angle,
        );
      }
    }
  }
  // Civic and residential architecture.
  const clockFace = (x, y, z) => {
    put(cylinder, dark, x, y, z, 1.14, 0.2, 1.14, pi / 2);
    put(cylinder, ivory, x, y, z + 0.115, 1.03, 0.06, 1.03, pi / 2);
    for (let i = 0; i < 12; i++)
      box(
        dark,
        x + 0.85 * Math.sin((i * pi) / 6),
        y + 0.85 * Math.cos((i * pi) / 6),
        z + 0.16,
        0.07,
        0.18,
        0.036,
        0,
        0,
        (-i * pi) / 6,
      );
    box(dark, x - 0.2, y + 0.16, z + 0.18, 0.64, 0.084, 0.06, 0, 0, -0.7);
    box(dark, x + 0.15, y + 0.33, z + 0.2, 0.09, 0.84, 0.06, 0, 0, -0.43);
  };
  const pyramid = new T.ConeGeometry(1, 1, 4);
  for (const [index, b] of blocks.entries())
    at(b.x, 0, b.z, 0, () => {
      const { w, h, d, kind, name } = b,
        home = kind === "home",
        front = d / 2;
      const accent = pick([teal, blue, terra, 0x69803c, 0xae503a, 0x397e82]);
      const wall = home
        ? pick([0xf1be81, 0xffdcad, 0xf7dfc3, 0xffa482, 0x90c5bc, 0xf4c264])
        : kind === "fire"
          ? 0xde674e
          : pick([0xe7a873, 0xf3cf92, 0xffdaba, 0xf7b0a2, 0xb2d6cf]);
      const roof =
        kind === "hall"
          ? teal
          : pick([terra, 0xe0723d, 0xb9452e, 0x507480, 0xd55e38]);
      if (home) {
        box(0x9fbf5c, 0, 0.014, 0, w + 0.76, 0.021, d + 2.52);
        box(0xffddab, 0, 0.032, front + 0.7, 1.52, 0.04, 1.52);
        for (const side of [-1, 1]) {
          for (let j = 0; j < 6; j++)
            box(
              ivory,
              side * (1.19 + j * 0.36),
              0.32,
              front + 1.18,
              0.16,
              0.62,
              0.13,
            );
          box(ivory, side * 2.1, 0.39, front + 1.18, 2.23, 0.103, 0.11);
        }
      }
      box(wall, 0, h / 2, 0, w, h, d);
      box(ivory, 0, 0.21, 0, w + 0.09, 0.42, d + 0.11);
      box(ivory, 0, h, 0, w + 0.48, 0.25, d + 0.47);
      occlude(0, 0, w * 1.9, d * 2);
      const pitched =
        home || ["shop", "school", "shed", "library"].includes(kind);
      if (pitched) {
        for (let s of [-1, 1]) {
          const L = (d + 0.83) / 2,
            slope = Math.atan(1.27 / L);
          box(
            roof,
            0,
            h + 0.64,
            (s * L) / 2,
            w + 0.7,
            0.2,
            Math.hypot(L, 1.27),
            s * slope,
          );
          for (let j = 0; j < w + 0.53; j += 0.295)
            box(
              shade(roof, 0.55),
              j - w / 2 - 0.25,
              h + 0.75,
              (s * L) / 2,
              0.112,
              0.094,
              Math.hypot(L, 1.27),
              s * slope,
            );
        }
        box(roof, 0, h + 1.34, 0, w + 0.86, 0.31, 0.33);
        for (let j = 0; j < 6; j++)
          box(wall, 0, h + 0.13 + j * 0.175, 0, w, 0.18, (6 - j) * d * 0.132);
        box(ivory, -w * 0.28, h + 1.19, -0.65, 0.58, 1.68, 0.59);
        box(roof, -w * 0.28, h + 2.02, -0.65, 0.78, 0.19, 0.76);
      } else {
        box(roof, 0, h + 0.17, 0, w + 0.22, 0.27, d + 0.2);
        for (const j of [-1, 1]) {
          box(ivory, (j * w) / 2, h + 0.42, 0, 0.17, 0.52, d);
          box(ivory, 0, h + 0.42, (j * d) / 2, w, 0.52, 0.19);
        }
        box(0x8d9085, -w * 0.22, h + 0.48, 0, 1.51, 0.82, 1.27);
      }
      const levels = Math.max(1, Math.floor(h / 2.8));
      for (let l = 0; l < levels; l++) {
        const y = l * 2.83 + 1.72;
        for (let s of [-1, 1]) {
          for (const x of [w * 0.32, ...(l > 0 ? [0] : [])]) {
            if (x === 0 && s < 0) continue;
            box(ivory, x * s, y, front, 1.36, 1.72, 0.15);
            box(glass, x * s, y, front + 0.082, 1.12, 1.49, 0.12);
            box(ivory, x * s, y, front + 0.159, 0.054, 1.48, 0.043);
            box(ivory, x * s, y + 0.27, front + 0.16, 1.15, 0.062, 0.06);
            if (home)
              for (let k of [-1, 1])
                box(
                  accent,
                  x * s + k * 0.8,
                  y,
                  front + 0.091,
                  0.28,
                  1.63,
                  0.14,
                );
            box(ivory, x * s, y - 0.81, front + 0.12, 1.56, 0.16, 0.35);
            if (home && l === 0)
              for (let j = -2; j <= 2; j++)
                put(
                  leaf,
                  pick([0xe92754, 0xff7666, 0x587c38]),
                  x * s + j * 0.24,
                  y - 0.61,
                  front + 0.29,
                  0.19,
                  0.18,
                  0.2,
                );
          }
          for (const z of [-1.1, 1.1]) {
            box(ivory, (s * w) / 2, y, z, 0.13, 1.59, 1.1);
            box(glass, s * (w / 2 + 0.06), y, z, 0.08, 1.34, 0.91);
            box(accent, s * (w / 2 + 0.12), y + 0.72, z, 0.22, 0.12, 1.22);
          }
          box(glass, s * w * 0.24, y, -front, 0.9, 1.37, 0.08);
        }
      }
      box(ivory, 0, 1.18, front + 0.12, 1.54, 2.47, 0.19);
      box(accent, 0, 1.11, front + 0.21, 1.28, 2.27, 0.09);
      box(glass, 0, 1.62, front + 0.28, 0.91, 0.73, 0.063);
      ball(0xffcd62, 0.41, 1.06, front + 0.33, 0.061, 0.061, 0.061);
      if (home) {
        box(0xe7bd8d, 0, 0.071, front + 0.48, 1.8, 0.13, 0.83);
        for (const side of [-1, 1]) {
          box(
            0x7b9c39,
            side * w * 0.34,
            0.18,
            front + 0.61,
            w * 0.27,
            0.35,
            0.89,
          );
          for (let j = 0; j < 5; j++)
            put(
              leaf,
              shade(0x538537),
              side * w * 0.34 + j * 0.32 - 0.65,
              0.49,
              front + 0.67,
              0.38,
              0.43,
              0.39,
            );
        }
      } else {
        if (["shop", "shed", "hotel"].includes(kind)) {
          for (let j = 0; j < 15; j++) {
            const x = ((j - 7) * w) / 16,
              c = j % 2 ? ivory : accent;
            box(c, x, 2.73, front + 0.58, w / 16, 0.1, 1.45, 0.34);
            box(c, x, 2.43, front + 1.23, w / 16, 0.29, 0.081);
          }
        }
        sign(0, 3.31, front + 0.32, w * 0.88, 0.84, name, "#17403d", "#ffedc4");
      }
      if (kind === "clinic") {
        box(terra, 0, h + 0.97, 0, 0.64, 2.3, 0.62);
        box(terra, 0, h + 0.97, 0, 2.25, 0.6, 0.6);
      }
      if (kind === "hall") {
        for (let j of [-5.7, -3.5, 3.5, 5.7]) {
          cyl(ivory, j, 3.29, front + 0.26, 0.36, 6.6);
          cyl(trim, j, 0.42, front + 0.26, 0.54, 0.6);
        }
        box(ivory, 0, h + 0.14, front + 0.35, w + 1, 0.47, 1.18);
        box(0xefaa69, 0, h + 2.5, 0, 3.87, 5, 3.94);
        box(ivory, 0, h + 5, 0, 4.44, 0.42, 4.48);
        clockFace(0, h + 2.67, 2);
        put(pyramid, teal, 0, h + 6.9, 0, 3.23, 3.5, 3.23, 0, pi / 4);
        ball(0xffcd5c, 0, h + 8.86, 0, 0.33, 0.33, 0.33);
      }
    });
  at(-16, 0, 29, 0, () => {
    for (let i = 0; i < 6; i++)
      cyl(i % 2 ? 0xdc4833 : ivory, 0, 0.8 + i * 1.6, 0, 2 - i * 0.159, 1.64);
    cyl(dark, 0, 9.65, 0, 1.81, 0.32);
    cyl(0xffcb57, 0, 10.58, 0, 1.14, 1.58);
    for (let j = 0; j < 8; j++)
      cyl(
        dark,
        1.16 * Math.sin((j * pi) / 4),
        10.58,
        1.16 * Math.cos((j * pi) / 4),
        0.062,
        1.6,
      );
    cyl(terra, 0, 11.95, 0, 1.67, 1.46, new T.ConeGeometry(1, 1, 16));
  });
  at(-1, 0, -56, 0, () => {
    cyl(timber, 0, 0.19, 0, 1.9, 0.4);
    for (let i = 0; i < 8; i++)
      cyl(
        trim,
        Math.sin((i * pi) / 4) * 1.68,
        1.73,
        Math.cos((i * pi) / 4) * 1.68,
        0.084,
        3,
      );
    cyl(teal, 0, 4, 0, 2.6, 1.75, new T.ConeGeometry(1, 1, 8));
  });

  // The headland wraps around the north and west sides of the town.
  function pine(x, y, z, r) {
    cyl(timber, x, y + r, z, 0.16 * r, 2 * r);
    for (let j = 0; j < 3; j++)
      put(
        taper,
        shade(j === 2 ? 0x578342 : 0x2d6248),
        x,
        y + r * (1.8 + j * 0.77),
        z,
        r * (1.2 - j * 0.26),
        r * 1.85,
        r * (1.2 - j * 0.26),
      );
  }
  function cliff(x, z, r, h) {
    put(
      leaf,
      pick([0xb48966, 0xcda078, 0x9d806d, 0xd2ac86]),
      x,
      -0.75,
      z,
      r,
      h,
      r * 0.85,
      0.07,
      rand(),
      0.08,
    );
    put(
      leaf,
      shade(0x86a641),
      x,
      h * 0.61 - 0.61,
      z,
      r * 0.84,
      h * 0.42,
      r * 0.74,
    );
    if (rand() > 0.22) pine(x, h - 0.98, z, 0.65 + rand() * 0.83);
  }
  for (let j = 0; j < 140; j++) {
    const x = -73 + rand() * 114;
    if (Math.abs(x + 34) > 6)
      cliff(
        x,
        -66 - rand() * Math.max(4, 14 * Math.sin(x * 0.13)),
        2 + rand() * 3,
        2 + rand() * Math.max(1, 7 * Math.cos(x * 0.1)),
      );
  }
  for (let j = 0; j < 102; j++) {
    const z = -65 + rand() * 98;
    cliff(
      -73 - rand() * (7 + 4 * Math.cos(z * 0.17)),
      z,
      2 + rand() * 3.4,
      2 + rand() * Math.max(2, 6 * Math.sin(z * 0.1)),
    );
  }
  for (let j = 0; j < 115; j++) {
    const x = -69 + rand() * 54;
    if (piers.every(([a]) => Math.abs(a - x) > 4) && Math.abs(x + 34) > 3)
      put(
        leaf,
        shade(0xbfa787),
        x,
        -1,
        36 + rand(),
        1,
        0.56 + rand() * 0.64,
        1.46,
        rand(),
        rand(),
      );
  }
  for (const [x, z] of [
    [-93, -7],
    [51, -4],
    [30, 21],
    [-6, 56],
    [-85, 45],
    [15, 43],
  ]) {
    for (let j = 0; j < 12; j++)
      cliff(x + rand() * 6, z + rand() * 5, 1 + rand() * 2, 1 + rand() * 2.7);
  }
  for (const [x, z] of [
    [23, 2],
    [4, 37],
    [13, 49],
    [-12, 50],
    [-80, 35],
    [56, -26],
  ])
    boat(x, z, 0.9 + rand(), pick([teal, terra]), true);
  for (const [x, z] of [
    [34, -45],
    [30, -38],
    [25, -28],
    [20, -22],
    [42, -55],
    [38, -50],
  ]) {
    cyl(timber, x, 1.85, z, 0.152, 3.7, taper);
    for (let j = 0; j < 9; j++) {
      const a = (j * pi * 2) / 9;
      put(
        leaf,
        shade(0x458b37),
        x + Math.sin(a),
        3.68 + rand() * 0.45,
        z + Math.cos(a),
        0.46,
        0.24,
        1.58,
        0.21,
        a,
      );
    }
  }
  for (let i = 0; i < 250; i++) {
    const x = rand() * 27 - 66,
      z = rand() * 23 - 13;
    if (
      (x > -55 && x < -50) ||
      (z > -3 && z < -1) ||
      (z > 1 && x > -51) ||
      (x < -55 && z < -4)
    )
      continue;
    put(
      leaf,
      pick([0x83aa4a, 0x799737, 0xa8c352, 0xacbf4d]),
      x,
      0.084,
      z,
      0.14,
      0.12,
      0.14,
    );
    if (i % 4 === 0) put(leaf, 0xffe797, x, 0.21, z, 0.08, 0.08, 0.08);
  }
}
