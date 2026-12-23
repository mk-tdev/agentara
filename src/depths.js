// What lives in the lake: beds of weed that thin out with depth, boulders and
// sunken trees, and the fish of a cold mountain lake, each with its own ways.
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Kit } from "./kit.js";
import { loft } from "./craft.js";
import { shore } from "./town.js";
import { height } from "./terrain.js";
import { random } from "./nature.js";
import { color, normal, paint } from "./assets.js";
const PI = Math.PI,
  clamp = T.MathUtils.clamp;
const flat = (pos, index) => {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  // Leaves are lit from above wherever they face.
  g.setAttribute(
    "normal",
    new T.Float32BufferAttribute(
      pos.map((_, i) => [0.25, 0.94, 0.25][i % 3]),
      3,
    ),
  );
  return g;
};
// ---------------------------------------------------------------- weed
// Plants are one unit tall and stretched to fit, so widths run sideways only.
function strip(path, width, pos, index) {
  const start = pos.length / 3;
  path.forEach(([x, y, z, wx, wz], i) => {
    const w = width * Math.sin(PI * (0.12 + (0.88 * i) / (path.length - 1)));
    pos.push(x - wx * w, y, z - wz * w, x + wx * w, y, z + wz * w);
    if (i) {
      const c = start + i * 2;
      index.push(c - 2, c - 1, c, c - 1, c + 1, c);
    }
  });
}
function ribbons(rand) {
  const pos = [],
    index = [];
  for (let k = 0; k < 11; k++) {
    const a = rand() * 6.28,
      r = rand() * 0.2,
      tall = 0.55 + rand() * 0.45,
      lean = 0.05 + rand() * 0.3,
      b = rand() * 6.28;
    strip(
      Array.from({ length: 8 }, (_, i) => {
        const t = i / 7;
        return [
          Math.sin(a) * r + Math.sin(b) * lean * t * t,
          tall * t * (1 - 0.12 * t * t),
          Math.cos(a) * r + Math.cos(b) * lean * t * t,
          Math.cos(b + t),
          -Math.sin(b + t),
        ];
      }),
      0.022,
      pos,
      index,
    );
  }
  return flat(pos, index);
}
function pondweed(rand) {
  const pos = [],
    index = [];
  for (let k = 0; k < 3; k++) {
    const a = rand() * 6.28,
      r = k ? 0.12 + rand() * 0.1 : 0,
      tall = k ? 0.6 + rand() * 0.3 : 1,
      sx = Math.sin(a) * r,
      sz = Math.cos(a) * r;
    for (const w of [
      [1, 0],
      [0, 1],
    ])
      strip(
        [0, 0.33, 0.66, 1].map((t) => [sx, tall * t, sz, ...w]),
        0.007,
        pos,
        index,
      );
    const n = 15;
    for (let i = 2; i < n; i++) {
      const t = i / n,
        b = i * 2.4 + rand() * 0.5,
        l = 0.19 * (1 - 0.35 * t) * (0.8 + rand() * 0.4),
        y = tall * t;
      strip(
        [0, 0.33, 0.66, 1].map((q) => [
          sx + Math.sin(b) * l * q,
          y + 0.045 * q - 0.05 * q * q,
          sz + Math.cos(b) * l * q,
          Math.cos(b),
          -Math.sin(b),
        ]),
        0.034,
        pos,
        index,
      );
    }
  }
  return flat(pos, index);
}
function milfoil(rand) {
  const pos = [],
    index = [];
  for (let k = 0; k < 4; k++) {
    const a = rand() * 6.28,
      r = 0.04 + rand() * 0.16,
      tall = 0.55 + rand() * 0.45,
      lean = rand() * 0.18,
      at = (t) => [
        Math.sin(a) * (r + lean * t * t),
        tall * t,
        Math.cos(a) * (r + lean * t * t),
      ];
    strip(
      [0, 0.33, 0.66, 1].map((t) => [...at(t), 1, 0]),
      0.006,
      pos,
      index,
    );
    for (let i = 2; i < 34; i++) {
      const t = i / 34,
        [x, y, z] = at(t),
        l = 0.085 * (1 - 0.6 * t * t);
      for (let j = 0; j < 11; j++) {
        const b = (j / 11) * 2 * PI + i * 0.5,
          c = pos.length / 3,
          u = Math.sin(b),
          w = Math.cos(b);
        pos.push(
          x + w * 0.0032,
          y,
          z - u * 0.0032,
          x - w * 0.0032,
          y,
          z + u * 0.0032,
          x + u * l,
          y + 0.018,
          z + w * l,
        );
        index.push(c, c + 1, c + 2);
      }
    }
  }
  return flat(pos, index);
}
// Low stonewort, the lawn of deep clear lakes.
function stonewort(rand) {
  const pos = [],
    index = [];
  for (let k = 0; k < 46; k++) {
    const a = rand() * 6.28,
      r = Math.sqrt(rand()) * 0.5,
      b = rand() * 6.28,
      l = 0.05 + rand() * 0.12,
      x = Math.sin(a) * r,
      z = Math.cos(a) * r,
      c = pos.length / 3;
    pos.push(
      x + Math.cos(b) * 0.014,
      0,
      z - Math.sin(b) * 0.014,
      x - Math.cos(b) * 0.014,
      0,
      z + Math.sin(b) * 0.014,
      x + Math.sin(b) * l,
      0.45 + rand() * 0.55,
      z + Math.cos(b) * l,
    );
    index.push(c, c + 1, c + 2);
  }
  return flat(pos, index);
}
// ---------------------------------------------------------------- fish
// Skin is painted by place: `t` from tail to nose, `b` from belly to back.
function skin(fn, eye) {
  const w = 256,
    h = 128;
  return paint(w, h, (g) => {
    const d = g.createImageData(w, h),
      r = random(5),
      c = new T.Color();
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const v = 1 - (y + 0.5) / h,
          b = Math.sin(v * 2 * PI),
          round = v < 0.25 ? v : v < 0.75 ? 0.5 - v : v - 1,
          k = (y * w + x) * 4;
        // Rows of scales catch the light.
        const scale =
          0.93 +
          0.1 *
            Math.sin(x * 1.1 + (Math.floor(y / 3) % 2) * PI) *
            Math.sin(y * 2.1);
        fn(c, (x + 0.5) / w, b, round, r);
        let s = scale * (0.95 + r() * 0.1);
        const e = Math.hypot(
          ((x + 0.5) / w - eye.t) / eye.r,
          (round - 0.045) / (eye.r * 1.7),
        );
        if (e < 1) {
          s = 1;
          e < 0.55 ? c.setRGB(0.01, 0.01, 0.01) : c.setRGB(...eye.rgb);
        }
        // The edge of the gill cover.
        const gill = Math.abs(
          (x + 0.5) / w - eye.t + 0.105 + round * round * 1.4,
        );
        if (gill < 0.007 && Math.abs(round) < 0.17) s *= 0.55;
        c.multiplyScalar(s).convertLinearToSRGB();
        d.data[k] = c.r * 255;
        d.data[k + 1] = c.g * 255;
        d.data[k + 2] = c.b * 255;
        d.data[k + 3] = 255;
      }
    g.putImageData(d, 0, 0);
  });
}
const mix3 = (c, a, b, k) => {
  k = clamp(k, 0, 1);
  return c.setRGB(...a.map((v, i) => v + (b[i] - v) * k));
};
const back = (c, top, side, belly, b) =>
  b > 0
    ? mix3(c, side, top, T.MathUtils.smoothstep(b, 0.1, 0.85))
    : mix3(c, side, belly, T.MathUtils.smoothstep(-b, 0.05, 0.7));
