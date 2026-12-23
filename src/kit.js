import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
// Collects small parts and bakes them into one mesh per material, so a whole
// town of detailed buildings costs a couple of dozen draw calls.
const tint = new T.Color(),
  part = new T.Matrix4(),
  turn = new T.Euler(),
  quat = new T.Quaternion(),
  one = new T.Vector3(1, 1, 1),
  at = new T.Vector3();
export class Kit {
  constructor() {
    this.parts = new Map();
    this.frame = new T.Matrix4();
  }
  // Move the local origin, as when starting the next building.
  place(x, y, z, a = 0) {
    this.frame.makeRotationY(a).setPosition(x, y, z);
    return this;
  }
  add(mat, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, color = 0xffffff) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    // Round shapes come with 0–1 UVs. Stretch those to meters as well.
    const round =
      geo.type === "CylinderGeometry" || geo.type === "ConeGeometry";
    if (round || geo.type === "SphereGeometry") {
      const o = geo.parameters,
        r = o.radiusBottom ?? o.radius,
        r2 = o.radiusTop ?? 0,
        u = 6.283 * Math.max(r, r2),
        h = round ? Math.hypot(o.height, r - r2) : 3.14 * r,
        uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++)
        uv.setXY(i, uv.getX(i) * u, uv.getY(i) * h);
    }
    for (const k of Object.keys(g.attributes))
      if (!["position", "normal", "uv"].includes(k)) g.deleteAttribute(k);
    part.compose(
      at.set(x, y, z),
      quat.setFromEuler(turn.set(rx, ry, rz, "YXZ")),
      one,
    );
    g.applyMatrix4(part).applyMatrix4(this.frame);
    tint.set(color);
    const n = g.attributes.position.count,
      c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) tint.toArray(c, i * 3);
    g.setAttribute("color", new T.BufferAttribute(c, 3));
    g.morphAttributes = {};
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push(g);
    geo.dispose?.();
    return this;
  }
  box(mat, w, h, d, x, y, z, color, rx = 0, ry = 0, rz = 0) {
    return this.add(mat, slab(w, h, d), x, y, z, rx, ry, rz, color);
  }
  pole(mat, r, h, x, y, z, color, rx = 0, rz = 0, r2 = r, sides = 10) {
    const g = new T.CylinderGeometry(r2, r, h, sides);
    return this.add(mat, g, x, y, z, rx, 0, rz, color);
  }
  ball(mat, r, x, y, z, color, detail = 1) {
    return this.add(
      mat,
      new T.IcosahedronGeometry(r, detail),
      x,
      y,
      z,
      0,
      0,
      0,
      color,
    );
  }
  build(materials, shadow = true) {
    const root = new T.Group();
    for (const [k, list] of this.parts) {
      const m = new T.Mesh(mergeGeometries(list), materials[k]);
      if (!materials[k]) throw Error("No material " + k);
      list.forEach((g) => g.dispose());
      m.castShadow = shadow && !materials[k].transparent;
      m.receiveShadow = true;
      m.name = k;
      m.matrixAutoUpdate = false;
      root.add(m);
    }
    return root;
  }
}
// A box whose UVs are in meters, with planks running the long way.
export function slab(w, h, d) {
  const g = new T.BoxGeometry(w, h, d),
    uv = g.attributes.uv,
    size = [
      [d, h],
      [d, h],
      [w, d],
      [w, d],
      [w, h],
      [w, h],
    ];
  for (let i = 0; i < uv.count; i++) {
    const [u, v] = size[Math.floor(i / 4)];
    uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v);
  }
  return g;
}
// Extruded outline in the XY plane, centered on z.
export function prism(points, depth) {
  const s = new T.Shape(points.map((p) => new T.Vector2(...p)));
  const g = new T.ExtrudeGeometry(s, { depth, bevelEnabled: false });
  g.translate(0, 0, -depth / 2);
  return g;
}
