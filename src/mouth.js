// The ways into the cave: a mouth in the cliff behind the plunge pool, and a
// hole on the ledge high above it where the shaft comes out. The terrain is cut
// away over both, and real passages go in behind the cuts.
import * as T from "three";
import { color } from "./assets.js";
import { Kit } from "./kit.js";
import { makeBoulders } from "./landscape.js";
import { random } from "./nature.js";
import { height, drawnAt, noise } from "./terrain.js";
import { den, well } from "./caverns.js";
const PI = Math.PI;
function lining(rings, across) {
  // `rings(k, a)` gives a point of the wall, and how light and warm it is there.
  const pos = [],
    uv = [],
    shade = [],
    warm = [],
    index = [],
    rows = 22;
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= across; i++) {
      const p = rings(j / rows, i / across);
      pos.push(p[0], p[1], p[2]);
      uv.push((i / across) * 2.6, p[5]);
      shade.push(p[3], p[3], p[3]);
      warm.push(p[4]);
      if (i && j) {
        const m = j * (across + 1) + i;
        index.push(m - across - 2, m - 1, m - across - 1);
        index.push(m - across - 1, m - 1, m);
      }
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new T.Float32BufferAttribute(shade, 3));
  g.setAttribute("warm", new T.Float32BufferAttribute(warm, 1));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
