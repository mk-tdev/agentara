// Brown bears. The body is modelled here as rounded masses melted together,
// given bones, and covered in fur made of many thin layers.
import * as T from "three";
import { makeBeast } from "./beast.js";
import { geometry, melt, pelt, sculpt } from "./sculpt.js";
import { trees } from "./nature.js";
import { bearHomes } from "./town.js";
import { height } from "./terrain.js";
import { cue } from "./sound.js";
const PI = Math.PI,
  damp = T.MathUtils.damp,
  prefix = "bear_";
// Joints in meters, facing +z.
const joints = {
  Pelvis: [null, 0, 0.92, -0.5],
  Spine: ["Pelvis", 0, 0.95, -0.1],
  Chest: ["Spine", 0, 0.98, 0.32],
  Neck: ["Chest", 0, 1.0, 0.56],
  Neck1: ["Neck", 0, 1.02, 0.74],
  Head: ["Neck1", 0, 1.04, 0.92],
  Tail: ["Pelvis", 0, 0.98, -0.88],
  Tail1: ["Tail", 0, 0.92, -0.95],
};
for (const [s, x] of [
  ["L", 1],
  ["R", -1],
])
  Object.assign(joints, {
    [s + "_UpperArm"]: ["Chest", x * 0.19, 0.84, 0.44],
    [s + "_Forearm"]: [s + "_UpperArm", x * 0.21, 0.5, 0.36],
    [s + "_Hand"]: [s + "_Forearm", x * 0.21, 0.12, 0.45],
    [s + "_Finger0"]: [s + "_Hand", x * 0.21, 0.05, 0.62],
    [s + "_Thigh"]: ["Pelvis", x * 0.18, 0.82, -0.52],
    [s + "_Calf"]: [s + "_Thigh", x * 0.22, 0.47, -0.4],
    [s + "_Foot"]: [s + "_Calf", x * 0.21, 0.12, -0.6],
    [s + "_Toe0"]: [s + "_Foot", x * 0.21, 0.05, -0.4],
  });
// Flesh: [bone, "ball", center, radii] or [bone, "limb", from, to, r, r2].
const flesh = [
  ["Spine", "ball", [0, 0.83, -0.08], [0.34, 0.35, 0.6]],
  ["Pelvis", "ball", [0, 0.87, -0.5], [0.33, 0.35, 0.38]],
  ["Chest", "ball", [0, 0.87, 0.34], [0.3, 0.35, 0.36]],
  ["Chest", "ball", [0, 1.15, 0.27], [0.16, 0.15, 0.25]],
  ["Neck", "limb", [0, 0.98, 0.46], [0, 1.03, 0.7], 0.25, 0.21],
  ["Neck1", "limb", [0, 1.03, 0.7], [0, 1.06, 0.92], 0.21, 0.17],
  ["Head", "ball", [0, 1.075, 0.98], [0.168, 0.155, 0.18]],
  ["Head", "limb", [0, 1.02, 1.1], [0, 0.985, 1.28], 0.092, 0.064],
  ["Head", "ball", [0.142, 1.262, 0.92], [0.07, 0.08, 0.056]],
  ["Head", "ball", [-0.142, 1.262, 0.92], [0.07, 0.08, 0.056]],
  ["Tail", "ball", [0, 0.96, -0.88], [0.05, 0.075, 0.05]],
];
for (const [s, x] of [
  ["L", 1],
  ["R", -1],
])
  flesh.push(
    [
      s + "_UpperArm",
      "limb",
      [x * 0.17, 0.86, 0.42],
      [x * 0.21, 0.5, 0.36],
      0.165,
      0.11,
    ],
    [
      s + "_Forearm",
      "limb",
      [x * 0.21, 0.5, 0.36],
      [x * 0.21, 0.13, 0.45],
      0.11,
      0.082,
    ],
    [s + "_Hand", "ball", [x * 0.21, 0.065, 0.52], [0.098, 0.066, 0.135]],
    [
      s + "_Thigh",
      "limb",
      [x * 0.15, 0.82, -0.52],
      [x * 0.21, 0.48, -0.42],
      0.22,
      0.135,
    ],
    [
      s + "_Calf",
      "limb",
      [x * 0.21, 0.48, -0.42],
      [x * 0.21, 0.13, -0.6],
      0.13,
      0.082,
    ],
    [s + "_Foot", "ball", [x * 0.21, 0.065, -0.5], [0.095, 0.066, 0.16]],
  );
// Melt together, but keep left legs from sticking to right ones.
const blend = 0.036,
  mass = melt(flesh, blend);
