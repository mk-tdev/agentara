// What stands along the streets: curbs, power poles and their wires,
// parked cars, food stalls under striped awnings, and parasols on the sand.
import * as T from "three";
import { Kit, prism } from "./kit.js";
import {
  roads,
  plaza,
  bridges,
  lamps,
  blocks,
  hawkers,
  shore,
  local,
} from "./town.js";
import { height, roadAt, streamAt } from "./terrain.js";
import { parked, random } from "./nature.js";
import { weathered } from "./weather.js";
const PI = Math.PI,
  paved = ["main", "millWest", "millEast", "upperWest", "upperEast"],
  wood = 0xb3a48f,
  steel = 0x8d9192;
// Is this lamp a street light on a power pole, rather than a lantern?
export const onPole = (name) => paved.includes(name);

export function makeStreets(scene, materials) {
  const kit = new Kit(),
    rand = random(52),
    ground = (x, z, a = 0, y = 0) => kit.place(x, height(x, z) + y, z, a);
  materials.paint ??= weathered(
    new T.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.45,
      clearcoat: 1,
      clearcoatRoughness: 0.12,
    }),
  );
  materials.window ??= new T.MeshStandardMaterial({
    vertexColors: true,
    color: 0x5d7078,
    roughness: 0.08,
    metalness: 0.75,
    envMapIntensity: 2.4,
  });

  // ------------------------------------------------------- curbs
  const gates = blocks.map((b) =>
    local([b.x, b.z, b.a], 0, b.d / 2 + (b.garden ? 5 : 3)),
  );
  for (const name of [...paved, "promenade"]) {
    const { line, width } = roads[name],
      off = width / 2 + 0.44;
    for (const side of [-1, 1])
      for (let i = 2; i < line.length - 3; i += 2) {
        const at = (n) => {
          const p = line[n],
            a = line[Math.max(0, n - 1)],
            b = line[Math.min(line.length - 1, n + 1)],
            l = Math.hypot(b[0] - a[0], b[1] - a[1]);
          return [
            p[0] + ((b[1] - a[1]) / l) * side * off,
            p[1] - ((b[0] - a[0]) / l) * side * off,
          ];
        };
        const [p, q] = [at(i), at(i + 2)],
          x = (p[0] + q[0]) / 2,
          z = (p[1] + q[1]) / 2;
        // Open where streets meet, at the square, on bridges and at gates.
        if (
          [p, q].some((c) => roadAt(...c).d < 0.3) ||
          (Math.abs(x - plaza.x) < plaza.w / 2 + 1 &&
            Math.abs(z - plaza.z) < plaza.d / 2 + 1) ||
          bridges.some((b) => Math.hypot(b.x - x, b.z - z) < b.w / 2 + 2) ||
          (x > 25 && x < 100 && streamAt(x, z).d < 3.5) ||
          gates.some((g) => Math.hypot(g[0] - x, g[1] - z) < 1.7)
        )
          continue;
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]),
          [y0, y1] = [height(...p), height(...q)],
          a = Math.atan2(-(q[1] - p[1]), q[0] - p[0]),
          t = Math.atan2(y1 - y0, l);
        kit.place(x, (y0 + y1) / 2, z, a);
        const shade = [0xc4bfb3, 0xb4afa3, 0xbdb8aa][i % 3];
        kit.box(
          "concrete",
          l / Math.cos(t) - 0.015,
          0.3,
          0.17,
          0,
          0,
          0,
          shade,
          0,
          0,
          t,
        );
      }
  }

  // -------------------------------------------------------- poles and wires
  const tops = {};
  for (const [x, z, name, dx, dz] of lamps) {
    if (!onPole(name)) continue;
    const a = Math.atan2(dx, dz);
    ground(x, z, a);
    kit.pole("beam", 0.115, 8.4, 0, 3.9, 0, wood, 0, 0, 0.085, 9);
    for (const y of [7.55, 7.05]) {
      kit.box("beam", 1.7, 0.1, 0.1, 0, y, 0.1, wood);
      for (const u of [-0.75, -0.35, 0.35, 0.75])
        kit.pole(
          "trim",
          0.035,
          0.13,
          u,
          y + 0.11,
          0.1,
          0xd9d4c8,
          0,
          0,
          0.025,
          6,
        );
    }
    // The street light leans out over the road.
    kit.pole(
      "metal",
      0.03,
      1.7,
      0,
      5.62,
      0.8,
      steel,
      PI / 2 - 0.16,
      0,
      0.03,
      6,
    );
    kit.box("metal", 0.2, 0.09, 0.52, 0, 5.74, 1.75, steel);
    kit.box("lamp", 0.15, 0.04, 0.4, 0, 5.685, 1.75, 0xfff0cf);
    if ((x * 7) % 3 > 1) {
      kit.pole("metal", 0.2, 0.62, 0.3, 6.3, 0, 0x7d8482, 0, 0, 0.2, 10);
      kit.box("metal", 0.12, 0.3, 0.2, -0.16, 1.5, 0, 0x9aa09c);
    }
    (tops[name] ??= []).push([x, height(x, z), z, a]);
  }
  const wire = (a, b, sag, r = 0.012, color = 0x17181a) => {
    const c = new T.QuadraticBezierCurve3(
      a,
      a
        .clone()
        .lerp(b, 0.5)
        .setY((a.y + b.y) / 2 - sag * 2),
      b,
    );
    kit.place(0, 0, 0);
    kit.add("trim", new T.TubeGeometry(c, 9, r, 3), 0, 0, 0, 0, 0, 0, color);
    return c;
  };
  const hook = ([x, y, z, a], u, h) =>
    new T.Vector3(x + u * Math.cos(a), y + h, z - u * Math.sin(a));
  for (const list of Object.values(tops))
    for (let i = 1; i < list.length; i++)
      for (const [u, h, sag] of [
        [-0.75, 7.74, 0.42],
        [-0.35, 7.74, 0.36],
        [0.35, 7.74, 0.45],
        [0.75, 7.74, 0.38],
        [-0.35, 7.24, 0.55],
        [0.35, 7.24, 0.6],
      ])
        wire(hook(list[i - 1], u, h), hook(list[i], u, h), sag);

  // ------------------------------------------------------------ parked cars
  const wheel = (x, y, z, r, w) => {
    kit.pole("trim", r, w, x, y, z, 0x1b1b1c, 0, PI / 2, r, 16);
    kit.pole(
      "metal",
      r * 0.6,
      w + 0.02,
      x,
      y,
      z,
      0xa7abad,
      0,
      PI / 2,
      r * 0.6,
      10,
    );
  };
  // Side views, nose toward +z.
  const extruded = (mat, points, wide, color) =>
    kit.add(mat, prism(points, wide), 0, 0, 0, 0, -PI / 2, 0, color);
  const makes = {
    car(paint) {
      extruded(
        "paint",
        [
          [-2.08, 0.34],
          [2.06, 0.32],
          [2.12, 0.56],
          [2.02, 0.76],
          [1.05, 0.9],
          [-1.45, 0.94],
          [-2.05, 0.9],
          [-2.13, 0.62],
        ],
        1.64,
        paint,
      );
      extruded(
        "window",
        [
          [1.02, 0.88],
          [0.38, 1.36],
          [-0.95, 1.38],
          [-1.55, 0.92],
        ],
        1.42,
        0xffffff,
      );
      extruded(
        "paint",
        [
          [0.42, 1.34],
          [0.3, 1.42],
          [-0.88, 1.44],
          [-1.02, 1.35],
        ],
        1.46,
        paint,
      );
      for (const s of [-1, 1]) {
        for (const [z, y, tilt] of [
          [0.7, 1.12, 0.9],
          [-0.28, 1.14, 0],
          [-1.27, 1.14, -0.88],
        ])
          kit.box("paint", 0.05, 0.6, 0.07, s * 0.705, y, z, paint, -tilt);
        kit.box("trim", 0.02, 0.05, 3.7, s * 0.825, 0.58, 0, 0x2a2a2a);
        kit.box("trim", 0.05, 0.1, 0.16, s * 0.84, 0.96, 0.82, paint);
        for (const z of [-0.2, -1.1])
          kit.box("metal", 0.03, 0.03, 0.14, s * 0.825, 0.78, z, 0xc8cccc);
        kit.box("lamp", 0.32, 0.13, 0.04, s * 0.56, 0.62, 2.08, 0xffffff);
        kit.box("trim", 0.3, 0.14, 0.04, s * 0.58, 0.72, -2.1, 0xb3201c);
        for (const z of [-1.3, 1.32]) wheel(s * 0.74, 0.31, z, 0.31, 0.2);
      }
      for (const z of [-2.12, 2.12])
        kit.box("trim", 1.62, 0.15, 0.12, 0, 0.42, z, 0x3a3b3c);
      kit.box("trim", 0.5, 0.11, 0.02, 0, 0.56, -2.15, 0x101010);
    },
    van(paint) {
      extruded(
        "paint",
        [
          [-2.15, 0.36],
          [2.02, 0.36],
          [2.1, 0.72],
          [1.92, 1.05],
          [1.32, 1.86],
          [1.05, 1.96],
          [-2.02, 1.98],
          [-2.16, 1.7],
        ],
        1.68,
        paint,
      );
      for (const s of [-1, 1]) {
        for (const [z, l] of [
          [0.75, 0.75],
          [-0.35, 1.05],
          [-1.45, 0.9],
        ])
          kit.box("window", 0.02, 0.5, l, s * 0.845, 1.45, z, 0xffffff);
        kit.box("trim", 0.02, 0.08, 4, s * 0.845, 0.78, 0, 0x7c2f2a);
        kit.box("trim", 0.08, 0.2, 0.05, s * 0.92, 1.35, 1.35, 0x222222);
        kit.box("lamp", 0.26, 0.16, 0.05, s * 0.62, 0.72, 2.06, 0xffffff);
        kit.box("trim", 0.13, 0.34, 0.04, s * 0.74, 0.92, -2.17, 0xb3201c);
        for (const z of [-1.25, 1.3]) wheel(s * 0.75, 0.32, z, 0.32, 0.2);
      }
      kit.box("window", 1.44, 0.82, 0.02, 0, 1.45, 1.64, 0xffffff, -0.64);
      kit.box("window", 1.36, 0.6, 0.02, 0, 1.48, -2.15, 0xffffff, 0.12);
      for (const z of [-2.18, 2.1])
        kit.box("trim", 1.68, 0.17, 0.12, 0, 0.44, z, 0x3a3b3c);
      kit.box("trim", 0.5, 0.12, 0.02, 0, 0.72, -2.19, 0x101010);
    },
    bike(paint) {
      kit.frame.multiply(new T.Matrix4().makeRotationZ(0.13));
      for (const z of [-0.6, 0.62]) {
        kit.add(
          "trim",
          new T.TorusGeometry(0.255, 0.045, 7, 18),
          0,
          0.3,
          z,
          0,
          PI / 2,
          0,
          0x18181a,
        );
        kit.pole(
          "metal",
          0.21,
          0.025,
          0,
          0.3,
          z,
          0x9da1a2,
          0,
          PI / 2,
          0.21,
          12,
        );
      }
      extruded(
        "paint",
        [
          [-0.75, 0.62],
          [-0.35, 0.38],
          [0.2, 0.36],
          [0.42, 0.78],
          [0.34, 0.86],
          [0.05, 0.56],
          [-0.3, 0.66],
          [-0.72, 0.72],
        ],
        0.2,
        paint,
      );
      kit.box("trim", 0.22, 0.09, 0.66, 0, 0.77, -0.36, 0x1c1a19);
      kit.box("metal", 0.24, 0.24, 0.34, 0, 0.38, -0.02, 0x54585a);
      for (const s of [-1, 1])
        kit.pole(
          "metal",
          0.018,
          0.78,
          s * 0.07,
          0.62,
          0.52,
          0xb5babb,
          -0.3,
          0,
          0.018,
          6,
        );
      kit.pole(
        "metal",
        0.014,
        0.62,
        0,
        0.98,
        0.38,
        0x2a2b2c,
        0,
        PI / 2,
        0.014,
        6,
      );
      kit.ball("lamp", 0.085, 0, 0.88, 0.48, 0xffffff, 1);
      kit.box("paint", 0.16, 0.05, 0.42, 0, 0.6, 0.62, paint);
      kit.box("trim", 0.32, 0.2, 0.3, 0, 0.82, 0.62, 0x6b5a44);
      kit.pole(
        "metal",
        0.03,
        0.6,
        0.13,
        0.3,
        -0.5,
        0xb5babb,
        PI / 2,
        0,
        0.04,
        8,
      );
    },
  };
  for (const [kind, x, z, a, paint] of parked) {
    // Wheels follow the slope of the verge.
    const l = kind === "bike" ? 0.6 : 1.3,
      s = [Math.sin(a), Math.cos(a)],
      up = height(x + s[0] * l, z + s[1] * l),
      low = height(x - s[0] * l, z - s[1] * l),
      e = height(x + s[1] * 0.75, z - s[0] * 0.75),
      w = height(x - s[1] * 0.75, z + s[0] * 0.75);
    kit.place(x, (up + low + e + w) / 4, z, a);
    kit.frame
      .multiply(new T.Matrix4().makeRotationX(-Math.atan2(up - low, l * 2)))
      .multiply(new T.Matrix4().makeRotationZ(Math.atan2(e - w, 1.5)));
    makes[kind](paint);
  }

  // ------------------------------------------------------------ food stalls
  const bulbs = [];
  hawkers.forEach(([x, z, a, stripe], n) => {
    ground(x, z, a);
    const wide = 3.1;
    kit.box(
      "trim",
      wide,
      0.82,
      0.9,
      0,
      0.45,
      0,
      [0x2f7a5a, 0xc23a30, 0x2a6fa0][n % 3],
    );
    for (let i = 0; i < 5; i++)
      kit.box("trim", 0.04, 0.78, 0.02, -1.2 + i * 0.6, 0.45, 0.46, 0xf0e6cf);
    kit.box("metal", wide + 0.1, 0.05, 1, 0, 0.88, 0, 0xb9bfc0);
    for (const s of [-1, 1])
      for (const [v, h] of [
        [-0.75, 2.75],
        [1, 2.2],
      ])
        kit.pole(
          "metal",
          0.025,
          h,
          (s * wide) / 2,
          h / 2,
          v,
          0xc9cdcc,
          0,
          0,
          0.025,
          6,
        );
    // Wide bright stripes, sagging a little between the poles.
    const strips = 12;
    for (let i = 0; i < strips; i++) {
      const u = -wide / 2 - 0.15 + ((i + 0.5) * (wide + 0.3)) / strips,
        c = i % 2 ? 0xf6efe0 : stripe,
        dip = 0.06 * Math.sin(((i + 0.5) / strips) * PI);
      kit.box(
        "cloth",
        (wide + 0.3) / strips,
        0.02,
        2.25,
        u,
        2.46 - dip,
        0.2,
        c,
        0.3,
      );
      kit.box(
        "cloth",
        (wide + 0.3) / strips,
        0.24,
        0.02,
        u,
        2.02 - dip,
        1.27,
        c,
      );
    }
    // Trays of fried noodles, satay, fruit and cakes.
    for (let i = 0; i < 6; i++) {
      const u = -1.22 + i * 0.49,
        c = [0xd9812a, 0xb5342a, 0xe8c34a, 0x7aa33c, 0x9c5a2e, 0xf0d9a8][
          (i + n * 2) % 6
        ];
      kit.pole("trim", 0.17, 0.08, u, 0.95, 0.2, 0xf2f1ec, 0, 0, 0.21, 16);
      for (let k = 0; k < 14; k++)
        kit.ball(
          "leaf",
          0.05,
          u + (rand() - 0.5) * 0.26,
          1 + rand() * 0.05,
          0.2 + (rand() - 0.5) * 0.26,
          c,
          0,
        );
      if (i % 2)
        kit.pole("metal", 0.14, 0.24, u, 1.02, -0.24, 0xc7cccc, 0, 0, 0.14, 14);
      else
        kit.box(
          "trim",
          0.26,
          0.2,
          0.2,
          u,
          1,
          -0.26,
          [0xf4f0e4, 0xd8342a, 0x2a7fb8][i % 3],
        );
    }
    for (const s of [-1, 1])
      bulbs.push(hook([x, height(x, z), z, a], (s * wide) / 2, 2.3));
  });
  // White plastic tables and stools on the grass behind.
  for (const [x, z] of [
    [9.6, 34],
    [9.8, 38],
    [-9, 34.6],
    [-9.2, 38.4],
  ]) {
    ground(x, z, x);
    kit.box("trim", 0.8, 0.04, 0.8, 0, 0.72, 0, 0xf1f0ea);
    for (const s of [-1, 1])
      for (const q of [-1, 1]) {
        kit.pole(
          "trim",
          0.025,
          0.72,
          s * 0.34,
          0.36,
          q * 0.34,
          0xe4e3dc,
          0,
          0,
          0.025,
          6,
        );
        if (s === q)
          for (const [u, v] of [
            [s * 0.72, 0],
            [0, q * 0.72],
          ]) {
            kit.box("trim", 0.32, 0.04, 0.32, u, 0.45, v, 0xf1f0ea);
            kit.pole("trim", 0.19, 0.44, u, 0.22, v, 0xe4e3dc, 0, 0, 0.13, 4);
          }
      }
  }
  // Strings of bulbs from stall to stall, and across the street.
  const glowing = (a, b, sag, n) => {
    const c = wire(a, b, sag, 0.007);
    for (let i = 0; i <= n; i++) {
      const p = c.getPoint(i / n);
      kit.ball("lamp", 0.042, p.x, p.y - 0.05, p.z, 0xffe6b0, 1);
    }
  };
  for (const s of [1, -1]) {
    const row = bulbs
      .filter((p) => Math.sign(p.x) === s)
      .sort((a, b) => a.z - b.z);
    for (let i = 1; i < row.length; i++)
      glowing(
        row[i - 1],
        row[i],
        0.16,
        Math.round(row[i - 1].distanceTo(row[i]) / 0.38),
      );
  }

  // --------------------------------------------------------------- the beach
  for (const [i, x] of [
    -116, -111, -104.5, -99, -78, -73, 70, 75, 103, 108,
  ].entries()) {
    const z = shore(x) - 2.7;
    ground(x, z);
    kit.pole("trim", 0.025, 2.2, 0, 1.05, 0, 0xf0ebdf, 0.07, 0, 0.025, 6);
    for (let k = 0; k < 8; k++)
      kit.add(
        "cloth",
        new T.ConeGeometry(1.35, 0.42, 3, 1, true, (k * PI) / 4, PI / 4),
        0,
        2.1,
        0.08,
        0.07,
        0,
        0,
        k % 2 ? 0xf6f1e4 : [0x2f7fb8, 0xd8402e, 0xe8a92c][i % 3],
      );
  }
  const root = kit.build(materials);
  // Too small to miss in the lake's reflection.
  root.traverse((o) => o.layers.set(1));
  scene.add(root);
  return { root };
}