export function makeMouth(scene, materials) {
  const rand = random(91),
    stone = new T.MeshStandardMaterial({
      map: color("rock_face_03"),
      vertexColors: true,
      roughness: 0.8,
      side: T.DoubleSide,
    }),
    lantern = { x: den.x + 0.98, y: den.y + 1.55, z: den.z - 2.7 };
  stone.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute float warm;varying float vWarm;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvWarm=warm;",
      );
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vWarm;")
      .replace(
        "#include <emissivemap_fragment>",
        "totalEmissiveRadiance+=texture2D(map,vMapUv).rgb*vec3(1.,.5,.18)*vWarm;",
      );
  };
  // In through the arch, turning a little so that you cannot see the end.
  const throat = lining((k, i) => {
    const deep = k * 8,
      // Once around: up one wall, over the roof, down the other, back under.
      a = i * 2 * PI - PI / 2,
      c = Math.cos(a),
      s = Math.sin(a),
      q = (Math.abs(c) ** 2.6 + Math.max(0, s) ** 2.6) ** (-1 / 2.6),
      rough = (noise(i * 9 + 3, deep * 1.1) - 0.5) * 0.34 * Math.min(1, deep),
      wide = den.w + 0.16 + rough + deep * 0.03,
      x = den.x + (s < 0 ? c * wide : c * q * wide) - 0.045 * deep * deep,
      y = s < 0 ? den.y + 0.03 : den.y + s * q * (den.h + 0.2 + rough),
      // Its rim leans back with the cliff.
      high = Math.max(0, y - den.y),
      z = den.z - 0.1 - (0.3 * Math.min(1, high) + high * 0.5) * (1 - k) - deep,
      d = Math.hypot(x - lantern.x, y - lantern.y, z - lantern.z);
    return [
      x,
      y,
      z,
      0.9 * Math.exp(-deep * 0.42),
      0.85 / (0.35 + d * d) - 0.02,
      deep * 0.4,
    ];
  }, 40);
  const top = drawnAt(well.x, well.z);
  const pit = lining((k, i) => {
    const a = i * 2 * PI,
      deep = k * 7,
      r =
        well.r +
        0.1 +
        (noise(Math.cos(a) * 2 + 9, Math.sin(a) * 2 + deep) - 0.5) * 0.24,
      x = well.x + Math.cos(a) * r,
      z = well.z + Math.sin(a) * r;
    // The rim follows the slope it is cut into.
    return [
      x,
      (drawnAt(x, z) + 0.06) * (1 - k) + (top - 7) * k,
      z,
      0.9 * Math.exp(-deep * 0.6),
      0,
      deep * 0.4,
    ];
  }, 30);
  for (const g of [throat, pit]) {
    const m = new T.Mesh(g, stone);
    m.receiveShadow = true;
    scene.add(m);
  }
  const dark = new T.MeshBasicMaterial({ color: 0x010203, side: T.DoubleSide }),
    back = new T.Mesh(new T.CircleGeometry(2.6, 20), dark),
    bottom = new T.Mesh(new T.CircleGeometry(1.4, 20).rotateX(-PI / 2), dark);
  back.position.set(den.x - 2.6, den.y + 1.2, den.z - 7.4);
  bottom.position.set(well.x, top - 6.9, well.z);
  scene.add(back, bottom);
  // Broken blocks framing both, sunk into the cliff.
  const blocks = [];
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * PI + (rand() - 0.5) * 0.1,
      s = 0.5 + rand() ** 1.6 * 0.7,
      up = Math.sin(a) * (den.h + 0.15 + s * 0.42),
      z = den.z - 0.5 - s * 0.25 - up * 0.42;
    blocks.push([
      den.x + Math.cos(a) * (den.w + 0.2 + s * 0.42),
      den.y + up,
      z,
      s,
      rand() * 6,
    ]);
  }
  for (const [dx, dz, s] of [
    [-2.7, 0.5, 1],
    [-3.7, 0.2, 0.8],
    [2.5, 0.5, 0.75],
    [3.3, 0.1, 0.9],
    [-1.95, 1.25, 0.32],
    [1.95, 1.1, 0.36],
  ])
    blocks.push([
      den.x + dx,
      height(den.x + dx, den.z + dz) + s * 0.1,
      den.z + dz,
      s,
      rand() * 6,
    ]);
  for (let i = 0; i < 9; i++) {
    const a = 1.05 + (i / 8) * 4.2 + PI / 2 - 0.55,
      s = 0.26 + rand() * 0.24,
      x = well.x + Math.cos(a) * (well.r + s * 0.5),
      z = well.z + Math.sin(a) * (well.r + s * 0.5);
    blocks.push([x, drawnAt(x, z) + s * 0.25, z, s, rand() * 6]);
  }
  const rocks = makeBoulders(blocks);
  rocks.material.color.set(0x9fb1c4);
  scene.add(rocks);
  // A miner's lantern on a hook inside, and the top of the ladder.
  const kit = new Kit();
  kit.place(lantern.x, lantern.y, lantern.z);
  kit.pole("metal", 0.012, 0.5, 0.2, 0.26, 0, 0x3a3128, 0, PI / 2);
  kit.pole("metal", 0.07, 0.03, 0, 0.13, 0, 0x4b3b26, 0, 0, 0.03, 12);
  kit.pole("metal", 0.075, 0.04, 0, -0.13, 0, 0x4b3b26, 0, 0, 0.075, 12);
  for (let i = 0; i < 4; i++)
    kit.pole(
      "metal",
      0.005,
      0.25,
      Math.cos(i * 1.57) * 0.065,
      0,
      Math.sin(i * 1.57) * 0.065,
      0x4b3b26,
    );
  kit.place(well.x, top - 3, well.z - 0.62);
  for (const s of [-0.24, 0.24])
    kit.pole("metal", 0.028, 9.4, s, 0, 0, 0x8b9392);
  for (let i = 0; i < 30; i++)
    kit.pole("metal", 0.017, 0.48, 0, -4.5 + i * 0.3, 0, 0x9aa3a0, 0, PI / 2);
  scene.add(kit.build(materials));
  const flame = new T.Mesh(
    new T.SphereGeometry(0.035, 12, 10).scale(1, 1.7, 1),
    new T.MeshBasicMaterial({ color: 0xffb35a }),
  );
  flame.position.set(lantern.x, lantern.y - 0.03, lantern.z);
  scene.add(flame);
}
