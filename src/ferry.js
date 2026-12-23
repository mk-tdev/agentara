// The lake ferry as it is drawn. src/crossing.js says where it is.
import * as T from "three";
import { Kit, prism } from "./kit.js";
import { ferryAt, landing } from "./crossing.js";
import { paint } from "./assets.js";
const PI = Math.PI;
export function makeFerry(scene, materials) {
  const kit = new Kit();
  const plan = [
    [-1.9, -7],
    [1.9, -7],
    [2.1, 2],
    [1.5, 5.2],
    [0, 7.4],
    [-1.5, 5.2],
    [-2.1, 2],
  ];
  const flat = (pts, h, y, m, c, k = 1) =>
    kit.add(
      m,
      prism(
        pts.map(([a, b]) => [a * k, -b * k]),
        h,
      ).rotateX(-PI / 2),
      0,
      y,
      0,
      0,
      0,
      0,
      c,
    );
  flat(plan, 1.3, 0.35, "trim", 0xf0ebdf);
  flat(plan, 0.25, 0.12, "trim", 0x7c2f2a, 1.005);
  flat(plan, 0.12, 1.05, "timber", 0xc7a27a, 0.96);
  kit.box("trim", 2.9, 2, 6.4, 0, 2.1, -1.8, 0xf4efe4);
  for (const s of [-1, 1])
    for (let i = 0; i < 5; i++)
      kit.box(
        "glass",
        0.04,
        0.8,
        0.95,
        s * 1.46,
        2.4,
        -4.3 + i * 1.22,
        0xffffff,
      );
  kit.box("timber", 3.3, 0.1, 6.9, 0, 3.15, -1.8, 0xb98e63);
  kit.box("trim", 2, 1.5, 1.8, 0, 3.95, 0.4, 0xf4efe4);
  kit.box("glass", 1.7, 0.7, 0.05, 0, 4.15, 1.32, 0xffffff);
  kit.box("trim", 2.4, 0.1, 2.3, 0, 4.75, 0.4, 0x7c2f2a);
  kit.pole("trim", 0.42, 1.7, 0, 3.95, -2.6, 0x7c2f2a, 0, 0, 0.36, 16);
  for (const s of [-1, 1])
    for (let i = 0; i < 9; i++)
      kit.pole(
        "metal",
        0.02,
        0.8,
        s * 1.86,
        1.5,
        -6.6 + i * 1.25,
        0xdddddd,
        0,
        0,
        0.02,
        5,
      );
  for (const s of [-1, 1])
    kit.pole(
      "metal",
      0.025,
      10,
      s * 1.86,
      1.9,
      -1.6,
      0xdddddd,
      PI / 2,
      0,
      0.025,
      6,
    );
  // A lifebelt on each side, a mast with a flag, and benches for the view.
  for (const s of [-1, 1])
    kit.add(
      "trim",
      new T.TorusGeometry(0.26, 0.07, 8, 20),
      s * 1.48,
      2.3,
      0.9,
      0,
      PI / 2,
      0,
      0xd2542c,
    );
  kit.pole("beam", 0.04, 2.4, 0, 5.9, 0.2, 0xc59a6f);
  kit.box("cloth", 0.03, 0.42, 0.7, 0, 6.8, -0.18, 0x1f6f86);
  kit.box("cloth", 0.035, 0.11, 0.7, 0, 6.8, -0.18, 0xf4f1e6);
  kit.box("timber", 2.2, 0.07, 0.4, 0, 1.52, -6, 0xc59a6f);
  for (const s of [-1, 1])
    kit.box("timber", 0.08, 0.4, 0.36, s * 0.9, 1.31, -6, 0xb98e63);
  const hull = kit.build(materials);
  hull.scale.setScalar(1.25);
  const root = new T.Group();
  root.add(hull);
  const lettering = paint(512, 96, (g) => {
    g.fillStyle = "#7c2f2a";
    g.font = '800 70px "Overpass Variable", sans-serif';
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("H E R O N", 256, 52);
  });
  const name = new T.MeshStandardMaterial({
    map: lettering,
    transparent: true,
    roughness: 0.6,
  });
  for (const s of [-1, 1]) {
    const m = new T.Mesh(new T.PlaneGeometry(2.6, 0.49), name);
    // The hull widens a little from the stern, so the letters follow it.
    m.position.set(s * 2.53, 0.83, -2.6);
    m.rotation.y = s * (PI / 2 + 0.022);
    root.add(m);
  }
  const gangway = new Kit();
  gangway.box("timber", 2.0, 0.06, 1, 2.95, 1.24, 5, 0xc59a6f, 0, 0, -0.17);
  for (let i = 0; i < 5; i++)
    gangway.box(
      "beam",
      0.05,
      0.04,
      0.96,
      2.2 + i * 0.38,
      1.4 - i * 0.065,
      5,
      0x8f6a4a,
      0,
      0,
      -0.17,
    );
  for (const z of [4.48, 5.52]) {
    for (const x of [2.15, 3.75])
      gangway.pole(
        "metal",
        0.02,
        0.95,
        x,
        1.75 - (x - 2.15) * 0.17,
        z,
        0xdddddd,
      );
    gangway.pole(
      "cloth",
      0.018,
      1.63,
      2.95,
      2.08,
      z,
      0xf0ebdf,
      0,
      PI / 2 - 0.17,
    );
  }
  const plank = gangway.build(materials);
  root.add(plank);
  // The far shore, where it spends the night.
  const pier = new Kit();
  pier.place(landing[0] - 5.6, 0, landing[1] + 6, 0);
  pier.box("timber", 4, 0.2, 36, 0, 1, 3, 0xb9a48a);
  for (let i = 0; i < 8; i++)
    for (const s of [-1, 1])
      pier.pole("beam", 0.16, 4, s * 1.8, -0.7, -13 + i * 4.4, 0x8f7a5e);
  scene.add(pier.build(materials));
  // Foam: a spreading wake, brightest at the stern.
  const foam = paint(128, 512, (g) => {
    for (let i = 0; i < 520; i++) {
      const y = Math.random() * 512,
        k = y / 512,
        side = Math.random() < 0.5 ? -1 : 1,
        edge = 0.18 + k * 0.74,
        x =
          64 + side * 60 * (Math.random() < 0.65 ? edge : Math.random() * edge),
        r = 1 + Math.random() * 4;
      g.fillStyle = `rgba(255,255,255,${(1 - k) ** 1.6 * 0.42})`;
      g.beginPath();
      g.ellipse(x, y, r, r * 2.4, 0, 0, 7);
      g.fill();
    }
  });
  const wake = new T.Mesh(
    new T.PlaneGeometry(13, 46).rotateX(-PI / 2),
    new T.MeshStandardMaterial({
      map: foam,
      transparent: true,
      depthWrite: false,
      roughness: 1,
    }),
  );
  wake.rotation.y = PI;
  wake.position.set(0, 0.09, -27);
  wake.renderOrder = 1;
  const trail = new T.Group();
  trail.add(wake);
  scene.add(root, trail);
  let shown = null,
    way = 0;
  const now = { x: 0, z: 0, a: 0 };
  return {
    now,
    root,
    // `minutes` arrives in small jumps, so ease toward it.
    update(minutes, dt, t) {
      if (shown == null || Math.abs(minutes - shown) > 6) shown = minutes;
      shown += (minutes - shown) * (1 - Math.exp(-dt * 7));
      const f = ferryAt(shown),
        before = ferryAt(shown - 0.05),
        v = Math.hypot(f.x - before.x, f.z - before.z) / 0.05;
      Object.assign(now, f);
      way += (Math.min(1, v / 12) - way) * (1 - Math.exp(-dt * 2));
      now.way = way;
      now.y = Math.sin(t * 0.9) * 0.035;
      root.position.set(f.x, now.y, f.z);
      root.rotation.set(
        Math.sin(t * 0.7) * 0.004,
        f.a,
        Math.sin(t * 0.8) * 0.008,
        "YXZ",
      );
      plank.visible = f.leg === "here";
      trail.position.set(f.x, 0, f.z);
      trail.rotation.y = f.a;
      wake.material.opacity = way;
      wake.visible = way > 0.02;
    },
  };
}