// How far forward the face reaches at this height and width.
function front(x, y) {
  let z = 1.5;
  while (mass(x, y, z) > 0 && z > 0.8) z -= 0.002;
  return z;
}
const gaze = [0.07, 1.108],
  socket = front(...gaze);
const shape = () =>
  sculpt({
    flesh,
    joints,
    blend,
    step: 0.032,
    lo: [-0.46, -0.05, -1.05],
    n: [29, 44, 77],
    spread: 0.045,
    paint(c, x, y, z) {
      // Dark legs, a paler grizzled back, a tan muzzle.
      const leg = T.MathUtils.smoothstep(0.62 - y, 0, 0.35),
        muzzle = z > 1.05 ? T.MathUtils.smoothstep(z, 1.13, 1.25) : 0,
        hump = T.MathUtils.smoothstep(y, 0.95, 1.2) * (z < 0.9 ? 1 : 0.35);
      c.setRGB(0.125, 0.066, 0.031);
      c.lerp(new T.Color(0.036, 0.021, 0.013), leg * 0.85);
      c.lerp(new T.Color(0.235, 0.14, 0.07), hump * 0.6);
      c.lerp(new T.Color(0.2, 0.125, 0.07), muzzle * 0.5);
      return (
        0.062 *
        (1 - muzzle * 0.8) *
        (1 - 0.55 * leg) *
        (z > 0.86 ? 0.5 : 1) *
        (y < 0.13 ? 0.45 : 1) *
        // Short on the ears, bare around the eyes.
        (y > 1.2 && z > 0.85 ? 0.55 : 1) *
        T.MathUtils.smoothstep(
          Math.hypot(Math.abs(x) - gaze[0], y - gaze[1], z - socket),
          0.01,
          0.034,
        ) *
        (1 + hump * 0.25)
      );
    },
  });
