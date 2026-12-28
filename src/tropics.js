// What grows here: coconut palms, bananas and bougainvillea, all built by hand.
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { paint } from "./assets.js";
import { random } from "./nature.js";
const PI = Math.PI,
  UP = new T.Vector3(0, 1, 0);

// One half of a frond, seen flat: the rib runs along the bottom edge and the
// leaflets lean out from it toward the tip.
const frondMap = () =>
  paint(512, 128, (g, w, h) => {
    const r = random(5);
    g.lineCap = "round";
    for (let i = 0; i < 40; i++) {
      const u = 0.03 + (i / 40) * 0.93,
        long = h * (0.97 - 0.62 * u ** 3) * Math.min(1, 0.45 + u * 6),
        lean = 44 + 50 * u + r() * 12,
        x = u * w;
      const shade = 0.75 + r() * 0.35,
        q = g.createLinearGradient(x, h, x + lean, h - long);
      q.addColorStop(0, `rgb(${96 * shade},${128 * shade},${46 * shade})`);
      q.addColorStop(1, `rgb(${172 * shade},${186 * shade},${84 * shade})`);
      g.fillStyle = q;
      g.beginPath();
      g.moveTo(x - 1.6, h);
      g.quadraticCurveTo(x + lean * 0.3, h - long * 0.6, x + lean, h - long);
      g.quadraticCurveTo(x + lean * 0.5, h - long * 0.5, x + 2, h);
      g.fill();
    }
    g.fillStyle = "#a9a55a";
    g.fillRect(0, h - 5, w * 0.98, 5);
  });
// A strip of leaf that arches out, droops, and folds down from its rib.
function blade(steps, along, wide, fold) {
  const pos = [],
    uv = [],
    index = [];
  for (const side of [-1, 1]) {
    const from = pos.length / 3;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps,
        [out, up] = along(u),
        w = wide(u),
        f = fold(u);
      pos.push(0, up, out, side * w * Math.cos(f), up - w * Math.sin(f), out);
      uv.push(u, 0, u, 1);
      if (i) {
        const a = from + i * 2 - 2;
        side > 0
          ? index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3)
          : index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
// Leaves are lit as one open crown rather than as separate cards.
function crown(g, x, y, z, lift = 0.8) {
  const p = g.attributes.position,
    n = g.attributes.normal,
    v = new T.Vector3(),
    w = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i) - x, p.getY(i) - y + lift, p.getZ(i) - z).normalize();
    w.fromBufferAttribute(n, i);
    if (w.y < 0) w.negate();
    v.multiplyScalar(0.6).add(w.multiplyScalar(0.6)).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
export function growPalm() {
  const r = random(17),
    size = 10.6,
    top = 8.6,
    bend = (t) => new T.Vector3(1.5 * t ** 1.7, top * t, 0.35 * t * t);
  // The trunk swells at the foot, leans, and is ringed where old fronds fell.
  const rings = 26,
    sides = 9,
    wood = new T.CylinderGeometry(1, 1, 1, sides, rings),
    p = wood.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) + 0.5,
      c = bend(t),
      row = Math.round(t * rings),
      thick =
        (0.125 + 0.05 * (1 - t) + 0.17 * Math.exp(-t * 16)) *
        (row % 2 ? 1.05 : 0.95);
    p.setXYZ(i, c.x + p.getX(i) * thick, c.y, c.z + p.getZ(i) * thick);
    wood.attributes.uv.setXY(i, wood.attributes.uv.getX(i) * 2, t * 13);
  }
  wood.computeVertexNormals();
  const c = bend(1),
    leaves = [],
    nuts = [];
  for (let i = 0; i < 30; i++) {
    const a = i * 2.39996 + r() * 0.3,
      // Young fronds stand up in the middle; the oldest hang against the trunk.
      age = i / 29,
      rise = 1.15 - 1.75 * age,
      long = 3.5 + r() * 0.7 - 0.7 * Math.abs(age - 0.5),
      g = blade(
        9,
        (u) => {
          const q = rise - u * (1.25 + 0.4 * age);
          return [
            long * u * Math.cos((rise + q) / 2),
            long * u * Math.sin((rise + q) / 2),
          ];
        },
        (u) => 0.78 * Math.min(1, 0.3 + u * 5) * (1 - 0.55 * u ** 2.5),
        (u) => 0.45 + 0.75 * u + 0.35 * age,
      );
    g.rotateZ((r() - 0.5) * 0.5)
      .rotateY(a)
      .translate(c.x, c.y, c.z);
    leaves.push(g);
  }
  for (let i = 0; i < 7; i++)
    nuts.push(
      new T.SphereGeometry(0.15, 7, 5)
        .scale(1, 1.2, 1)
        .translate(
          c.x + 0.27 * Math.sin(i * 0.9),
          c.y - 0.2 - (i % 2) * 0.16,
          c.z + 0.27 * Math.cos(i * 0.9),
        ),
    );
  const leaf = crown(mergeGeometries(leaves), c.x, c.y, c.z);
  return {
    wood: mergeGeometries([wood, ...nuts]),
    leaf,
    size,
    tint: new T.Color(0.66, 0.82, 0.6),
    bark: new T.MeshStandardMaterial({
      map: paint(
        64,
        64,
        (g) => {
          g.fillStyle = "#93836c";
          g.fillRect(0, 0, 64, 64);
          for (let i = 0; i < 260; i++) {
            g.fillStyle =
              r() < 0.5 ? "rgba(50,38,26,.25)" : "rgba(214,198,170,.2)";
            g.fillRect(r() * 64, r() * 64, 2 + r() * 9, 1.5);
          }
          g.fillStyle = "rgba(40,30,20,.6)";
          g.fillRect(0, 0, 64, 6);
        },
        { repeat: true },
      ),
      roughness: 1,
    }),
    leaves: frondMap(),
    cut: 0.35,
  };
}