const spotty = (n, seed, lo, hi, size) => {
  const r = random(seed);
  return Array.from({ length: n }, () => [
    0.12 + r() * 0.72,
    lo + r() * (hi - lo),
    size * (0.6 + r() * 0.8),
  ]);
};
const troutSpots = spotty(70, 4, -0.03, 0.24, 0.013),
  redSpots = spotty(16, 9, -0.05, 0.08, 0.012),
  pikeSpots = spotty(90, 6, -0.16, 0.2, 0.016);
const inSpot = (list, t, v) =>
  list.some(([x, y, s]) => Math.hypot(t - x, (v - y) * 0.75) < s);
// Fins are outlines in [along, up], tail at -0.5 and nose at +0.5.
const species = [
  {
    key: "roach",
    n: 34,
    size: 0.21,
    level: 0.55,
    far: 5,
    spread: 1.5,
    tall: 0.145,
    wide: 0.055,
    fin: 0xa8402a,
    fins: { dorsal: [0.08, -0.06, 0.13], anal: [-0.12, -0.24, 0.1] },
    eye: { t: 0.905, r: 0.026, rgb: [0.55, 0.16, 0.05] },
    paint: (c, t, b) =>
      back(c, [0.05, 0.08, 0.07], [0.55, 0.6, 0.58], [0.75, 0.76, 0.72], b),
  },
  {
    key: "perch",
    n: 15,
    size: 0.3,
    level: 0.3,
    far: 4,
    spread: 1.1,
    tall: 0.155,
    wide: 0.068,
    fin: 0xc04a18,
    fins: {
      dorsal: [0.2, -0.04, 0.17],
      second: [-0.06, -0.24, 0.12],
      anal: [-0.12, -0.24, 0.1],
    },
    eye: { t: 0.905, r: 0.024, rgb: [0.6, 0.42, 0.08] },
    paint: (c, t, b, v) => {
      back(c, [0.05, 0.07, 0.02], [0.28, 0.3, 0.07], [0.62, 0.6, 0.45], b);
      const bar = Math.sin((t - 0.16) * 2 * PI * 9.4);
      if (t > 0.16 && t < 0.8 && bar > 0.25 && v > -0.1)
        c.multiplyScalar(0.28 + 0.4 * clamp(-v * 8, 0, 1));
    },
  },
  {
    key: "trout",
    n: 8,
    size: 0.5,
    level: 0.5,
    far: 6.5,
    spread: 3.2,
    tall: 0.112,
    wide: 0.062,
    fin: 0x6d5a2c,
    fins: {
      dorsal: [0.08, -0.06, 0.09],
      second: [-0.25, -0.3, 0.035],
      anal: [-0.18, -0.28, 0.075],
    },
    eye: { t: 0.93, r: 0.019, rgb: [0.5, 0.4, 0.14] },
    paint: (c, t, b, v) => {
      back(c, [0.07, 0.06, 0.02], [0.34, 0.27, 0.09], [0.7, 0.62, 0.42], b);
      if (inSpot(redSpots, t, v)) c.setRGB(0.5, 0.07, 0.03);
      else if (inSpot(troutSpots, t, v)) c.setRGB(0.03, 0.025, 0.02);
    },
  },
  {
    key: "whitefish",
    n: 24,
    size: 0.34,
    level: 0.72,
    far: 9,
    spread: 2.4,
    tall: 0.115,
    wide: 0.05,
    fin: 0x59676b,
    fins: { dorsal: [0.08, -0.04, 0.1], anal: [-0.18, -0.28, 0.06] },
    eye: { t: 0.93, r: 0.022, rgb: [0.6, 0.62, 0.55] },
    paint: (c, t, b) =>
      back(c, [0.06, 0.11, 0.14], [0.55, 0.63, 0.66], [0.8, 0.82, 0.8], b),
  },
  {
    key: "minnow",
    n: 44,
    size: 0.085,
    level: 0.22,
    far: 2.6,
    spread: 0.8,
    tall: 0.1,
    wide: 0.055,
    fin: 0x6b6a48,
    fins: { dorsal: [0, -0.1, 0.09], anal: [-0.12, -0.2, 0.07] },
    eye: { t: 0.92, r: 0.034, rgb: [0.55, 0.5, 0.3] },
    paint: (c, t, b, v) => {
      back(c, [0.09, 0.08, 0.03], [0.4, 0.36, 0.18], [0.72, 0.68, 0.55], b);
      if (Math.abs(v - 0.04) < 0.022) c.setRGB(0.05, 0.05, 0.04);
    },
  },
  {
    key: "carp",
    n: 3,
    size: 0.72,
    level: 0.02,
    far: 5.5,
    spread: 2.2,
    tall: 0.165,
    wide: 0.1,
    slow: 0.45,
    fin: 0x5a4524,
    fins: { dorsal: [0.14, -0.24, 0.1], anal: [-0.2, -0.28, 0.08] },
    eye: { t: 0.92, r: 0.014, rgb: [0.5, 0.36, 0.1] },
    paint: (c, t, b, v) => {
      back(c, [0.08, 0.06, 0.02], [0.32, 0.21, 0.06], [0.55, 0.42, 0.2], b);
      // Big scales, each with a dark edge.
      const row = Math.round(v * 34),
        u = (t * 26 + (row % 2) * 0.5) % 1;
      if (t < 0.8 && u < 0.2) c.multiplyScalar(0.55);
    },
  },
  {
    key: "pike",
    n: 2,
    size: 1.05,
    level: 0.12,
    far: 7,
    spread: 5,
    tall: 0.07,
    wide: 0.05,
    slow: 0.35,
    long: true,
    fin: 0x6a5a26,
    fins: { dorsal: [-0.22, -0.36, 0.1], anal: [-0.24, -0.37, 0.09] },
    eye: { t: 0.87, r: 0.012, rgb: [0.6, 0.5, 0.1] },
    paint: (c, t, b, v) => {
      back(c, [0.04, 0.06, 0.015], [0.15, 0.19, 0.05], [0.62, 0.6, 0.42], b);
      if (t < 0.84 && inSpot(pikeSpots, t, v)) c.setRGB(0.46, 0.47, 0.2);
    },
  },
];
function bodyOf(s) {
  return loft(1, 26, 16, (t, u) => {
    const a = u * 2 * PI;
    // A narrow wrist before the tail, deepest behind the head, then the snout.
    const q = s.long
        ? t < 0.12
          ? 0.34
          : 0.34 + 0.66 * Math.sin(PI * Math.min(1, (t - 0.12) / 0.92) ** 0.72)
        : t < 0.12
          ? 0.24
          : 0.24 + 0.76 * Math.sin(PI * Math.min(1, (t - 0.12) / 0.94) ** 1.15),
      snout =
        t > 0.86 ? Math.sqrt(Math.max(0, 1 - ((t - 0.86) / 0.145) ** 2)) : 1,
      bill = s.long && t > 0.8 ? 1 - (t - 0.8) * 1.6 : 1;
    return [
      Math.cos(a) *
        s.wide *
        Math.min(1, q * 1.05) *
        (0.25 + 0.75 * snout) *
        (t < 0.12 ? 0.35 + t * 5 : 1),
      Math.sin(a) * s.tall * q * snout * bill,
    ];
  });
}
function finsOf(s) {
  const parts = [],
    sheet = (points, place) => {
      const g = new T.ShapeGeometry(
        new T.Shape(points.map(([z, y]) => new T.Vector2(z, y))),
      );
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++)
        p.setXYZ(i, ...place(p.getX(i), p.getY(i)));
      g.computeVertexNormals();
      parts.push(g);
    },
    up = (z, y) => [0, y, z],
    h = s.tall;
  // Forked tail.
  sheet(
    [
      [-0.37, h * 0.2],
      [-0.44, h * 0.55],
      [-0.56, h * 1.05],
      [-0.53, h * 0.4],
      [-0.5, 0],
      [-0.53, -h * 0.4],
      [-0.56, -h * 1.05],
      [-0.44, -h * 0.55],
      [-0.37, -h * 0.2],
    ],
    up,
  );
  for (const [k, [from, to, tall]] of Object.entries(s.fins)) {
    const d = k === "anal" ? -1 : 1,
      mid = (from + to) / 2,
      q = Math.sin(PI * clamp((mid + 0.38) / 0.94, 0, 1) ** 1.15),
      base = h * (0.24 + 0.76 * q) * 0.88;
    sheet(
      [
        [from, d * base],
        [from - (from - to) * 0.25, d * (base + tall)],
        [to - 0.03, d * (base + tall * 0.55)],
        [to, d * base * 0.9],
      ],
      up,
    );
  }
  for (const x of [-1, 1]) {
    // The front pair stand out a little and row; the back pair hang below.
    sheet(
      [
        [0.22, 0],
        [0.13, 0.03],
        [0.06, 0.005],
        [0.1, -0.05],
        [0.2, -0.03],
      ],
      (z, y) => [
        x * (s.wide * 0.85 + (0.22 - z) * 0.42),
        -h * 0.38 + y - (0.22 - z) * 0.25,
        z,
      ],
    );
    sheet(
      [
        [0.03, 0],
        [-0.05, -0.07],
        [-0.09, -0.05],
        [-0.04, 0],
      ],
      (z, y) => [x * (s.wide * 0.3 - y * 0.35), -h * 0.86 + y, z],
    );
  }
  return mergeGeometries(parts);
}
export function makeDepths(all, materials, time) {
  const rand = random(41),
    o = new T.Object3D(),
    tone = new T.Color(),
    nowhere = new T.Matrix4().makeScale(0, 0, 0);
  // -------------------------------------------------------------- weed
  const sway = (s) => {
    s.uniforms.time = time;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float time;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
vec4 root=instanceMatrix*vec4(0.,0.,0.,1.);float b=position.y*position.y;
float far=length(instanceMatrix[1].xyz);
vec2 push=vec2(sin(time*.7+root.x*.35+root.z*.2+position.y*1.8)*.16+.07,cos(time*.5+root.z*.4+position.y*1.5)*.12)*b*far;
transformed.xz+=push/max(length(instanceMatrix[0].xyz),.01);`,
      )
      .replace(
        "#include <color_vertex>",
        "#include <color_vertex>\nvColor.rgb*=vec3(.75,1.05,.6)*(.16+.42*position.y);",
      );
  };
  // A square of cells that travels with the diver. Each cell always grows the
  // same thing, so nothing changes behind your back.
  const fields = [];
  function field(shape, n, gap, seed, grow) {
    const m = new T.MeshStandardMaterial({
      side: T.DoubleSide,
      roughness: 0.75,
    });
    m.onBeforeCompile = (s) => {
      sway(s);
      // Whatever would brush the lens stays out of the picture.
      s.fragmentShader = s.fragmentShader.replace(
        "#include <color_fragment>",
        "#include <color_fragment>\nif(vViewPosition.z<1.1)discard;",
      );
    };
    const mesh = new T.InstancedMesh(shape, m, n * n),
      own = new Array(n * n).fill(null);
    mesh.setColorAt(0, tone.set(0xffffff));
    mesh.frustumCulled = false;
    all.add(mesh);
    fields.push((e) => {
      const cx = Math.round(e.x / gap),
        cz = Math.round(e.z / gap),
        half = n >> 1;
      let fresh = false;
      for (let i = cx - half; i < cx - half + n; i++)
        for (let j = cz - half; j < cz - half + n; j++) {
          const k = (((i % n) + n) % n) * n + (((j % n) + n) % n),
            key = i * 65536 + j;
          if (own[k] === key) continue;
          own[k] = key;
          fresh = true;
          const r = random(((i * 73856093) ^ (j * 19349663) ^ seed) >>> 0);
          r();
          const x = (i + r() - 0.5) * gap,
            z = (j + r() - 0.5) * gap,
            y = height(x, z),
            made = y < -0.7 && grow(x, z, -y, r);
          if (!made) {
            mesh.setMatrixAt(k, nowhere);
            continue;
          }
          o.position.set(x, y - 0.03, z);
          o.rotation.set(0, r() * 6.28, 0);
          o.scale.set(made[1], made[0], made[1]);
          o.updateMatrix();
          mesh.setMatrixAt(k, o.matrix);
          mesh.setColorAt(k, tone.setHSL(...made[2]));
        }
      if (fresh)
        mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    });
  }
  // Beds have edges: broad patches with open silt between.
  const patch = (x, z, a, b) =>
    Math.sin(x * a + Math.sin(z * b * 1.7) * 1.3) *
      Math.sin(z * b + Math.sin(x * a * 1.4) * 1.1) +
    0.35 * Math.sin(x * a * 3.7 + z * b * 2.9);
  field(ribbons(rand), 46, 0.8, 11, (x, z, d, r) => {
    if (d > 7.5 || patch(x, z, 0.23, 0.29) < 0.08 - r() * 0.25) return null;
    return [
      Math.min(d - 0.3, (0.5 + r() * 1.2) * (1.25 - d * 0.09)),
      0.8 + r() * 0.7,
      [0.23 + r() * 0.08, 0.55, 0.16 + r() * 0.12],
    ];
  });
  field(pondweed(rand), 34, 1.15, 23, (x, z, d, r) => {
    if (d < 1.4 || d > 7 || patch(x + 40, z, 0.17, 0.21) < 0.42) return null;
    return [
      Math.min(d - 0.35, 1.3 + r() * 2.6),
      0.95 + r() * 0.6,
      [0.2 + r() * 0.07, 0.6, 0.2 + r() * 0.13],
    ];
  });
  field(milfoil(rand), 34, 1.1, 37, (x, z, d, r) => {
    if (d < 1.6 || d > 8.5 || patch(x, z + 70, 0.19, 0.16) < 0.42) return null;
    return [
      Math.min(d - 0.5, 0.8 + r() * 1.9),
      1 + r() * 0.7,
      [0.27 + r() * 0.08, 0.42, 0.15 + r() * 0.1],
    ];
  });
  field(stonewort(rand), 44, 0.85, 53, (x, z, d, r) => {
    if (d < 3 || d > 15 || patch(x + 9, z + 31, 0.13, 0.15) < -0.05 - r() * 0.2)
      return null;
    return [
      0.16 + r() * 0.22,
      1 + r() * 0.8,
      [0.2 + r() * 0.06, 0.42, 0.13 + r() * 0.09],
    ];
  });
  // ------------------------------------------------------ rocks and logs
  const heap = [];
  for (let k = 0; k < 46; k++) {
    const x = -165 + rand() * 255,
      z = shore(Math.max(-150, x)) + 9 + rand() * 40;
    for (let i = 0; i < 2 + rand() * 5; i++) {
      const s = 0.25 + rand() ** 2 * 1.35,
        u = x + (rand() - 0.5) * 4.5,
        w = z + (rand() - 0.5) * 4.5;
      if (height(u, w) < -1 - s) heap.push([u, w, s]);
    }
  }
  const rock = new T.IcosahedronGeometry(1, 3),
    rp = rock.attributes.position,
    v = new T.Vector3();
  for (let i = 0; i < rp.count; i++) {
    v.fromBufferAttribute(rp, i);
    const k =
      0.82 +
      0.16 * Math.sin(v.x * 3.1 + v.y * 2.3) * Math.cos(v.z * 2.7 - v.x) +
      0.05 * Math.sin(v.y * 8 + v.z * 7);
    rp.setXYZ(i, v.x * k * 1.2, v.y * k * 0.8, v.z * k);
    rock.attributes.uv.setXY(i, v.x + v.z * 0.4, v.y + v.z * 0.6);
  }
  rock.computeVertexNormals();
  const mossy = new T.MeshStandardMaterial({
    map: color("rock_face_03"),
    normalMap: normal("rock_face_03"),
    roughness: 1,
  });
  // Algae settle on whatever faces the light.
  mossy.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vTop;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvTop=normalize(mat3(instanceMatrix)*normal).y;",
      );
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vTop;")
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\nfloat al=smoothstep(.1,.85,vTop+diffuseColor.g*.6-.2);diffuseColor.rgb=mix(diffuseColor.rgb*.75,vec3(.11,.15,.035)*(.5+diffuseColor.g*2.),al*.85);",
      );
  };
  const rocks = new T.InstancedMesh(rock, mossy, heap.length);
  heap.forEach(([x, z, s], i) => {
    o.position.set(x, height(x, z) + s * 0.2, z);
    o.rotation.set(rand() * 0.6, rand() * 6.28, rand() * 0.5);
    o.scale.setScalar(s);
    o.updateMatrix();
    rocks.setMatrixAt(i, o.matrix);
  });
  rocks.frustumCulled = false;
  all.add(rocks);
  // Trees that came down the slope one winter and never came up again.
  const kit = new Kit();
  for (let k = 0; k < 15; k++) {
    const x = -160 + k * 17.5 + rand() * 8,
      z = shore(Math.max(-150, x)) + 11 + rand() * 20,
      y = height(x, z),
      long = 5 + rand() * 5,
      thick = 0.13 + rand() * 0.11,
      lie = PI / 2 + Math.atan2(y - height(x, z + 2), 2);
    if (y > -1.6) continue;
    kit.place(x, y + thick * 0.9, z, (rand() - 0.5) * 0.5);
    kit.pole("beam", thick, long, 0, 0, 0, 0x57593a, lie, 0, thick * 0.45, 12);
    for (let i = 0; i < 9; i++) {
      const at = (0.05 + rand() * 0.45) * long * (i % 3 ? 1 : -0.4),
        a = rand() * 6.28,
        l = 0.5 + rand() * 1.3;
      kit.pole(
        "beam",
        thick * 0.22,
        l,
        Math.sin(a) * l * 0.42,
        Math.cos(lie) * at + Math.abs(Math.cos(a)) * l * 0.4,
        Math.sin(lie) * at,
        0x4c5034,
        0.4,
        -Math.atan2(Math.sin(a), Math.abs(Math.cos(a)) + 0.2),
        0.012,
        6,
      );
    }
  }
  all.add(kit.build(materials, false));
  // -------------------------------------------------------------- fish
  const wag = (s) => {
    s.uniforms.time = time;
    s.vertexShader = s.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float time;\nattribute float beat;",
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
{float away=.5-position.z;transformed.x+=sin(time*beat+position.z*5.5)*.085*away*away;}`,
      );
  };
  const rays = paint(
    64,
    64,
    (g) => {
      g.fillStyle = "#fff";
      g.fillRect(0, 0, 64, 64);
      g.strokeStyle = "#b4b4b4";
      for (let i = 0; i < 64; i += 5) {
        g.beginPath();
        g.moveTo(i, 0);
        g.lineTo(i + 8, 64);
        g.stroke();
      }
    },
    { repeat: true },
  );
  rays.repeat.set(6, 6);
  const shoals = species.map((s, i) => {
    const body = bodyOf(s),
      fins = finsOf(s),
      beat = new Float32Array(s.n);
    const hide = new T.MeshStandardMaterial({
        map: skin(s.paint, s.eye),
        color: 0x7d9a95,
        roughness: 0.4,
        metalness: 0.2,
      }),
      web = new T.MeshStandardMaterial({
        map: rays,
        color: s.fin,
        roughness: 0.6,
        side: T.DoubleSide,
        transparent: true,
        opacity: 0.86,
      });
    hide.onBeforeCompile = web.onBeforeCompile = wag;
    const mesh = new T.InstancedMesh(body, hide, s.n),
      edge = new T.InstancedMesh(fins, web, s.n);
    edge.instanceMatrix = mesh.instanceMatrix;
    const who = Array.from({ length: s.n }, (_, j) => {
      const size = s.size * (0.78 + rand() * 0.45);
      beat[j] = clamp(3.4 / Math.sqrt(size), 2.6, 13) * (0.85 + rand() * 0.3);
      return {
        p: new T.Vector3(),
        v: new T.Vector3(0, 0, 0.3),
        off: new T.Vector3(
          (rand() - 0.5) * 2,
          (rand() - 0.5) * 0.8,
          (rand() - 0.5) * 2,
        ).multiplyScalar(s.spread),
        size,
        k: rand() * 9,
      };
    });
    for (const g of [body, fins])
      g.setAttribute("beat", new T.InstancedBufferAttribute(beat, 1));
    mesh.frustumCulled = edge.frustumCulled = false;
    all.add(mesh, edge);
    return {
      ...s,
      mesh,
      who,
      x: 0,
      z: 0,
      a: i * 2.3,
      shy: s.size > 0.6 ? 2.6 : 1.6,
    };
  });
  // ---------------------------------------------------------- crayfish
  const claw = (x) => [
    new T.SphereGeometry(1, 8, 6)
      .scale(0.011, 0.008, 0.026)
      .rotateY(-x * 0.3)
      .translate(x * 0.036, 0.012, 0.082),
    new T.CylinderGeometry(0.004, 0.005, 0.05, 5)
      .rotateX(PI / 2)
      .rotateY(x * 0.6)
      .translate(x * 0.026, 0.014, 0.045),
  ];
  const cray = [
    new T.SphereGeometry(1, 12, 8)
      .scale(0.018, 0.017, 0.036)
      .translate(0, 0.02, 0.012),
    ...[0, 1, 2, 3].map((i) =>
      new T.SphereGeometry(1, 10, 6)
        .scale(0.016 - i * 0.0018, 0.012, 0.011)
        .translate(0, 0.017 - i * 0.002, -0.026 - i * 0.014),
    ),
    new T.SphereGeometry(1, 10, 5)
      .scale(0.022, 0.003, 0.014)
      .translate(0, 0.008, -0.084),
    ...claw(1),
    ...claw(-1),
  ];
  for (const x of [-1, 1]) {
    for (let i = 0; i < 4; i++)
      cray.push(
        new T.CylinderGeometry(0.0016, 0.0024, 0.046, 4)
          .rotateZ(x * 1.05)
          .rotateY(x * (0.5 - i * 0.32))
          .translate(x * 0.032, 0.013, 0.022 - i * 0.012),
      );
    cray.push(
      new T.CylinderGeometry(0.0007, 0.0012, 0.09, 4)
        .rotateX(1.1)
        .rotateY(x * 0.35)
        .translate(x * 0.022, 0.04, 0.085),
    );
  }
  const crays = new T.InstancedMesh(
      mergeGeometries(cray),
      new T.MeshStandardMaterial({ color: 0x4a2f1c, roughness: 0.5 }),
      9,
    ),
    crawl = Array.from({ length: 9 }, () => ({
      x: 1e5,
      z: 0,
      a: rand() * 6,
      go: 0,
    }));
  crays.frustumCulled = false;
  all.add(crays);
  const aim = new T.Vector3(),
    away = new T.Vector3(),
    q = new T.Quaternion(),
    m4 = new T.Matrix4(),
    ahead = new T.Vector3(0, 0, 1),
    size = new T.Vector3();
  let was = null;
  return {
    shoals,
    leave: () => (was = null),
    // `e` is where the diver is; everything lives around that.
    update(t, dt, e) {
      const first = !was || was.distanceTo(e) > 12;
      if (first || was.distanceTo(e) > 0.4) {
        was = (was || new T.Vector3()).copy(e);
        for (const f of fields) f(e);
      }
      const floor = height(e.x, e.z);
      for (const s of shoals) {
        // Wander, and stay within sight of whoever has come to look.
        s.a += dt * (s.slow || 1) * (0.07 + 0.05 * Math.sin(t * 0.17 + s.far));
        const far = s.far * (0.85 + 0.25 * Math.sin(t * 0.09 + s.far));
        let x = e.x + Math.sin(s.a) * far,
          z = e.z + Math.cos(s.a) * far;
        // Nothing goes looking for food on the beach.
        if (height(x, z) > -1) z += 4;
        if (first) [s.x, s.z] = [x, z];
        const k = 1 - Math.exp(-dt * 0.22 * (s.slow || 1));
        s.x += (x - s.x) * k;
        s.z += (z - s.z) * k;
        const level =
          floor * (1 - s.level) +
          (s.level > 0.25 ? (e.y - floor * (1 - s.level)) * 0.35 : 0);
        s.who.forEach((f, i) => {
          const u = s.x + f.off.x,
            w = s.z + f.off.z,
            under = height(u, w);
          aim.set(
            u,
            clamp(
              (s.level > 0.25 ? level : under * (1 - s.level)) +
                f.off.y +
                Math.sin(t * 0.6 + f.k) * 0.14,
              under + 0.12 + f.size * 0.25,
              -0.35 - f.size * 0.2,
            ),
            w,
          );
          if (first) f.p.copy(aim);
          aim.sub(f.p);
          const l = aim.length();
          aim.multiplyScalar(
            (Math.min(1.1, l * 0.55) * (s.slow || 1)) / Math.max(l, 0.001),
          );
          // Nobody likes a diver coming straight at them.
          away.copy(f.p).sub(e);
          const d = away.length(),
            shy = d < s.shy ? (s.shy - d) * 3 : 0;
          if (shy)
            aim.add(
              away.setY(away.y * 0.4).multiplyScalar(shy / Math.max(d, 0.1)),
            );
          f.v.lerp(aim, Math.min(1, dt * (shy ? 6 : 1.1)));
          f.p.addScaledVector(f.v, dt);
          f.p.y = clamp(
            f.p.y,
            height(f.p.x, f.p.z) + 0.08 + f.size * 0.16,
            -0.2 - f.size * 0.15,
          );
          if (f.v.x * f.v.x + f.v.z * f.v.z > 4e-4) {
            aim
              .copy(f.v)
              .setY(f.v.y * 0.35)
              .normalize();
            const yaw = Math.atan2(aim.x, aim.z),
              was_ = f.yaw ?? yaw,
              by = Math.atan2(Math.sin(yaw - was_), Math.cos(yaw - was_));
            f.yaw = was_ + by * (1 - Math.exp(-dt * (shy ? 9 : 3)));
            f.nose = T.MathUtils.damp(f.nose || 0, -Math.asin(aim.y), 3, dt);
          }
          q.setFromEuler(o.rotation.set(f.nose || 0, f.yaw || 0, 0, "YXZ"));
          s.mesh.setMatrixAt(i, m4.compose(f.p, q, size.setScalar(f.size)));
        });
        s.mesh.instanceMatrix.needsUpdate = true;
      }
      o.rotation.set(0, 0, 0, "XYZ");
      crawl.forEach((c, i) => {
        if (Math.hypot(c.x - e.x, c.z - e.z) > 9) {
          const a = i * 2.4 + t,
            r = first ? 1.5 + i * 0.7 : 8;
          c.x = e.x + Math.sin(a) * r;
          c.z = e.z + Math.cos(a) * r;
        }
        const y = height(c.x, c.z),
          near = Math.hypot(c.x - e.x, c.z - e.z, y - e.y);
        // Forward at a crawl, backward in a hurry.
        if (near < 1.3) {
          c.go = -0.9;
          c.a = Math.atan2(e.x - c.x, e.z - c.z);
        } else
          c.go = T.MathUtils.damp(
            c.go,
            Math.sin(t * 0.3 + i * 2) > 0.3 ? 0.035 : 0,
            3,
            dt,
          );
        if (c.go > 0) c.a += Math.sin(t * 0.5 + i) * dt * 0.4;
        c.x += Math.sin(c.a) * c.go * dt;
        c.z += Math.cos(c.a) * c.go * dt;
        q.setFromAxisAngle(size.set(0, 1, 0), c.a);
        crays.setMatrixAt(
          i,
          y > -0.6
            ? nowhere
            : m4.compose(aim.set(c.x, y + 0.005, c.z), q, size.setScalar(1.15)),
        );
      });
      crays.instanceMatrix.needsUpdate = true;
    },
  };
}
