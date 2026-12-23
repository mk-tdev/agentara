// Smaller lives: squirrels in the park, rabbits in the grass, a fox on its
// evening round, an owl on a snag, butterflies, and a family of otters.
import * as T from "three";
import { makeBeast } from "./beast.js";
import { geometry, pelt, sculpt } from "./sculpt.js";
import { trees } from "./nature.js";
import { snag, warrens, holt } from "./town.js";
import { height } from "./terrain.js";
import { footing, free, distance } from "./map.js";
import { cue } from "./sound.js";
const PI = Math.PI,
  damp = T.MathUtils.damp,
  clamp = T.MathUtils.clamp,
  step3 = T.MathUtils.smoothstep,
  turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)),
  both = (f) =>
    [
      ["L", 1],
      ["R", -1],
    ].flatMap(([s, x]) => f(s, x));
const dark = new T.MeshStandardMaterial({ color: 0x0b0908, roughness: 0.18 });
// A mold is worked out once and shared by every animal cast from it.
const range = (n) => Array.from({ length: n }, (_, i) => i / (n - 1));
function cast(spec, fine, layers = 9) {
  const s = sculpt(spec);
  return { coat: geometry(s, range(layers)), fur: pelt(fine) };
}
const bounds = (lo, hi, step) => ({
  lo,
  step,
  n: hi.map((v, i) => Math.ceil((v - lo[i]) / step) + 1),
});
function eyes(o, x, y, z, r) {
  for (const s of [-1, 1]) {
    const m = new T.Mesh(new T.SphereGeometry(r, 12, 9), dark);
    m.position.set(s * x, y, z);
    o.add(m);
  }
}
const ball = (r, x, y, z, k = [1, 1, 1]) => {
  const m = new T.Mesh(new T.SphereGeometry(r, 12, 9).scale(...k), dark);
  m.position.set(x, y, z);
  return m;
};
// ------------------------------------------------------------- on four legs
function quadruped(prefix, o) {
  const { joints, mold, nose } = o,
    bones = {},
    list = Object.entries(joints).map(([k, [up, ...at]]) => {
      const b = new T.Bone();
      b.name = prefix + k;
      bones[k] = b;
      if (up) {
        const [, ...from] = joints[up];
        b.position.set(...at.map((v, i) => v - from[i]));
        bones[up].add(b);
      } else b.position.set(...at);
      return b;
    }),
    all = new T.Group();
  all.add(bones.Pelvis);
  all.updateMatrixWorld(true);
  const mesh = new T.SkinnedMesh(mold.coat, mold.fur);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.bind(new T.Skeleton(list));
  all.add(mesh);
  const [, , hy, hz] = joints.Head,
    face = new T.Group();
  face.position.set(0, -hy, -hz);
  eyes(face, ...o.eyes);
  face.add(ball(...nose));
  bones.Head.add(face);
  return all;
}
const foxJoints = {
  Pelvis: [null, 0, 0.36, -0.2],
  Spine: ["Pelvis", 0, 0.37, -0.04],
  Chest: ["Spine", 0, 0.37, 0.12],
  Neck: ["Chest", 0, 0.41, 0.22],
  Neck1: ["Neck", 0, 0.45, 0.28],
  Head: ["Neck1", 0, 0.48, 0.33],
  Tail: ["Pelvis", 0, 0.37, -0.3],
  Tail1: ["Tail", 0, 0.32, -0.46],
  ...Object.fromEntries(
    both((s, x) => [
      [s + "_UpperArm", ["Chest", x * 0.055, 0.32, 0.16]],
      [s + "_Forearm", [s + "_UpperArm", x * 0.056, 0.19, 0.13]],
      [s + "_Hand", [s + "_Forearm", x * 0.056, 0.035, 0.155]],
      [s + "_Finger0", [s + "_Hand", x * 0.056, 0.015, 0.2]],
      [s + "_Thigh", ["Pelvis", x * 0.055, 0.32, -0.22]],
      [s + "_Calf", [s + "_Thigh", x * 0.06, 0.2, -0.17]],
      [s + "_Foot", [s + "_Calf", x * 0.058, 0.04, -0.26]],
      [s + "_Toe0", [s + "_Foot", x * 0.058, 0.015, -0.2]],
    ]),
  ),
};
const foxShape = {
  joints: foxJoints,
  blend: 0.012,
  spread: 0.018,
  ...bounds([-0.14, -0.03, -0.78], [0.14, 0.66, 0.54], 0.0125),
  flesh: [
    ["Spine", "limb", [0, 0.36, -0.16], [0, 0.355, 0.1], 0.082, 0.088],
    ["Pelvis", "ball", [0, 0.355, -0.21], [0.078, 0.09, 0.1]],
    ["Chest", "ball", [0, 0.35, 0.13], [0.08, 0.105, 0.1]],
    ["Neck", "limb", [0, 0.38, 0.17], [0, 0.46, 0.29], 0.074, 0.06],
    ["Head", "ball", [0, 0.49, 0.335], [0.066, 0.056, 0.066]],
    ["Head", "limb", [0, 0.475, 0.37], [0, 0.456, 0.475], 0.036, 0.017],
    ["Tail", "limb", [0, 0.37, -0.28], [0, 0.31, -0.46], 0.034, 0.062],
    ["Tail1", "limb", [0, 0.31, -0.46], [0, 0.21, -0.68], 0.064, 0.026],
    ...both((s, x) => [
      [
        "Head",
        "limb",
        [x * 0.04, 0.53, 0.315],
        [x * 0.055, 0.598, 0.305],
        0.026,
        0.011,
      ],
      [
        s + "_UpperArm",
        "limb",
        [x * 0.05, 0.33, 0.155],
        [x * 0.056, 0.19, 0.13],
        0.045,
        0.025,
      ],
      [
        s + "_Forearm",
        "limb",
        [x * 0.056, 0.19, 0.13],
        [x * 0.056, 0.035, 0.155],
        0.024,
        0.017,
      ],
      [s + "_Hand", "ball", [x * 0.056, 0.02, 0.172], [0.02, 0.018, 0.033]],
      [
        s + "_Thigh",
        "limb",
        [x * 0.045, 0.33, -0.22],
        [x * 0.06, 0.2, -0.17],
        0.062,
        0.034,
      ],
      [
        s + "_Calf",
        "limb",
        [x * 0.06, 0.2, -0.17],
        [x * 0.058, 0.045, -0.26],
        0.03,
        0.017,
      ],
      [s + "_Foot", "ball", [x * 0.058, 0.02, -0.235], [0.02, 0.018, 0.036]],
    ]),
  ],
  paint(c, x, y, z) {
    const red = [0.42, 0.135, 0.028],
      leg = z > -0.3 ? step3(0.24 - y, 0, 0.07) : 0,
      ear = y > 0.545 ? 1 : 0,
      tip = step3(-0.56 - z, 0, 0.05),
      // White bib, cheeks and belly.
      bib =
        z > 0.08 && z < 0.5
          ? step3((z > 0.33 ? 0.49 : 0.33 + (z - 0.08) * 0.42) - y, 0, 0.035) *
            step3(y, 0.24, 0.3) *
            step3(0.075 - Math.abs(x) + Math.max(0, z - 0.2) * 0.4, 0, 0.03)
          : 0;
    c.setRGB(...red);
    c.lerp(new T.Color(0.62, 0.55, 0.46), Math.max(bib * 0.9, tip));
    c.lerp(new T.Color(0.022, 0.016, 0.014), Math.max(leg, ear * 0.8));
    return (
      0.03 *
      (z < -0.32 ? 1.35 : 1) *
      (z > 0.37 ? 0.25 : z > 0.29 ? 0.5 : 1) *
      (1 - 0.65 * leg) *
      (y < 0.05 ? 0.3 : 1)
    );
  },
};
const otterJoints = {
  Pelvis: [null, 0, 0.15, -0.2],
  Spine: ["Pelvis", 0, 0.165, -0.04],
  Chest: ["Spine", 0, 0.155, 0.14],
  Neck: ["Chest", 0, 0.17, 0.24],
  Neck1: ["Neck", 0, 0.185, 0.3],
  Head: ["Neck1", 0, 0.195, 0.35],
  Tail: ["Pelvis", 0, 0.135, -0.3],
  Tail1: ["Tail", 0, 0.1, -0.5],
  ...Object.fromEntries(
    both((s, x) => [
      [s + "_UpperArm", ["Chest", x * 0.055, 0.135, 0.17]],
      [s + "_Forearm", [s + "_UpperArm", x * 0.068, 0.075, 0.15]],
      [s + "_Hand", [s + "_Forearm", x * 0.07, 0.02, 0.18]],
      [s + "_Finger0", [s + "_Hand", x * 0.072, 0.01, 0.22]],
      [s + "_Thigh", ["Pelvis", x * 0.055, 0.13, -0.22]],
      [s + "_Calf", [s + "_Thigh", x * 0.072, 0.075, -0.19]],
      [s + "_Foot", [s + "_Calf", x * 0.074, 0.02, -0.235]],
      [s + "_Toe0", [s + "_Foot", x * 0.076, 0.01, -0.18]],
    ]),
  ),
};
const otterShape = {
  joints: otterJoints,
  blend: 0.014,
  spread: 0.02,
  ...bounds([-0.13, -0.03, -0.76], [0.13, 0.3, 0.5], 0.0115),
  flesh: [
    ["Spine", "limb", [0, 0.155, -0.18], [0, 0.155, 0.12], 0.074, 0.07],
    ["Chest", "limb", [0, 0.15, 0.1], [0, 0.17, 0.26], 0.07, 0.058],
    ["Neck1", "limb", [0, 0.17, 0.25], [0, 0.195, 0.35], 0.057, 0.052],
    ["Head", "ball", [0, 0.2, 0.365], [0.056, 0.045, 0.06]],
    ["Head", "ball", [0, 0.186, 0.415], [0.041, 0.029, 0.034]],
    ["Pelvis", "limb", [0, 0.145, -0.18], [0, 0.135, -0.3], 0.07, 0.044],
    ["Tail", "limb", [0, 0.135, -0.3], [0, 0.1, -0.5], 0.043, 0.026],
    ["Tail1", "limb", [0, 0.1, -0.5], [0, 0.075, -0.7], 0.026, 0.01],
    ...both((s, x) => [
      ["Head", "ball", [x * 0.049, 0.222, 0.345], [0.013, 0.013, 0.012]],
      [
        s + "_UpperArm",
        "limb",
        [x * 0.05, 0.14, 0.17],
        [x * 0.068, 0.075, 0.15],
        0.034,
        0.024,
      ],
      [
        s + "_Forearm",
        "limb",
        [x * 0.068, 0.075, 0.15],
        [x * 0.07, 0.022, 0.18],
        0.023,
        0.018,
      ],
      [s + "_Hand", "ball", [x * 0.071, 0.015, 0.2], [0.026, 0.013, 0.032]],
      [
        s + "_Thigh",
        "limb",
        [x * 0.045, 0.135, -0.22],
        [x * 0.072, 0.075, -0.19],
        0.045,
        0.028,
      ],
      [
        s + "_Calf",
        "limb",
        [x * 0.072, 0.075, -0.19],
        [x * 0.074, 0.022, -0.235],
        0.026,
        0.018,
      ],
      [s + "_Foot", "ball", [x * 0.076, 0.015, -0.205], [0.029, 0.013, 0.038]],
    ]),
  ],
  paint(c, x, y, z) {
    // Pale throat and cheeks, wet brown everywhere else.
    const pale = z > 0.2 ? step3(0.185 - y, -0.01, 0.03) : 0;
    c.setRGB(0.092, 0.052, 0.029);
    c.lerp(new T.Color(0.4, 0.31, 0.21), pale * 0.85);
    return 0.0095 * (z > 0.32 ? 0.6 : 1) * (y < 0.04 ? 0.4 : 1);
  },
};
// ------------------------------------------------------- small, in one piece
const solid = (flesh, rest) => ({
  joints: { All: [null, 0, 0, 0] },
  flesh: flesh.map((f) => ["All", ...f]),
  spread: 0.02,
  ...rest,
});
const pair = (f) => [1, -1].flatMap(f);
const squirrelBody = solid(
  [
    ["limb", [0, 0.075, -0.055], [0, 0.095, 0.045], 0.044, 0.034],
    ["ball", [0, 0.128, 0.085], [0.026, 0.026, 0.032]],
    ["limb", [0, 0.123, 0.1], [0, 0.117, 0.121], 0.015, 0.009],
    ...pair((x) => [
      [
        "limb",
        [x * 0.016, 0.148, 0.075],
        [x * 0.021, 0.176, 0.069],
        0.008,
        0.0045,
      ],
      ["ball", [x * 0.032, 0.05, -0.05], [0.018, 0.034, 0.036]],
      [
        "limb",
        [x * 0.034, 0.02, -0.055],
        [x * 0.036, 0.008, 0.005],
        0.011,
        0.008,
      ],
      [
        "limb",
        [x * 0.022, 0.075, 0.05],
        [x * 0.021, 0.012, 0.068],
        0.0125,
        0.007,
      ],
    ]),
  ],
  {
    blend: 0.005,
    ...bounds([-0.07, -0.012, -0.115], [0.07, 0.195, 0.145], 0.0052),
    paint(c, x, y, z) {
      const belly = step3(0.07 - y, 0, 0.03) * (Math.abs(x) < 0.024 ? 1 : 0),
        bib = z > 0.055 && y < 0.112 && y > 0.04 && Math.abs(x) < 0.018 ? 1 : 0;
      c.setRGB(0.31, 0.098, 0.028);
      c.lerp(new T.Color(0.66, 0.6, 0.5), Math.max(belly, bib) * 0.9);
      // Long tufts on the ears.
      return y > 0.155 ? 0.02 : z > 0.08 ? 0.004 : 0.009;
    },
  },
);
const squirrelTail = solid(
  [
    ["limb", [0, 0, 0], [0, 0.05, -0.05], 0.015, 0.026],
    ["limb", [0, 0.05, -0.05], [0, 0.13, -0.045], 0.026, 0.031],
    ["limb", [0, 0.13, -0.045], [0, 0.168, -0.085], 0.03, 0.013],
  ],
  {
    blend: 0.006,
    ...bounds([-0.05, -0.03, -0.12], [0.05, 0.2, 0.03], 0.006),
    paint(c) {
      c.setRGB(0.36, 0.115, 0.03);
      return 0.026;
    },
  },
);
const rabbitBody = solid(
  [
    ["limb", [0, 0.1, -0.09], [0, 0.098, 0.05], 0.072, 0.054],
    ["ball", [0, 0.155, 0.105], [0.037, 0.039, 0.049]],
    ["ball", [0, 0.142, 0.143], [0.024, 0.023, 0.024]],
    ["ball", [0, 0.118, -0.168], [0.025, 0.027, 0.022]],
    ...pair((x) => [
      [
        "limb",
        [x * 0.016, 0.186, 0.082],
        [x * 0.027, 0.275, 0.045],
        0.0125,
        0.0115,
      ],
      ["ball", [x * 0.05, 0.075, -0.085], [0.029, 0.054, 0.06]],
      ["limb", [x * 0.052, 0.018, -0.1], [x * 0.052, 0.013, 0.0], 0.016, 0.012],
      [
        "limb",
        [x * 0.03, 0.08, 0.06],
        [x * 0.029, 0.014, 0.085],
        0.019,
        0.0115,
      ],
    ]),
  ],
  {
    blend: 0.007,
    ...bounds([-0.1, -0.015, -0.21], [0.1, 0.3, 0.185], 0.0078),
    paint(c, x, y, z) {
      c.setRGB(0.21, 0.145, 0.085);
      c.lerp(
        new T.Color(0.7, 0.67, 0.6),
        z < -0.15 && y < 0.125 ? 1 : step3(0.05 - y, 0, 0.03) * 0.6,
      );
      c.lerp(new T.Color(0.33, 0.2, 0.13), y > 0.21 && z > 0.05 ? 0.5 : 0);
      return y > 0.2 ? 0.004 : z > 0.09 ? 0.007 : 0.014;
    },
  },
);
const owlBody = solid(
  [
    ["ball", [0, 0.17, 0], [0.098, 0.155, 0.092]],
    ["ball", [0, 0.1, -0.02], [0.072, 0.1, 0.07]],
    ["limb", [0, 0.08, -0.045], [0, -0.05, -0.085], 0.045, 0.022],
    ...pair((x) => [
      // Folded wings, and feathered feet.
      ["limb", [x * 0.082, 0.22, -0.01], [x * 0.05, 0.02, -0.06], 0.034, 0.018],
      ["ball", [x * 0.036, 0.018, 0.035], [0.022, 0.02, 0.032]],
    ]),
  ],
  {
    blend: 0.009,
    ...bounds([-0.14, -0.09, -0.13], [0.14, 0.35, 0.12], 0.0095),
    paint(c, x, y, z) {
      const wing = z < 0.02 || Math.abs(x) > 0.075,
        streak =
          Math.sin(x * 210) * Math.sin(y * 70 + Math.sin(x * 160)) > 0.35,
        bar = Math.sin(y * 150 + x * 25) > 0.55;
      if (wing) c.setRGB(0.15, 0.098, 0.055).multiplyScalar(bar ? 1.9 : 1);
      else c.setRGB(0.4, 0.31, 0.2).multiplyScalar(streak ? 0.36 : 1);
      return 0.012;
    },
  },
);
const owlHead = solid(
  [
    ["ball", [0, 0.02, 0], [0.093, 0.08, 0.079]],
    ...pair((x) => [["ball", [x * 0.036, 0.018, 0.052], [0.04, 0.045, 0.024]]]),
  ],
  {
    blend: 0.007,
    ...bounds([-0.12, -0.08, -0.1], [0.12, 0.12, 0.105], 0.0085),
    paint(c, x, y, z) {
      const d = Math.hypot(Math.abs(x) - 0.036, y - 0.018),
        disc = z > 0.045 && d < 0.043;
      c.setRGB(0.17, 0.112, 0.064);
      if (disc)
        c.setRGB(0.36, 0.28, 0.19).multiplyScalar(
          d > 0.037 ? 0.25 : 0.8 + 0.35 * Math.sin(d * 520),
        );
      else if (Math.sin(y * 150 + Math.abs(x) * 90) > 0.5)
        c.multiplyScalar(1.7);
      return disc ? 0.003 : 0.009;
    },
  },
);
const piece = (mold) => {
  const m = new T.Mesh(mold.coat, mold.fur);
  m.castShadow = m.receiveShadow = true;
  return m;
};
// The nearest thing worth running from.
const threat = (h, list) =>
  list
    .filter(Boolean)
    .map((p) => [Math.hypot(p[0] - h.x, p[1] - h.z), p])
    .sort((a, b) => a[0] - b[0])[0] || [999, null];
