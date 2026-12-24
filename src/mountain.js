// Everything built above the forest: the hut, the summit, signs and railings.
import * as T from "three";
import { Kit, prism } from "./kit.js";
import { roads, hut, hutTable, summitCross, stream, boards } from "./town.js";
import { height } from "./terrain.js";
import { spots } from "./map.js";
import { checkpoints, elevation } from "./hikes.js";
import { paint } from "./assets.js";
import { random } from "./nature.js";
const PI = Math.PI,
  wood = 0xa1886c,
  yellow = 0xf2b90f;

function lettering(scene, list) {
  // One texture holds every sign.
  const w = 512,
    h = 160,
    map = paint(w, h * list.length, (g) => {
      list.forEach(({ title, note }, i) => {
        g.fillStyle = "#ffc917";
        g.fillRect(0, i * h, w, h);
        g.fillStyle = "#1d2a30";
        g.textBaseline = "middle";
        g.font = '800 58px "Overpass Variable", sans-serif';
        g.fillText(title, 26, i * h + 62, w - 70);
        g.font = '600 36px "Overpass Variable", sans-serif';
        g.fillText(note, 26, i * h + 118, w - 70);
      });
    }),
    mat = new T.MeshStandardMaterial({
      map,
      roughness: 0.9,
      color: 0xb8b8b8,
      envMapIntensity: 0.5,
    });
  list.forEach(({ x, y, z, a, size = 1.25 }, i) => {
    for (const back of [0, PI]) {
      const g = new T.PlaneGeometry(size, (size * h) / w),
        uv = g.attributes.uv;
      for (let j = 0; j < 4; j++)
        uv.setY(j, 1 - (i + 1 - uv.getY(j)) / list.length);
      const m = new T.Mesh(g, mat);
      m.position.set(
        x + Math.sin(a + back) * 0.031,
        y,
        z + Math.cos(a + back) * 0.031,
      );
      m.rotation.y = a + back;
      m.receiveShadow = true;
      scene.add(m);
    }
  });
}
export function makeMountain(scene, materials) {
  const kit = new Kit(),
    rand = random(314),
    on = (x, z, a = 0, y = 0) => kit.place(x, height(x, z) + y, z, a);
  const signs = [];
  // A named sign at every checkpoint, set just off the path.
  const stand = {
    trailhead: [8.4, -61, 0.2],
    clearing: [-25.6, -101.6, 0.7],
    lookout: [-52.4, -150.6, 0.1],
    falls: [54.8, -219.2, -0.7],
    eagle: [-99.4, -283, 0.4],
    hut: [5.4, -334.2, 0.3],
    summit: [-55.2, -317.2, 0.5],
  };
  for (const k of checkpoints) {
    const [x, z, a] = stand[k];
    on(x, z, a);
    kit.pole("beam", 0.065, 2.4, 0, 1.0, -0.09, wood);
    kit.box("trim", 1.31, 0.47, 0.05, 0, 1.9, 0, yellow);
    // The box that holds the stamp and the visitors' book.
    kit.box("timber", 0.34, 0.26, 0.24, 0, 1.12, 0.06, 0xc59a6f);
    kit.box("metal", 0.4, 0.03, 0.3, 0, 1.27, 0.07, 0x3b4246, 0.12);
    signs.push({
      title: spots[k][2]
        .replace(/^the /, "")
        .replace(/^\w/, (c) => c.toUpperCase()),
      note: elevation(k) + " m above the lake",
      x,
      y: height(x, z) + 1.9,
      z,
      a,
    });
  }
  for (const [title, note, x, z, a] of boards) {
    on(x, z, a);
    kit.pole("beam", 0.065, 2.4, 0, 1.0, -0.09, wood);
    kit.box("trim", 1.31, 0.47, 0.05, 0, 1.9, 0, yellow);
    signs.push({ title, note, x, y: height(x, z) + 1.9, z, a });
  }
  lettering(scene, signs);
  // Painted stakes to follow in fog and snow.
  for (const [key, gap] of [
    ["trail", 46],
    ["falls", 44],
    ["link", 28],
    ["spring", 16],
  ]) {
    const { line, width } = roads[key];
    for (let i = 14; i < line.length - 8; i += gap) {
      const [p, q] = [line[i], line[i + 1]],
        l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1,
        side = 0.35 + width / 2;
      on(p[0] + ((q[1] - p[1]) / l) * side, p[1] - ((q[0] - p[0]) / l) * side);
      kit.pole("beam", 0.05, 1.5, 0, 0.55, 0, wood);
      kit.pole("trim", 0.054, 0.16, 0, 1.18, 0, yellow);
      kit.pole("trim", 0.054, 0.1, 0, 1.05, 0, 0xf3f3ee);
    }
  }
  // Flat stones for the steep finish.
  const top = roads.trail.line;
  for (let i = top.length - 62; i < top.length - 6; i++) {
    const [p, q] = [top[i], top[i + 1]];
    for (const t of [0, 0.5]) {
      const x = p[0] + (q[0] - p[0]) * t,
        z = p[1] + (q[1] - p[1]) * t;
      on(x, z, Math.atan2(q[0] - p[0], q[1] - p[1]), -0.03);
      kit.box(
        "stone",
        1.25 + rand() * 0.25,
        0.16,
        0.44,
        (rand() - 0.5) * 0.12,
        0,
        0,
        [0xc9ccd0, 0xb5babf, 0xd6d6d2][i % 3],
        0,
        (rand() - 0.5) * 0.12,
      );
    }
  }
  const rail = (points) => {
    for (let i = 0; i < points.length; i++) {
      const [x, z] = points[i],
        y = height(x, z);
      kit.place(x, y, z);
      kit.box("beam", 0.12, 1.4, 0.12, 0, 0.42, 0, wood);
      if (!points[i + 1]) continue;
      const [u, w] = points[i + 1],
        l = Math.hypot(u - x, w - z),
        d = height(u, w) - y;
      kit.place(x, y, z, Math.atan2(-(w - z), u - x));
      for (const h of [0.55, 1.03])
        kit.box(
          "beam",
          Math.hypot(l, d),
          0.09,
          0.06,
          l / 2,
          h + d / 2,
          0,
          wood,
          0,
          0,
          Math.atan2(d, l),
        );
    }
  };
  rail([
    [-104.3, -279.2],
    [-102.5, -278.9],
    [-100.6, -278.9],
    [-98.8, -279.1],
  ]);
  rail([
    [51, -218.7],
    [53, -218.6],
    [55, -218.8],
    [56, -220.4],
  ]);

  // Heron Hut.
  {
    const { x, z, w, d, a } = hut,
      y = height(x, z);
    kit.place(x, y, z, a);
    kit.box("stone", w + 0.1, 1.6, d + 0.1, 0, 0.35, 0, 0xd8d6cf);
    kit.box("timber", w, 1.75, d, 0, 1.95, 0, 0xb58457);
    const rise = 2.1,
      half = d / 2 + 0.75,
      run = Math.hypot(half, rise),
      tilt = Math.atan2(rise, half);
    for (const s of [-1, 1]) {
      kit.box(
        "shingle",
        w + 1.3,
        0.14,
        run,
        0,
        2.62 + rise / 2,
        (s * half) / 2,
        0x9aa0a4,
        s * tilt,
      );
      kit.add(
        "timber",
        prism(
          [
            [-d / 2, 0],
            [d / 2, 0],
            [0, (rise * d) / 2 / half],
          ],
          0.1,
        ),
        (s * w) / 2 - s * 0.05,
        2.8,
        0,
        0,
        PI / 2,
        0,
        0x9d7450,
      );
    }
    kit.box("stone", 0.7, 2, 0.7, -2, 4.3, -0.9, 0xb9b2a6);
    kit.box("trim", 1.05, 2, 0.08, 0.3, 1.2, d / 2 + 0.05, 0x7b3a31);
    kit.box("trim", 1.25, 0.12, 0.12, 0.3, 2.26, d / 2 + 0.06, 0xe8e2d4);
    for (const u of [-2.1, 2.5]) {
      kit.box("trim", 1.05, 1.05, 0.08, u, 1.95, d / 2 + 0.03, 0xe8e2d4);
      kit.box("glass", 0.86, 0.86, 0.1, u, 1.95, d / 2 + 0.04);
      kit.box("trim", 0.05, 0.86, 0.12, u, 1.95, d / 2 + 0.05, 0xe8e2d4);
      // The chevron shutters every mountain hut seems to have.
      for (const s of [-1, 1]) {
        kit.box(
          "trim",
          0.42,
          1.05,
          0.06,
          u + s * 0.76,
          1.95,
          d / 2 + 0.05,
          0x9c2f2a,
        );
        kit.box(
          "trim",
          0.42,
          0.2,
          0.065,
          u + s * 0.76,
          1.95,
          d / 2 + 0.055,
          0xf1ece0,
          0,
          0,
          s * 0.35,
        );
      }
    }
    kit.box("lamp", 0.16, 0.22, 0.16, 1.15, 2.3, d / 2 + 0.16, 0xfff0cf);
    // Firewood, and a long table in the sun.
    for (let i = 0; i < 26; i++)
      kit.pole(
        "beam",
        0.09,
        0.5,
        -w / 2 - 0.3,
        0.15 + Math.floor(i / 7) * 0.18,
        -1.2 + (i % 7) * 0.2,
        0xc9a27a,
        0,
        PI / 2,
      );
    on(...hutTable);
    kit.box("timber", 2.6, 0.07, 0.8, 0, 0.76, 0, 0xc59a6f);
    for (const s of [-1, 1]) {
      kit.box("timber", 2.6, 0.06, 0.32, 0, 0.44, s * 0.78, 0xc59a6f);
      kit.box("beam", 0.09, 0.76, 1.5, s * 1, 0.36, 0, wood);
    }
    on(x + 4.9, z + 3.4);
    kit.pole("trim", 0.05, 6, 0, 3, 0, 0xe6e6e0);
    kit.box("cloth", 1.3, 0.8, 0.02, 0.7, 5.4, 0, 0x1f6f86);
    kit.box("cloth", 1.3, 0.2, 0.025, 0.7, 5.4, 0, 0xf4f1e6);
  }
  // Summit cross, held in a pile of stones.
  {
    const [x, z] = summitCross;
    on(x, z, 0.12);
    kit.box("beam", 0.24, 4.4, 0.24, 0, 2.1, 0, 0xb99a78);
    kit.box("beam", 2.1, 0.2, 0.2, 0, 3.35, 0, 0xb99a78);
    for (const s of [-1, 1])
      kit.pole("metal", 0.012, 3.4, s * 0.85, 1.6, 0, 0x4a5054, 0, s * 0.5);
    for (let i = 0; i < 26; i++) {
      const t = rand() * 6.28,
        r = 0.2 + rand() * 0.55;
      kit.ball(
        "stone",
        0.16 + rand() * 0.14,
        Math.sin(t) * r,
        0.45 * (0.9 - r),
        Math.cos(t) * r,
        [0xb9bec3, 0xa8adb2, 0xcfd2d4][i % 3],
        1,
      );
    }
  }
  // Cairns beside the high trail.
  for (const i of [150, 330, 560, 760, 900]) {
    const p = top[Math.min(i, top.length - 9)],
      q = top[Math.min(i + 1, top.length - 8)],
      l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    on(p[0] - ((q[1] - p[1]) / l) * 1.5, p[1] + ((q[0] - p[0]) / l) * 1.5, i);
    for (let j = 0; j < 6; j++)
      kit.ball(
        "stone",
        0.3 - j * 0.04,
        (rand() - 0.5) * 0.08,
        0.1 + j * 0.23,
        (rand() - 0.5) * 0.08,
        [0xb9bec3, 0xa8adb2][j % 2],
        1,
      );
  }
  scene.add(kit.build(materials));
}