const sprig = (flower) =>
  paint(256, 256, (g, w) => {
    const r = random(flower ? 3 : 8);
    for (let i = 0; i < (flower ? 60 : 78); i++) {
      const a = r() * 7,
        d = Math.sqrt(r()) * w * 0.4,
        x = w / 2 + Math.cos(a) * d,
        y = w / 2 + Math.sin(a) * d,
        k = 0.62 + r() * 0.38,
        s = (flower ? 14 : 17) * (0.7 + r() * 0.6);
      g.save();
      g.translate(x, y);
      g.rotate(r() * 7);
      if (flower)
        // Three papery bracts around a speck of white.
        for (let j = 0; j < 3; j++) {
          g.rotate(2.094);
          g.fillStyle = `rgb(${255 * k},${255 * k},${255 * k})`;
          g.beginPath();
          g.ellipse(0, -s * 0.52, s * 0.42, s * 0.62, 0, 0, 7);
          g.fill();
        }
      else {
        g.fillStyle = `rgb(${112 * k},${146 * k},${58 * k})`;
        g.beginPath();
        g.moveTo(0, -s);
        g.quadraticCurveTo(s * 0.7, 0, 0, s);
        g.quadraticCurveTo(-s * 0.7, 0, 0, -s);
        g.fill();
      }
      g.restore();
    }
  });
// Canes thrown up from the root and falling outward, clothed in little cards.
function mound(seed, n, size, from) {
  const r = random(seed),
    out = [];
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283,
      t = from + (1 - from) * Math.sqrt(r()),
      wide = 1.15 * t * (0.75 + 0.35 * Math.sin(a * 3 + seed)),
      tall = 1.5 * Math.sin(Math.min(1, t * 1.02) * 2.35) * (0.7 + 0.4 * r());
    out.push(
      new T.PlaneGeometry(size, size)
        .rotateZ(r() * 6)
        .rotateX((r() - 0.5) * 2.2)
        .rotateY(r() * 6)
        .translate(
          Math.sin(a) * wide,
          Math.max(0.12, tall),
          Math.cos(a) * wide,
        ),
    );
  }
  return crown(mergeGeometries(out), 0, 0.3, 0, 0.5);
}
const banana = () => {
  const r = random(31),
    list = [];
  for (let s = 0; s < 3; s++) {
    const x = (s - 1) * 0.62 + r() * 0.2,
      z = (r() - 0.5) * 0.8,
      h = 1.15 + r() * 0.7;
    for (let i = 0; i < 8; i++) {
      const rise = 1.35 - (i / 7) * 1.0,
        long = 1.75 + r() * 0.45,
        g = blade(
          8,
          (u) => {
            const q = rise - u * 0.95 * (0.4 + i / 7);
            return [
              long * u * Math.cos((rise + q) / 2),
              long * u * Math.sin((rise + q) / 2),
            ];
          },
          (u) =>
            0.33 *
            Math.sin(PI * Math.min(1, 0.06 + u * 0.95)) ** 0.55 *
            (1 - 0.1 * ((Math.round(u * 8) + i) % 2)),
          () => 0.4,
        );
      list.push(g.rotateY(i * 2.4 + s).translate(x, h, z));
    }
  }
  return crown(mergeGeometries(list), 0, 1.4, 0);
};
const stems = () => {
  const r = random(31),
    list = [];
  for (let s = 0; s < 3; s++) {
    const x = (s - 1) * 0.62 + r() * 0.2,
      z = (r() - 0.5) * 0.8,
      h = 1.15 + r() * 0.7;
    for (let i = 0; i < 8; i++) r();
    list.push(
      new T.CylinderGeometry(0.075, 0.12, h + 0.2, 8).translate(x, h / 2, z),
    );
  }
  return mergeGeometries(list);
};
// Magenta most of all, then orange, and here and there white or red.
const bracts = [0xe0217a, 0xd81b86, 0xf0641e, 0xe8327c, 0xf5efe6, 0xd4262e];
// `shrubs` holds [kind, x, z, size, turn, color].
export function makeShrubs(scene, shrubs, height, leafy) {
  const at = new T.Matrix4(),
    tint = new T.Color(),
    set = (kind) => shrubs.filter((s) => s[0] === kind),
    plant = (list, geo, map, color, dye) => {
      const mat = leafy(
        new T.MeshStandardMaterial({
          map,
          alphaTest: map ? 0.4 : 0,
          side: T.DoubleSide,
          roughness: 0.95,
          color,
        }),
      );
      const mesh = new T.InstancedMesh(geo, mat, list.length);
      list.forEach(([, x, z, s, a, c], i) => {
        at.compose(
          new T.Vector3(x, height(x, z) - 0.06, z),
          new T.Quaternion().setFromAxisAngle(UP, a),
          new T.Vector3(s, s * (0.9 + (i % 5) * 0.05), s),
        );
        mesh.setMatrixAt(i, at);
        mesh.setColorAt(
          i,
          dye ? tint.set(bracts[c]) : tint.setScalar(0.85 + (i % 4) * 0.08),
        );
      });
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      scene.add(mesh);
    };
  const flowers = set("bougainvillea"),
    fruit = set("banana");
  plant(flowers, mound(4, 120, 0.62, 0.1), sprig(false), 0xc9d79a);
  plant(flowers, mound(9, 125, 0.5, 0.5), sprig(true), 0xffffff, true);
  plant(fruit, banana(), null, 0x5f8a30);
  plant(fruit, stems(), null, 0x8a9a52);
}
