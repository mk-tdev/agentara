// The visitor's backpack: canvas, leather straps, and the tent rolled up under
// it. It rides on the shoulders and moves with the back that carries it.
import * as T from "three";
import { Kit } from "./kit.js";
const PI = Math.PI,
  canvas = 0x5d6b45,
  dark = 0x47523a,
  leather = 0x6b4326,
  brass = 0xc2a050;
// A box with soft edges, bulging a little in the middle.
function stuffed(w, h, d, bulge = 0.12) {
  const g = new T.BoxGeometry(w, h, d, 8, 10, 6),
    p = g.attributes.position,
    r = Math.min(w, h, d) * 0.3;
  for (let i = 0; i < p.count; i++) {
    const at = [p.getX(i), p.getY(i), p.getZ(i)],
      core = [w, h, d].map((s, k) =>
        Math.max(r - s / 2, Math.min(s / 2 - r, at[k])),
      ),
      out = at.map((v, k) => v - core[k]),
      l = Math.hypot(...out) || 1,
      full =
        1 +
        bulge * Math.cos((at[1] / h) * PI) * Math.cos((at[0] / w) * PI * 0.8);
    p.setXYZ(
      i,
      core[0] + (out[0] / l) * r,
      core[1] + (out[1] / l) * r,
      (core[2] + (out[2] / l) * r) * full,
    );
  }
  g.computeVertexNormals();
  return g;
}
// A flat strap along a curve, with a little thickness.
function strap(points, wide, thick = 0.009) {
  const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))),
    n = 26,
    pos = [],
    uv = [],
    index = [],
    along = new T.Vector3(),
    side = new T.Vector3(),
    up = new T.Vector3();
  for (let i = 0; i <= n; i++) {
    const c = curve.getPoint(i / n);
    curve.getTangent(i / n, along);
    side.set(1, 0, 0).addScaledVector(along, -along.x).normalize();
    up.copy(along).cross(side);
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      const v = c
        .clone()
        .addScaledVector(side, (a * wide) / 2)
        .addScaledVector(up, (b * thick) / 2);
      pos.push(v.x, v.y, v.z);
      uv.push(a, i / 4);
    }
    if (i)
      for (let k = 0; k < 4; k++) {
        const a = (i - 1) * 4 + k,
          b = (i - 1) * 4 + ((k + 1) % 4);
        index.push(a, b, b + 4, a, b + 4, a + 4);
      }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
// When it is on your back. Sitting down, swimming or in a small boat, it is not.
export const laden = ({ room, seated, pose, sled }) =>
  !seated &&
  !sled &&
  pose !== "sleep" &&
  !["swim", "sauna", "lake", "race", "cable", "canyon"].includes(room);
export function makePack() {
  const cloth = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      side: T.DoubleSide,
    }),
    metal = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.35,
      metalness: 0.7,
    }),
    mats = { cloth, metal },
    // +y toward the head, +z the way the wearer faces, origin on the back.
    all = new T.Group(),
    k = new Kit().place(0, 0, 0),
    harness = new Kit().place(0, 0, 0),
    tent = new Kit().place(0, 0, 0);
  const put = (kit, g, x, y, z, color, rx = 0) =>
    kit.add("cloth", g, x, y, z, rx, 0, 0, color);
  put(k, stuffed(0.31, 0.43, 0.17), 0, -0.02, -0.1, canvas);
  // Lid, front pocket and one on each side.
  put(k, stuffed(0.325, 0.1, 0.2, 0.05), 0, 0.2, -0.105, dark, 0.08);
  put(k, stuffed(0.22, 0.17, 0.07), 0, -0.1, -0.205, dark);
  for (const s of [-1, 1]) {
    put(k, stuffed(0.06, 0.18, 0.11), s * 0.17, -0.1, -0.1, dark);
    // Straps over the lid, each with a buckle.
    k.box("cloth", 0.022, 0.2, 0.006, s * 0.07, 0.1, -0.213, leather, 0.06);
    k.box("metal", 0.032, 0.026, 0.008, s * 0.07, 0.035, -0.218, brass);
    harness.add(
      "cloth",
      strap(
        [
          [s * 0.085, 0.16, -0.02],
          [s * 0.105, 0.225, 0.035],
          [s * 0.125, 0.225, 0.115],
          [s * 0.135, 0.13, 0.195],
          [s * 0.145, 0, 0.2],
          [s * 0.17, -0.1, 0.13],
          [s * 0.165, -0.16, 0.03],
          [s * 0.13, -0.19, -0.04],
        ],
        0.046,
      ),
      0,
      0,
      0,
      0,
      0,
      0,
      leather,
    );
  }
  k.add(
    "cloth",
    new T.TorusGeometry(0.035, 0.008, 6, 16, PI),
    0,
    0.235,
    -0.03,
    0,
    0,
    0,
    leather,
  );
  tent.pole("cloth", 0.062, 0.4, 0, -0.3, -0.1, 0xb5623a, 0, PI / 2, 0.062, 18);
  for (const s of [-1, 1])
    tent.pole(
      "cloth",
      0.066,
      0.022,
      s * 0.11,
      -0.3,
      -0.1,
      leather,
      0,
      PI / 2,
      0.066,
      18,
    );
  const roll = tent.build(mats),
    straps = harness.build(mats);
  all.add(k.build(mats), straps, roll);
  all.visible = false;
  const chest = new T.Vector3(),
    seat = new T.Vector3(),
    v = new T.Vector3(),
    x = new T.Vector3(),
    y = new T.Vector3(),
    z = new T.Vector3(),
    m = new T.Matrix4(),
    inv = new T.Matrix4();
  // It hangs from the wearer, so it is out of sight whenever they are.
  function hang(root, at) {
    if (all.parent !== root) root.add(all);
    m.makeBasis(x, y, z).setPosition(at);
    inv.copy(root.matrixWorld).invert().multiply(m);
    inv.decompose(all.position, all.quaternion, all.scale);
    all.visible = true;
  }
  return {
    all,
    hide() {
      all.visible = false;
    },
    // Call last, once the figure has settled for this frame.
    wear(p, { bulk = 0, tent = true } = {}) {
      const b = p.bones,
        size = p.tall / 1.76;
      if (!b.L_UpperArm || !b.L_Thigh) return (all.visible = false);
      p.root.updateMatrixWorld(true);
      b.L_UpperArm.getWorldPosition(chest);
      b.R_UpperArm.getWorldPosition(v);
      x.copy(chest).sub(v).normalize();
      chest.add(v).multiplyScalar(0.5);
      b.L_Thigh.getWorldPosition(seat);
      seat.add(b.R_Thigh.getWorldPosition(v)).multiplyScalar(0.5);
      y.copy(chest).sub(seat).normalize();
      z.copy(x).cross(y).normalize();
      x.copy(y).cross(z);
      const at = v
        .copy(chest)
        .addScaledVector(y, -0.15 * size)
        .addScaledVector(z, -(0.095 + bulk) * size);
      for (const o of [x, y, z]) o.multiplyScalar(size);
      straps.visible = true;
      roll.visible = tent;
      hang(p.root, at);
    },
    // Set down beside someone, upright, facing `a`.
    rest(p, at, a, tent = true) {
      p.root.updateMatrixWorld(true);
      x.set(Math.cos(a), 0, -Math.sin(a));
      y.set(0, 1, 0);
      z.set(Math.sin(a), 0, Math.cos(a));
      straps.visible = false;
      roll.visible = tent;
      hang(p.root, v.copy(at).setY(at.y + (tent ? 0.365 : 0.235)));
    },
  };
}