let mold = null;
export function bearFigure() {
  mold ??= (() => {
    const s = shape();
    return {
      coat: geometry(
        s,
        Array.from({ length: 15 }, (_, i) => i / 14),
      ),
      // From a distance three layers are enough.
      plain: geometry(s, [0, 0.25, 0.5]),
      fur: pelt(),
    };
  })();
  const bones = {},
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
    });
  const all = new T.Group();
  all.add(bones.Pelvis);
  all.updateMatrixWorld(true);
  const mesh = new T.SkinnedMesh(mold.coat, mold.fur);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  all.groom = (near) => (mesh.geometry = near ? mold.coat : mold.plain);
  mesh.bind(new T.Skeleton(list));
  all.add(mesh);
  const dark = new T.MeshStandardMaterial({ color: 0x0c0a09, roughness: 0.22 }),
    horn = new T.MeshStandardMaterial({ color: 0x4d4234, roughness: 0.45 }),
    stick = (bone, g, material, x, y, z) => {
      const m = new T.Mesh(g, material),
        [, u, v, w] = joints[bone];
      m.position.set(x - u, y - v, z - w);
      bones[bone].add(m);
    };
  for (const x of [-1, 1]) {
    stick(
      "Head",
      new T.SphereGeometry(0.0175, 14, 10),
      dark,
      x * gaze[0],
      gaze[1],
      socket - 0.004,
    );
    for (const [bone, z] of [
      [x > 0 ? "L_Hand" : "R_Hand", 0.655],
      [x > 0 ? "L_Foot" : "R_Foot", -0.335],
    ])
      for (let i = 0; i < 5; i++)
        stick(
          bone,
          new T.ConeGeometry(0.0085, 0.06, 6).rotateX(PI * 0.66),
          horn,
          x * 0.21 + (i - 2) * 0.034,
          0.035,
          z - Math.abs(i - 2) * 0.012,
        );
  }
  stick(
    "Head",
    new T.SphereGeometry(1, 14, 10).scale(0.034, 0.025, 0.022),
    dark,
    0,
    1.012,
    front(0, 1.012) - 0.004,
  );
  return all;
}
const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
export function makeBears(scene) {
  const all = [];
  const ready = Promise.all(
    bearHomes.map(async ([x, z], i) => {
      const figure = bearFigure(),
        b = await makeBeast(figure, prefix, [1.12, 0.98, 1.06][i % 3]);
      b.root.visible = false;
      scene.add(b.root);
      const near = trees.filter((t) => Math.hypot(t[1] - x, t[2] - z) < 16);
      all.push({
        b,
        figure,
        i,
        home: [x, z],
        near,
        x,
        z,
        a: i * 2,
        speed: 0,
        nose: 1,
        wary: 0,
        off: 0,
        sat: 0,
      });
    }),
  );
  return {
    ready,
    all,
    update(t, dt, { minute, focus, visitor, winter }) {
      for (const h of all) {
        const root = h.b.root,
          d = Math.hypot(h.x - focus.x, h.z - focus.z);
        // Asleep in a den all winter.
        root.visible = winter < 0.5 && d < 170;
        if (!root.visible) continue;
        h.figure.groom(d < 40);
        const near = visitor
            ? Math.hypot(visitor[0] - h.x, visitor[1] - h.z)
            : 999,
          night = minute < 270 || minute > 1320,
          beat = Math.floor((t + h.i * 13) / 11),
          toward = visitor ? Math.atan2(visitor[0] - h.x, visitor[1] - h.z) : 0;
        let going = 0,
          way = h.a,
          sit = 0,
          lie = 0;
        // They notice from a long way off, and leave before you are close.
        if (near < 24 && !h.wary) {
          h.wary = 0.01;
          cue("huff", h.x, h.z);
        } else if (near > 34) h.wary = 0;
        if (h.wary) h.wary += dt;
        if (near < 13 && h.off <= 0) {
          h.off = 9;
          cue("huff", h.x, h.z, 1.4);
        }
        if (h.off > 0) {
          h.off -= dt;
          going = near < 8 ? 5 : 2.5;
          way = toward + PI + Math.sin(h.i * 3) * 0.4;
        } else if (h.wary) {
          // Look at you, sniff, and wait to see what you will do.
        } else if (night) lie = 1;
        else if (beat % 5 === 2) sit = 1;
        else if (beat % 2) {
          going = 0.75;
          way = Math.atan2(
            h.home[0] + Math.sin(beat * 1.9 + h.i) * 5 - h.x,
            h.home[1] + Math.cos(beat * 2.7 + h.i) * 5 - h.z,
          );
        }
        // Around the trunks, not through them.
        if (going)
          for (const q of h.near) {
            const u = q[1] - h.x,
              w = q[2] - h.z,
              l = Math.hypot(u, w);
            if (l > 2.6) continue;
            const by = turnTo(way, Math.atan2(u, w));
            if (Math.abs(by) < 1.3)
              way -= Math.sign(by || 1) * (1.4 - Math.abs(by)) * (2.9 - l);
          }
        h.speed = damp(h.speed, going, going > h.speed ? 1.6 : 2.6, dt);
        h.a += turnTo(h.a, way) * (1 - Math.exp(-dt * (h.off > 0 ? 3 : 1.1)));
        const nx = h.x + Math.sin(h.a) * h.speed * dt,
          nz = h.z + Math.cos(h.a) * h.speed * dt;
        if (
          h.near.every(
            (q) =>
              Math.hypot(q[1] - nx, q[2] - nz) > 0.75 ||
              Math.hypot(q[1] - h.x, q[2] - h.z) >
                Math.hypot(q[1] - nx, q[2] - nz) ===
                false,
          )
        )
          [h.x, h.z] = [nx, nz];
        // Never far from home, and never down among the houses.
        if (Math.hypot(h.x - h.home[0], h.z - h.home[1]) > 26 && near > 30)
          [h.x, h.z] = h.home;
        const l = 0.7,
          fore = height(h.x + Math.sin(h.a) * l, h.z + Math.cos(h.a) * l),
          aft = height(h.x - Math.sin(h.a) * l, h.z - Math.cos(h.a) * l),
          side =
            height(h.x + Math.cos(h.a) * 0.3, h.z - Math.sin(h.a) * 0.3) -
            height(h.x - Math.cos(h.a) * 0.3, h.z + Math.sin(h.a) * 0.3);
        root.position.set(h.x, (fore + aft) / 2, h.z);
        root.rotation.set(
          -Math.atan2(fore - aft, 2 * l),
          h.a,
          Math.atan2(side, 0.6) * 0.8,
          "YXZ",
        );
        h.nose = damp(
          h.nose,
          going > 1 || h.wary || sit || lie ? 0 : 1,
          1.6,
          dt,
        );
        if (d > 110) continue;
        const stare = turnTo(h.a, toward);
        h.b.pose(dt, t, {
          speed: h.speed,
          sit,
          lie,
          graze: h.nose * (0.62 + 0.1 * Math.sin(t * 1.7 + h.i)),
          nod:
            h.wary && h.off <= 0 ? -0.18 + 0.05 * Math.sin(t * 5) : lie * 0.25,
          look:
            h.wary && h.off <= 0 && Math.abs(stare) < 2.2
              ? stare
              : Math.sin(t * 0.37 + h.i) * 0.25,
        });
      }
    },
  };
}