export function makeCritters(scene, stir) {
  const all = new T.Group();
  scene.add(all);
  const dry = (x, z) => free([x, z], 0.05) && height(x, z) > 0.5;
  // ------------------------------------------------------------- squirrels
  const redMold = cast(squirrelBody, 5, 6),
    brush = cast(squirrelTail, 4, 9);
  const homes = [];
  for (const [cx, cz] of [
    [-34, 8],
    [-14, 22],
    [-48, -36],
    [22, -56],
  ]) {
    const t = trees
      .filter(
        (t) =>
          ["oak", "pine", "spruce", "birch"].includes(t[0]) &&
          homes.every((h) => distance(h, [t[1], t[2]]) > 9),
      )
      .sort(
        (a, b) =>
          Math.hypot(a[1] - cx, a[2] - cz) - Math.hypot(b[1] - cx, b[2] - cz),
      )[0];
    if (t) homes.push([t[1], t[2], t[3], t[0]]);
  }
  const squirrels = homes.map(([hx, hz, size, kind], i) => {
    const root = new T.Group(),
      body = new T.Group(),
      tail = piece(brush);
    body.add(piece(redMold), tail);
    tail.position.set(0, 0.075, -0.085);
    eyes(body, 0.0225, 0.135, 0.099, 0.0052);
    body.add(ball(0.0042, 0, 0.12, 0.13));
    root.add(body);
    root.scale.setScalar(1.18);
    all.add(root);
    return {
      root,
      body,
      tail,
      hx,
      hz,
      i,
      // How thick the trunk is to run up.
      trunk: (kind === "oak" ? 0.3 : 0.2) * size + 0.1,
      x: hx + 1.5,
      z: hz + 1.2,
      a: i,
      up: 0,
      round: i * 2,
      mode: "ground",
      wait: i,
      to: null,
      hop: 0,
      speed: 0,
    };
  });
  function scurry(h, t, dt, near) {
    const away = h.root.visible;
    h.wait -= dt;
    if (h.mode === "ground") {
      if (near[0] < 6.5) {
        h.mode = "flee";
        cue("scold", h.x, h.z);
      } else if (!h.to && h.wait < 0) {
        for (let k = 0; k < 8 && !h.to; k++) {
          const a = Math.random() * 6.28,
            r = 1 + Math.random() * 4.5,
            c = [h.hx + Math.sin(a) * r, h.hz + Math.cos(a) * r];
          if (dry(...c)) h.to = c;
        }
      }
    }
    let going = 0;
    const goal = h.mode === "flee" ? [h.hx, h.hz] : h.to;
    if (goal && h.mode !== "tree") {
      const dx = goal[0] - h.x,
        dz = goal[1] - h.z,
        d = Math.hypot(dx, dz);
      h.a += turnTo(h.a, Math.atan2(dx, dz)) * (1 - Math.exp(-dt * 13));
      going = h.mode === "flee" ? 4.6 : 2.3;
      if (h.mode === "flee" && d < h.trunk + 0.18) {
        h.mode = "tree";
        h.up = 0.1;
        h.round = Math.atan2(h.x - h.hx, h.z - h.hz);
        h.wait = 9 + Math.random() * 6;
        cue("scratch", h.x, h.z);
      } else if (d < 0.18) {
        h.to = null;
        h.wait = 1.4 + Math.random() * 4;
        going = 0;
      }
    }
    if (h.mode === "tree") {
      // Up and around to the far side, then down again once you have gone.
      const down = h.wait < 0 && near[0] > 8.5,
        top = 2.6 + h.i * 0.35;
      const v = down ? -1.1 : h.up < top ? 2.2 : 0;
      h.up = clamp(h.up + v * dt, 0, top);
      if (near[1]) {
        const far = Math.atan2(h.hx - near[1][0], h.hz - near[1][1]);
        if (h.up > 1 && !down)
          h.round += turnTo(h.round, far + 0.9) * (1 - Math.exp(-dt * 1.4));
      }
      h.round += v * dt * 0.35;
      const r = h.trunk;
      h.x = h.hx + Math.sin(h.round) * r;
      h.z = h.hz + Math.cos(h.round) * r;
      const lift = Math.abs(v) > 0 ? Math.abs(Math.sin(t * 15)) * 0.02 : 0;
      h.root.position.set(
        h.x + Math.sin(h.round) * lift,
        height(h.hx, h.hz) + h.up,
        h.z + Math.cos(h.round) * lift,
      );
      h.root.rotation.set(-PI / 2 + (down ? PI : 0), h.round + PI, 0, "YXZ");
      if (down) h.root.rotation.set(PI / 2, h.round, 0, "YXZ");
      h.body.rotation.x = 0;
      h.tail.rotation.x = -0.7 + Math.sin(t * 9) * 0.12 * (v ? 0 : 1);
      if (h.up <= 0.02 && down) {
        h.mode = "ground";
        h.to = null;
        h.wait = 1;
        h.x = h.hx + Math.sin(h.round) * (r + 0.25);
        h.z = h.hz + Math.cos(h.round) * (r + 0.25);
        h.a = h.round;
      }
      return away;
    }
    h.speed = damp(h.speed, going, 12, dt);
    h.x += Math.sin(h.a) * h.speed * dt;
    h.z += Math.cos(h.a) * h.speed * dt;
    h.hop += dt * (h.speed > 0.4 ? 3.1 + h.speed * 0.55 : 0);
    const k = Math.sin((h.hop % 1) * PI) * Math.min(1, h.speed),
      sit = h.speed < 0.3 ? 1 : 0;
    h.root.position.set(h.x, footing(h.x, h.z) + k * 0.075, h.z);
    h.root.rotation.set(0, h.a, 0, "YXZ");
    // Bounding is all in the back. Sitting up, it works at a nut.
    h.body.rotation.x = damp(
      h.body.rotation.x,
      sit
        ? -0.42 + Math.sin(t * 13) * 0.025
        : Math.cos((h.hop % 1) * PI) * -0.34,
      sit ? 6 : 22,
      dt,
    );
    h.tail.rotation.x = damp(
      h.tail.rotation.x,
      sit ? 0.42 + Math.max(0, Math.sin(t * 0.9 + h.i)) ** 12 * 0.35 : -0.95,
      9,
      dt,
    );
    return away;
  }
  // --------------------------------------------------------------- rabbits
  const softMold = cast(rabbitBody, 4, 7);
  const rabbits = warrens.flatMap(([wx, wz], n) =>
    [0, 1, 2].map((i) => {
      const root = new T.Group(),
        body = new T.Group();
      body.add(piece(softMold));
      eyes(body, 0.0335, 0.163, 0.117, 0.0072);
      body.add(ball(0.0055, 0, 0.146, 0.166, [1.3, 0.8, 0.8]));
      root.add(body);
      root.scale.setScalar(i === 2 ? 0.62 : 1.12);
      all.add(root);
      return {
        root,
        body,
        i: i + n * 3,
        wx,
        wz,
        x: wx + i * 0.9 - 1,
        z: wz + i * 0.7,
        a: i * 2,
        k: 0,
        gap: 1 + i,
        long: 0,
        hid: 0,
        scale: i === 2 ? 0.62 : 1.12,
      };
    }),
  );
  function graze(h, t, dt, near) {
    // One hop at a time: wait, gather, jump.
    const scared = near[0] < (h.scare ? 16 : 7.5);
    if (scared && !h.scare) cue("thump", h.x, h.z);
    h.scare = scared;
    const home = Math.hypot(h.x - h.wx, h.z - h.wz);
    if (h.hid > 0) {
      h.hid -= dt;
      if (near[0] < 22) h.hid = Math.max(h.hid, 6);
      h.root.scale.setScalar(damp(h.root.scale.x, 0.001, 9, dt));
      if (h.hid <= 0) h.a = Math.random() * 6;
      return;
    }
    h.root.scale.setScalar(damp(h.root.scale.x, h.scale, 5, dt));
    if (h.long > 0) {
      h.k += dt / h.long;
      if (h.k >= 1) {
        h.long = h.k = 0;
        h.gap = scared ? 0.03 : 0.7 + Math.random() * 5;
        if (scared && home < 0.8) h.hid = 14 + Math.random() * 10;
      } else {
        h.x += (Math.sin(h.a) * h.leap * dt) / h.long;
        h.z += (Math.cos(h.a) * h.leap * dt) / h.long;
      }
    } else if ((h.gap -= dt * (scared ? 6 : 1)) < 0) {
      const back = Math.atan2(h.wx - h.x, h.wz - h.z);
      h.a = scared
        ? back + (Math.random() - 0.5) * Math.min(1, home * 0.25)
        : home > 5
          ? back
          : h.a + (Math.random() - 0.5) * 2;
      h.leap = scared
        ? Math.min(1.25, home + 0.1)
        : 0.24 + Math.random() * 0.25;
      h.long = scared ? 0.25 : 0.3;
      const x = h.x + Math.sin(h.a) * h.leap,
        z = h.z + Math.cos(h.a) * h.leap;
      if (!scared && !dry(x, z)) h.long = 0;
    }
    const up = h.long ? Math.sin(h.k * PI) : 0;
    h.root.position.set(
      h.x,
      footing(h.x, h.z) + up * 0.42 * h.leap * h.scale || footing(h.x, h.z),
      h.z,
    );
    h.root.rotation.y +=
      turnTo(h.root.rotation.y, h.a) * (1 - Math.exp(-dt * 16));
    // Head down to eat, up to listen.
    const listen = near[0] < 15 && !scared;
    h.body.rotation.x = damp(
      h.body.rotation.x,
      h.long
        ? -0.4 * Math.cos(h.k * PI)
        : listen
          ? -0.3
          : 0.1 + Math.sin(t * 9 + h.i) * 0.02,
      14,
      dt,
    );
  }
  // --------------------------------------------------------------- the owl
  const plume = 3,
    owl = new T.Group(),
    owlTop = new T.Group();
  owl.add(piece(cast(owlBody, plume, 6)), owlTop);
  owlTop.position.y = 0.33;
  owlTop.add(piece(cast(owlHead, plume, 6)));
  const amber = new T.MeshStandardMaterial({
      color: 0xe08a18,
      roughness: 0.15,
      emissive: 0x5a2c00,
    }),
    lids = [];
  for (const s of [-1, 1]) {
    const e = new T.Mesh(new T.SphereGeometry(0.0165, 16, 12), amber),
      p = new T.Mesh(new T.SphereGeometry(0.0115, 14, 10), dark),
      l = new T.Mesh(
        new T.SphereGeometry(0.0195, 14, 8, 0, 6.3, 0, PI / 2),
        new T.MeshStandardMaterial({ color: 0x5c4a34, roughness: 1 }),
      );
    e.position.set(s * 0.036, 0.02, 0.071);
    p.position.set(s * 0.036, 0.02, 0.0785);
    l.position.copy(e.position);
    lids.push(l);
    owlTop.add(e, p, l);
  }
  const bill = new T.Mesh(
    new T.ConeGeometry(0.0085, 0.032, 8).rotateX(PI * 0.88),
    new T.MeshStandardMaterial({ color: 0x3c372e, roughness: 0.4 }),
  );
  bill.position.set(0, -0.006, 0.082);
  owlTop.add(bill);
  owl.scale.setScalar(1.12);
  owl.position.set(...snag.perch(height));
  owl.rotation.y = snag.a;
  all.add(owl);
  const bird = { yaw: 0, to: 0, wait: 3, blink: 0, tip: 0 };
  // --------------------------------------------------------------- the fox
  const round = [
    [-86, -44],
    [-60, -62],
    [-30, -66],
    [-6, -84],
    [16, -92],
    [44, -70],
    [74, -58],
    [92, -46],
  ].filter((p) => dry(...p));
  const fox = {
    b: null,
    x: round[0][0],
    z: round[0][1],
    a: 0,
    n: 1,
    way: 1,
    speed: 0,
    stop: 0,
    off: 0,
    here: false,
  };
  // ---------------------------------------------------------------- otters
  const otters = [];
  const ready = (async () => {
    const red = cast(foxShape, 3, 10);
    fox.b = await makeBeast(
      quadruped("fox_", {
        joints: foxJoints,
        mold: red,
        eyes: [0.0315, 0.502, 0.387, 0.0085],
        nose: [0.0115, 0, 0.462, 0.489],
      }),
      "fox_",
    );
    fox.b.root.visible = false;
    all.add(fox.b.root);
    const sleek = cast(otterShape, 5, 6);
    sleek.fur.roughness = 0.55;
    for (const [i, scale] of [1.12, 1, 0.66, 0.62].entries()) {
      const b = await makeBeast(
        quadruped("otter_", {
          joints: otterJoints,
          mold: sleek,
          eyes: [0.031, 0.217, 0.4, 0.0062],
          nose: [0.0105, 0, 0.196, 0.446, [1.3, 0.8, 0.7]],
        }),
        "otter_",
        scale,
      );
      b.root.rotation.order = "YXZ";
      all.add(b.root);
      otters.push({
        b,
        i,
        scale,
        x: holt[0] + i,
        z: holt[1] + i,
        y: 0,
        a: i,
        tip: 0,
        roll: 0,
        speed: 0,
        dive: 0,
        due: 3 + i * 4,
        float: 0,
      });
    }
  })();
  function play(t, dt, focus, diver, visitor) {
    const joined = diver && distance([diver.x, diver.z], holt) < 48;
    for (const h of otters) {
      const pup = h.i > 1,
        lead = pup ? otters[h.i - 2] : null;
      // Rings around each other, around the pier, or around whoever dives.
      const w = t * (0.33 + h.i * 0.05) + h.i * 1.9,
        c = joined
          ? [diver.x, diver.z]
          : [
              holt[0] + Math.sin(t * 0.045) * 9,
              holt[1] + Math.sin(t * 0.09) * 5,
            ],
        r = joined
          ? 2.3 + 0.7 * Math.sin(w * 0.7) + h.i * 0.25
          : 2.2 + 1.6 * Math.sin(w * 0.53);
      let gx = c[0] + Math.sin(w) * r,
        gz = c[1] + Math.cos(w * 1.13) * r;
      if (lead && !joined) {
        gx = lead.x - Math.sin(lead.a) * 0.75;
        gz = lead.z - Math.cos(lead.a) * 0.75;
      }
      if (visitor && !joined) {
        const d = Math.hypot(h.x - visitor[0], h.z - visitor[1]);
        if (d < 3.4) {
          gx += ((h.x - visitor[0]) / d) * 6;
          gz += ((h.z - visitor[1]) / d) * 6;
        }
      }
      if (height(gx, gz) > -0.7) gz += 5;
      const d = Math.hypot(gx - h.x, gz - h.z);
      h.due -= dt;
      if (h.due < 0 && !joined) {
        if (h.dive || h.float) {
          if (h.dive) {
            stir.splash(h.x, h.z, 0.34 * h.scale);
            if (Math.random() < 0.7) cue("chirp", h.x, h.z);
          }
          h.dive = h.float = 0;
          h.due = 5 + Math.random() * 9;
        } else if (Math.random() < 0.68) {
          h.dive = 1;
          h.due = 3 + Math.random() * 4;
          stir.splash(h.x, h.z, 0.42 * h.scale);
        } else {
          h.float = 1;
          h.due = 7 + Math.random() * 7;
        }
      }
      const lazy = h.float && !joined;
      h.speed = damp(
        h.speed,
        lazy ? 0.08 : clamp(d * 0.75, 0.35, joined ? 2.6 : 1.7),
        2,
        dt,
      );
      h.a +=
        turnTo(h.a, Math.atan2(gx - h.x, gz - h.z)) *
        (1 - Math.exp(-dt * (lazy ? 0.1 : 2.4)));
      h.x += Math.sin(h.a) * h.speed * dt;
      h.z += Math.cos(h.a) * h.speed * dt;
      const bed = height(h.x, h.z) + 0.25,
        deep = joined
          ? diver.y + Math.sin(w * 1.7) * 0.75 + 0.15
          : h.dive
            ? -1.7 - 0.6 * Math.sin(w)
            : lazy
              ? -0.1
              : -0.125,
        to = Math.max(bed, Math.min(-0.1, deep)),
        was = h.y;
      h.y = damp(h.y, to, joined ? 1.5 : 1.9, dt);
      const vy = dt ? (h.y - was) / dt : 0,
        under = h.y < -0.35;
      h.tip = damp(
        h.tip,
        clamp(-Math.atan2(vy, Math.max(0.5, h.speed)), -1.1, 1.1),
        5,
        dt,
      );
      // Rolling over is most of the fun.
      h.roll = damp(
        h.roll,
        lazy ? PI : under ? Math.sin(w * 1.9) * 1.1 : 0,
        2.6,
        dt,
      );
      const root = h.b.root,
        s = h.scale;
      root.visible = Math.hypot(h.x - focus.x, h.z - focus.z) < 150;
      if (!root.visible) continue;
      root.position.set(h.x, h.y - 0.13 * s * Math.cos(h.roll), h.z);
      root.rotation.set(h.tip, h.a, h.roll, "YXZ");
      h.b.pose(dt, t + h.i, {
        swim: 1,
        nod: lazy ? 0.9 : under ? 0 : -0.35,
        wag: 0.55,
        speed: 0,
      });
      if (!under && Math.random() < dt * 5)
        stir.touch(h.x, h.z, 0.16 * s, -0.012 * (0.4 + h.speed));
    }
  }
  // ----------------------------------------------------------- butterflies
  const flock = 46,
    wing = new T.BufferGeometry(),
    P = [],
    U = [];
  // Fore and hind wing on each side, a fan of points from the body.
  for (const s of [-1, 1])
    for (const shape of [
      [
        [0, 0.1],
        [0.35, 0.62],
        [0.95, 0.85],
        [1, 0.55],
        [0.7, 0.12],
        [0, -0.04],
      ],
      [
        [0, 0],
        [0.62, 0.08],
        [0.74, -0.25],
        [0.52, -0.62],
        [0.2, -0.6],
        [0, -0.16],
      ],
    ])
      for (let i = 1; i < shape.length - 1; i++)
        for (const [x, z] of [shape[0], shape[i], shape[i + 1]]) {
          P.push(x * s, 0, z);
          U.push(x, z);
        }
  wing.setAttribute("position", new T.Float32BufferAttribute(P, 3));
  wing.setAttribute("uv", new T.Float32BufferAttribute(U, 2));
  wing.setAttribute(
    "normal",
    new T.Float32BufferAttribute(
      P.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  const time = { value: 0 },
    flit = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.9 });
  flit.onBeforeCompile = (s) => {
    s.uniforms.time = time;
    s.vertexShader = s.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float time;varying vec2 vWing;",
      )
      .replace(
        "#include <begin_vertex>",
        `vec3 transformed=position;vWing=uv;
float id=fract(instanceMatrix[3].x*.013+float(gl_InstanceID)*.377);
// A few quick beats, then a glide.
float fl=sin(time*(21.+id*9.)+id*40.)*.75*smoothstep(-.5,.3,sin(time*1.7+id*30.))+.55;
transformed=vec3(position.x*cos(fl),abs(position.x)*sin(fl),position.z);`,
      );
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vWing;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
{float e=max(vWing.x*1.02,abs(vWing.y)*1.12);diffuseColor.rgb*=mix(1.,.06,smoothstep(.72,.8,e));
 diffuseColor.rgb*=mix(1.,.12,step(length(vWing-vec2(.5,.38)),.09));
 diffuseColor.rgb*=mix(1.,.05,step(vWing.x,.05));}`,
      );
  };
  const bright = new T.InstancedMesh(wing, flit, flock),
    colors = [0xf2ead2, 0xf0a020, 0xe6d44a, 0x5d86d8, 0xc8421e],
    flies = Array.from({ length: flock }, (_, i) => ({
      x: 1e4,
      z: 0,
      y: 0,
      a: i,
      k: i * 1.7,
    })),
    o = new T.Object3D(),
    tint = new T.Color();
  flies.forEach((_, i) => bright.setColorAt(i, tint.set(colors[i % 5])));
  bright.frustumCulled = false;
  all.add(bright);
  function flutter(t, dt, on, focus) {
    bright.visible = on;
    if (!on) return;
    time.value = t;
    flies.forEach((f, i) => {
      if (Math.hypot(f.x - focus.x, f.z - focus.z) > 34) {
        // Somewhere around you with grass or flowers under it.
        for (let n = 0; n < 6; n++) {
          const a = Math.random() * 6.28,
            r = 9 + Math.random() * 22;
          f.x = focus.x + Math.sin(a) * r;
          f.z = focus.z + Math.cos(a) * r;
          if (dry(f.x, f.z) && height(f.x, f.z) < 60) break;
          f.x = 1e4;
        }
      }
      f.a += (Math.sin(t * 0.9 + f.k) + Math.sin(t * 2.3 + f.k * 2)) * dt * 1.5;
      f.x += Math.sin(f.a) * dt * 0.95;
      f.z += Math.cos(f.a) * dt * 0.95;
      const g = f.x > 5e3 ? -50 : Math.max(0, height(f.x, f.z));
      o.position.set(
        f.x,
        g +
          0.65 +
          Math.sin(t * 1.1 + f.k) * 0.35 +
          Math.sin(t * 4.7 + f.k) * 0.07,
        f.z,
      );
      o.rotation.set(-0.3, f.a, 0, "YXZ");
      o.scale.setScalar(0.034 + (i % 5) * 0.004);
      o.updateMatrix();
      bright.setMatrixAt(i, o.matrix);
    });
    bright.instanceMatrix.needsUpdate = true;
  }
  return {
    ready,
    squirrels,
    rabbits,
    fox,
    otters,
    owl,
    flies,
    update(
      t,
      dt,
      { minute, focus, visitor, dog, diver, rain, winter, summer },
    ) {
      const wet = rain > 0.3,
        day = minute > 340 && minute < 1190;
      for (const h of squirrels) {
        h.root.visible =
          day && !wet && Math.hypot(h.hx - focus.x, h.hz - focus.z) < 75;
        if (h.root.visible) scurry(h, t, dt, threat(h, [visitor, dog]));
      }
      // Out at the two ends of the day, and all through a quiet evening.
      const out =
        !wet &&
        ((minute > 290 && minute < 640) || (minute > 960 && minute < 1330));
      for (const h of rabbits) {
        h.root.visible = out && Math.hypot(h.wx - focus.x, h.wz - focus.z) < 95;
        if (h.root.visible)
          graze(
            h,
            t,
            dt,
            threat(h, [visitor, dog, fox.here ? [fox.x, fox.z] : null]),
          );
      }
      // The owl sleeps through the day with its eyes shut.
      const dusk = minute > 1130 || minute < 370;
      owl.visible =
        Math.hypot(owl.position.x - focus.x, owl.position.z - focus.z) < 120;
      if (owl.visible) {
        const to =
            visitor && dusk
              ? Math.atan2(
                  visitor[0] - owl.position.x,
                  visitor[1] - owl.position.z,
                ) - owl.rotation.y
              : null,
          d = visitor
            ? distance(visitor, [owl.position.x, owl.position.z])
            : 99,
          face = to == null ? 0 : Math.atan2(Math.sin(to), Math.cos(to));
        if ((bird.wait -= dt) < 0) {
          bird.wait = 2 + Math.random() * 5;
          // It turns to watch you, most of the way around if need be.
          bird.to = !dusk
            ? 0
            : d < 24 && Math.random() < 0.75
              ? face
              : (Math.random() - 0.5) * 4.2;
          bird.lean = d < 24 && Math.random() < 0.4 ? 0.3 : 0;
        }
        bird.yaw = damp(bird.yaw, clamp(bird.to, -2.5, 2.5), 5, dt);
        bird.tip = damp(bird.tip, bird.lean || 0, 4, dt);
        owlTop.rotation.set(0.05, bird.yaw, bird.tip, "YXZ");
        bird.blink = dusk ? (t % 4.7 < 0.16 ? 1 : 0) : 1;
        lids.forEach(
          (l) =>
            (l.rotation.x = damp(
              l.rotation.x,
              bird.blink ? 1.45 : -0.45,
              26,
              dt,
            )),
        );
        owl.scale.y = 1.12 + Math.sin(t * 1.3) * 0.006;
      }
      // Around the edge of town by the same way every night.
      if (fox.b) {
        const abroad = !wet && (minute > 1085 || minute < 385);
        fox.off -= dt;
        if (abroad && !fox.here && fox.off < 0) {
          fox.here = true;
          // It comes out where it is likely to be seen, at a distance.
          const by = round
            .map((p, i) => [Math.abs(distance(p, [focus.x, focus.z]) - 34), i])
            .sort((a, b) => a[0] - b[0])[0][1];
          [fox.x, fox.z] = round[by];
          fox.n = by;
        }
        if (!abroad) fox.here = false;
        const [d, from] = threat(fox, [visitor, dog]);
        fox.b.root.visible =
          fox.here && Math.hypot(fox.x - focus.x, fox.z - focus.z) < 190;
        if (fox.here) {
          let going = 1.5,
            way = fox.a,
            look = 0,
            nod = 0.12;
          if (d < 8.5) fox.fled = 5;
          fox.fled = (fox.fled || 0) - dt;
          if (fox.fled > 0 && from) {
            going = 5.6;
            way =
              Math.atan2(fox.x - from[0], fox.z - from[1]) + Math.sin(t) * 0.3;
            if (d > 55) {
              fox.here = false;
              fox.off = 45;
            }
          } else {
            let [gx, gz] = round[fox.n];
            if (Math.hypot(gx - fox.x, gz - fox.z) < 1.6) {
              if (fox.n + fox.way < 0 || fox.n + fox.way >= round.length)
                fox.way *= -1;
              fox.n += fox.way;
              [gx, gz] = round[fox.n];
              fox.stop = 3 + Math.random() * 4;
            }
            fox.stop -= dt;
            way = Math.atan2(gx - fox.x, gz - fox.z) + Math.sin(t * 0.7) * 0.25;
            if (d < 19 && from) {
              // Caught in the open, it stands and considers you.
              going = 0;
              look = clamp(
                turnTo(fox.a, Math.atan2(from[0] - fox.x, from[1] - fox.z)),
                -1.1,
                1.1,
              );
              nod = 0;
              way = fox.a;
            } else if (fox.stop > 0) {
              going = 0;
              nod = 0.95 + Math.sin(t * 5) * 0.07;
              way = fox.a;
            }
          }
          fox.speed = damp(fox.speed, going, 3.5, dt);
          fox.a += turnTo(fox.a, way) * (1 - Math.exp(-dt * 2.6));
          const x = fox.x + Math.sin(fox.a) * fox.speed * dt,
            z = fox.z + Math.cos(fox.a) * fox.speed * dt;
          if (dry(x, z)) [fox.x, fox.z] = [x, z];
          else fox.a += dt * 3;
          fox.b.root.position.set(fox.x, footing(fox.x, fox.z), fox.z);
          fox.b.root.rotation.y = fox.a;
          fox.b.pose(dt, t, {
            speed: fox.speed,
            look,
            nod,
            wag: 0.12,
            droop: 0.15,
          });
        }
      }
      if (otters.length === 4) {
        if (diver || (minute > 330 && minute < 1290))
          play(t, dt, focus, diver, visitor);
        else otters.forEach((h) => (h.b.root.visible = false));
      }
      flutter(
        t,
        dt,
        day &&
          !wet &&
          winter < 0.4 &&
          minute > 480 &&
          minute < 1100 &&
          summer > 0.2,
        focus,
      );
    },
  };
}
