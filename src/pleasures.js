// Things people set out, light, build and share through the year: tea on the
// porch, the long table, Friday's chairs, midsummer, the ice and the snow.
import * as T from "three";
import { Kit } from "./kit.js";
import { makeFire } from "./campfire.js";
import { grow } from "./plants.js";
import { paint } from "./assets.js";
import { air } from "./weather.js";
import {
  rink,
  porch,
  rail,
  sledRun,
  bonfire,
  longTable,
  bandstand,
  linden,
  shore,
} from "./town.js";
import { chairSpots } from "./gatherings.js";
import { height } from "./terrain.js";
import { makeBoulders } from "./landscape.js";
import { footing } from "./map.js";
import { random } from "./nature.js";
import { patches, inSeason, ripe, kettle, sledAngle } from "./delights.js";
import { eventAt, dateOf, birthdays } from "./almanac.js";
import { cue } from "./sound.js";
const PI = Math.PI,
  puffs = 64;
const puff = () =>
  paint(puffs, puffs, (g) => {
    const q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    q.addColorStop(0, "rgba(255,255,255,.6)");
    q.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = q;
    g.fillRect(0, 0, 64, 64);
  });
export function makePleasures(scene, materials) {
  const kit = new Kit(),
    rand = random(505),
    soft = puff();
  const steamy = (n) =>
    Array.from({ length: n }, (_, i) => {
      const s = new T.Sprite(
        new T.SpriteMaterial({
          map: soft,
          transparent: true,
          depthWrite: false,
        }),
      );
      s.userData.k = i / n;
      s.visible = false;
      scene.add(s);
      return s;
    });
  const bench = (x, z, w, a = 0) => {
    kit.place(x, height(x, z), z, a);
    kit.box("timber", w, 0.05, 0.36, 0, 0.45, 0, 0xc59a6f);
    for (const s of [-w / 2 + 0.25, w / 2 - 0.25])
      kit.box("beam", 0.07, 0.45, 0.32, s, 0.22, 0, 0x8f7050);
  };
  // ------------------------------------------------------------ the porch
  const [bx, bz] = porch.bench,
    [ox, oz] = porch.stove,
    py = height(bx, bz);
  kit.place(bx, py, bz);
  kit.box("timber", 1.7, 0.06, 0.44, 0, 0.44, 0, 0xc59a6f);
  kit.box("timber", 1.7, 0.42, 0.05, 0, 0.74, -0.23, 0xc59a6f, -0.12);
  for (const s of [-0.72, 0.72])
    kit.box("beam", 0.08, 0.44, 0.4, s, 0.22, 0, 0x8f7050);
  // A roof over it, deep enough to stay dry under.
  for (const s of [-1.35, 2.35]) {
    kit.pole("beam", 0.06, 2.35, s, 1.17, 0.95, 0xa98660);
    kit.pole("beam", 0.05, 1.1, s, 2.3, 0.35, 0xa98660, 1.3, 0);
  }
  kit.box("beam", 4, 0.1, 0.1, 0.5, 2.36, 0.95, 0xa98660);
  kit.box("shingle", 4.2, 0.07, 2.1, 0.5, 2.62, 0.14, 0x9a9f9f, 0.24);
  kit.place(ox, height(ox, oz), oz);
  kit.pole("metal", 0.2, 0.5, 0, 0.32, 0, 0x35393b, 0, 0, 0.19, 20);
  for (let i = 0; i < 3; i++)
    kit.pole(
      "metal",
      0.018,
      0.14,
      Math.sin(i * 2.1) * 0.15,
      0.06,
      Math.cos(i * 2.1) * 0.15,
      0x35393b,
    );
  kit.pole("metal", 0.225, 0.03, 0, 0.58, 0, 0x2a2d2f, 0, 0, 0.225, 20);
  // An old enamel kettle.
  const pot = new Kit();
  pot.place(0, 0, 0);
  pot.add(
    "trim",
    new T.SphereGeometry(0.12, 22, 14).scale(1, 0.82, 1),
    0,
    0.09,
    0,
    0,
    0,
    0,
    0x2f6470,
  );
  pot.pole("trim", 0.06, 0.02, 0, 0.19, 0, 0x2f6470, 0, 0, 0.055, 18);
  pot.ball("trim", 0.016, 0, 0.212, 0, 0x1d1d1d, 1);
  pot.pole("trim", 0.026, 0.15, 0.135, 0.12, 0, 0x2f6470, 0, -0.85, 0.014, 10);
  pot.add(
    "metal",
    new T.TorusGeometry(0.105, 0.008, 6, 20, PI),
    0,
    0.15,
    0,
    0,
    0,
    0,
    0x8c8c8c,
  );
  const jug = pot.build(materials),
    jugAt = new T.Vector3(ox, height(ox, oz) + 0.6, oz);
  jug.position.copy(jugAt);
  for (const m of jug.children) m.matrixAutoUpdate = true;
  scene.add(jug);
  const mug = new T.Mesh(
    new T.LatheGeometry(
      [
        [0, 0.002],
        [0.034, 0.002],
        [0.038, 0.01],
        [0.039, 0.085],
        [0.034, 0.085],
        [0.033, 0.066],
        [0, 0.066],
      ].map((p) => new T.Vector2(...p)),
      20,
    ),
    new T.MeshStandardMaterial({
      color: 0xe8e0d0,
      roughness: 0.4,
      side: T.DoubleSide,
    }),
  );
  mug.visible = false;
  scene.add(mug);
  const steam = steamy(7),
    drips = Array.from({ length: 16 }, (_, i) => {
      const m = new T.Mesh(
        new T.SphereGeometry(0.011, 6, 5).scale(1, 2.4, 1),
        new T.MeshStandardMaterial({
          color: 0xcfe0ea,
          roughness: 0.05,
          transparent: true,
          opacity: 0.75,
        }),
      );
      m.userData = { x: bx - 1.5 + i * 0.262, k: rand() };
      m.visible = false;
      scene.add(m);
      return m;
    });
  // ------------------------------------------------------------ the rail
  kit.place(rail[0], height(...rail), rail[1]);
  for (const s of [-1.5, 0, 1.5])
    kit.pole("beam", 0.06, 1.25, s, 0.55, 0, 0xa98660);
  kit.pole("beam", 0.045, 3.3, 0, 1.1, 0, 0xb8936a, 0, PI / 2);
  kit.box("timber", 1.2, 0.36, 0.42, 0.75, 0.2, 0.4, 0xa98660);
  kit.box("trim", 1.08, 0.02, 0.3, 0.75, 0.34, 0.4, 0x3d5e66);
  // ------------------------------------------------------------ long table
  const { x: lx, z: lz, w: lw } = longTable,
    ly = height(lx, lz);
  kit.place(lx, ly, lz);
  kit.box("timber", lw, 0.06, 0.95, 0, 0.76, 0, 0xcda077);
  for (const s of [-lw / 2 + 0.5, 0, lw / 2 - 0.5]) {
    kit.box("beam", 0.09, 0.76, 0.7, s, 0.38, 0, 0x8f7050);
    kit.box("beam", 0.3, 0.05, 0.8, s, 0.06, 0, 0x8f7050);
  }
  for (const s of [-1, 1]) bench(lx, lz + s * 0.78, lw);
  // ------------------------------------------------------------ midsummer
  const fy = height(bonfire.x, bonfire.z);
  kit.place(bonfire.x, fy, bonfire.z);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * 2 * PI;
    kit.add(
      "stone",
      new T.IcosahedronGeometry(0.17 + rand() * 0.06, 1).scale(1.15, 0.8, 1),
      Math.sin(a) * 1.12,
      0.06,
      Math.cos(a) * 1.12,
      0,
      a + rand(),
      0,
      [0xa9a39a, 0x8d8880, 0xbdb6aa][i % 3],
    );
  }
  // Skates on pegs by the cove, for whoever comes.
  const rx = rink.x - 9,
    rz = shore(rx) - 2.2;
  kit.place(rx, height(rx, rz), rz);
  for (const s of [-0.8, 0.8]) kit.pole("beam", 0.05, 1.5, s, 0.7, 0, 0xa98660);
  kit.box("timber", 1.9, 0.5, 0.05, 0, 1.15, 0, 0xc59a6f);
  for (let i = 0; i < 5; i++) {
    kit.box(
      "trim",
      0.09,
      0.15,
      0.2,
      -0.66 + i * 0.33,
      1.05,
      0.13,
      [0xe8e2d4, 0x3b2a20, 0x8c3a30][i % 3],
    );
    kit.box(
      "metal",
      0.012,
      0.035,
      0.27,
      -0.66 + i * 0.33,
      0.95,
      0.14,
      0xd4d8da,
    );
  }
  // The way in behind the falls: a dark mouth under a brow of rock.
  {
    const x = 50,
      z = -226.1,
      y = height(50, -225);
    const mouth = new T.Mesh(
      new T.SphereGeometry(1, 28, 18, 0, 2 * PI, 0, PI / 2).scale(
        1.05,
        2.25,
        0.9,
      ),
      new T.MeshBasicMaterial({ color: 0x05090b }),
    );
    mouth.position.set(x, y - 0.1, z);
    scene.add(mouth);
    // Broken blocks of the cliff itself, half sunk into it.
    const blocks = [];
    for (let i = 0; i < 11; i++) {
      const a = (i / 10) * PI,
        s = 0.95 + rand() * 0.5;
      blocks.push([
        x + Math.cos(a) * (1.5 + s * 0.35),
        y + Math.sin(a) * (2.25 + s * 0.35),
        z - 0.25 + (rand() - 0.5) * 0.3,
        s,
        rand() * 6,
      ]);
    }
    for (const [dx, dz, s] of [
      [-2.9, 0.3, 1.1],

      [-3.8, 0.1, 0.8],

      [2, 1.2, 0.45],
      [-2, 1.3, 0.4],
      [2.7, 0.7, 0.85],
    ])
      blocks.push([
        x + dx,
        height(x + dx, z + dz) + s * 0.1,
        z + dz,
        s,
        rand() * 6,
      ]);
    scene.add(makeBoulders(blocks));
  }
  scene.add(kit.build(materials));
  const pyre = new Kit();
  pyre.place(bonfire.x, fy, bonfire.z);
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4,
      r = 0.32 + (i % 3) * 0.12;
    pyre.add(
      "beam",
      new T.CylinderGeometry(0.045, 0.07, 2.1 - (i % 4) * 0.2, 7),
      Math.sin(a) * r,
      0.92,
      Math.cos(a) * r,
      -0.34,
      a,
      0,
      [0xa98660, 0x8f7050, 0x7d6349][i % 3],
    );
  }
  const wood = pyre.build(materials);
  scene.add(wood);
  const fire = makeFire(scene, bonfire.x, fy + 0.15, bonfire.z, 2.3);

  // ------------------------------------------------------------ Friday
  const show = new Kit();
  for (const { at, angle } of chairSpots) {
    show.place(at[0], height(...at), at[1], angle);
    show.box("timber", 0.42, 0.035, 0.4, 0, 0.45, 0, 0xb98a5c);
    show.box("timber", 0.42, 0.2, 0.03, 0, 0.8, -0.2, 0xb98a5c, -0.12);
    for (const s of [-0.19, 0.19]) {
      show.box("beam", 0.03, 0.95, 0.03, s, 0.46, -0.16, 0x8f6a4a, -0.12);
      show.box("beam", 0.03, 0.47, 0.03, s, 0.22, 0.17, 0x8f6a4a, 0.1);
    }
  }
  const sy = height(bandstand.x, bandstand.z) + 0.45;
  // Samuel's double bass stands on its own spike.
  show.place(bandstand.x + 0.35, sy, bandstand.z + 1.62, -0.25);
  for (const [r, y, w] of [
    [0.27, 0.42, 1],
    [0.21, 0.8, 1],
  ])
    show.add(
      "timber",
      new T.CylinderGeometry(r, r, 0.2, 24).rotateX(PI / 2).scale(w, 1.05, 1),
      0,
      y,
      0,
      0,
      0,
      0,
      0xa85f2d,
    );
  show.box("timber", 0.06, 0.95, 0.05, 0, 1.4, 0.06, 0x2d1a10);
  show.box("timber", 0.08, 0.16, 0.09, 0, 1.92, 0.03, 0xa85f2d);
  for (let i = 0; i < 4; i++)
    show.box(
      "metal",
      0.003,
      1.4,
      0.003,
      -0.02 + i * 0.013,
      1.12,
      0.13,
      0xdddddd,
    );
  const concert = show.build(materials);
  scene.add(concert);
  // Bulbs under the bandstand roof, for the evening.
  const row = new T.InstancedMesh(
    new T.SphereGeometry(0.045, 10, 8),
    new T.MeshBasicMaterial({
      color: new T.Color(0xffd08a).multiplyScalar(1.7),
    }),
    16,
  );
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * 2 * PI;
    row.setMatrixAt(
      i,
      new T.Matrix4().makeTranslation(
        bandstand.x + Math.sin(a) * 2.25,
        sy + 2.3 - (i % 2) * 0.09,
        bandstand.z + Math.cos(a) * 2.25,
      ),
    );
  }
  scene.add(row);
  const squeeze = new T.Group(),
    folds = [];
  {
    const cap = new T.MeshStandardMaterial({ color: 0x7c1f22, roughness: 0.3 }),
      cloth = new T.MeshStandardMaterial({ color: 0x1d1a1c, roughness: 0.8 });
    for (const s of [-1, 1]) {
      const m = new T.Mesh(new T.BoxGeometry(0.09, 0.3, 0.17), cap);
      m.userData.s = s;
      m.castShadow = true;
      squeeze.add(m);
      folds.push(m);
    }
    for (let i = 0; i < 9; i++) {
      const m = new T.Mesh(
        new T.BoxGeometry(0.02, i % 2 ? 0.25 : 0.28, i % 2 ? 0.13 : 0.155),
        cloth,
      );
      m.userData.u = (i - 4) / 4.6;
      squeeze.add(m);
      folds.push(m);
    }
    scene.add(squeeze);
  }
  // ------------------------------------------------------------ food
  const feast = new Kit(),
    cakes = new Kit();
  feast.place(lx, ly + 0.79, lz);
  feast.box("cloth", lw - 0.2, 0.006, 0.5, 0, 0, 0, 0xefe6d2);
  for (let i = 0; i < 14; i++) {
    const x = -3.06 + (i % 7) * 1.02,
      z = i < 7 ? -0.32 : 0.32;
    feast.pole("trim", 0.1, 0.012, x, 0.012, z, 0xf1ece0, 0, 0, 0.12, 20);
    feast.pole(
      "trim",
      0.028,
      0.1,
      x + 0.2,
      0.05,
      z * 0.75,
      [0x9a5a2a, 0xd9b45a][i % 2],
      0,
      0,
      0.032,
      12,
    );
  }
  for (let i = 0; i < 9; i++) {
    const x = -3.2 + i * 0.8;
    if (i % 3 === 0) {
      // Pumpkins and apples down the middle.
      for (let j = 0; j < 8; j++)
        feast.add(
          "leaf",
          new T.SphereGeometry(0.09, 9, 8).scale(0.55, 0.8, 1),
          x + Math.sin(j * 0.785) * 0.05,
          0.075,
          Math.cos(j * 0.785) * 0.05,
          0,
          j * 0.785,
          0,
          0xd4751f,
        );
      feast.pole("beam", 0.014, 0.06, x, 0.16, 0, 0x5f6b32);
    } else if (i % 3 === 1)
      feast.add(
        "leaf",
        new T.SphereGeometry(0.12, 14, 9).scale(1.5, 0.62, 0.85),
        x,
        0.07,
        0,
        0,
        rand(),
        0,
        0xb9793d,
      );
    else
      for (let j = 0; j < 9; j++)
        feast.ball(
          "leaf",
          0.042,
          x + (rand() - 0.5) * 0.2,
          0.05 + (j > 5 ? 0.06 : 0),
          (rand() - 0.5) * 0.18,
          [0xb5342a, 0x86a141, 0xd99a2b][j % 3],
          1,
        );
  }
  cakes.place(lx, ly + 0.79, lz);
  cakes.pole("trim", 0.2, 0.015, 0, 0.01, 0, 0xf1ece0, 0, 0, 0.23, 28);
  cakes.pole("leaf", 0.17, 0.1, 0, 0.07, 0, 0xf4ead8, 0, 0, 0.17, 30);
  cakes.pole("leaf", 0.115, 0.08, 0, 0.16, 0, 0xf4ead8, 0, 0, 0.115, 26);
  for (let i = 0; i < 18; i++)
    cakes.ball(
      "trim",
      0.013,
      Math.sin(i * 0.349) * 0.155,
      0.128,
      Math.cos(i * 0.349) * 0.155,
      i % 2 ? 0xb5342a : 0x33406b,
      1,
    );
  const candles = Array.from({ length: 7 }, (_, i) => [
    lx + Math.sin(i * 0.9) * 0.08,
    ly + 0.99 + 0.075,
    lz + Math.cos(i * 0.9) * 0.08,
  ]);
  for (const [x, , z] of candles)
    cakes.pole(
      "trim",
      0.005,
      0.07,
      x - lx,
      0.235,
      z - lz,
      0xe5b35c,
      0,
      0,
      0.005,
      6,
    );
  for (let i = 0; i < 10; i++)
    cakes.pole(
      "trim",
      0.09,
      0.01,
      -2.9 + i * 0.64 + (i > 4 ? 0.1 : 0),
      0.01,
      i % 2 ? 0.3 : -0.3,
      0xf1ece0,
      0,
      0,
      0.1,
      18,
    );
  const supper = feast.build(materials),
    cake = cakes.build(materials),
    flames = new T.InstancedMesh(
      new T.SphereGeometry(0.008, 6, 6).scale(1, 2, 1),
      new T.MeshBasicMaterial({ color: 0xffc860 }),
      candles.length,
    );
  candles.forEach((c, i) =>
    flames.setMatrixAt(i, new T.Matrix4().makeTranslation(...c)),
  );
  scene.add(supper, cake, flames);

  // ------------------------------------------------------------ winter lights
  const bulbs = [];
  {
    const [x, z] = linden,
      y = height(x, z);
    for (let i = 0; i < 520; i++) {
      const u = i / 520,
        a = i * 0.37;
      // Up the trunk, then out over the crown.
      const r =
        u < 0.14
          ? 0.5
          : 4.6 *
            Math.sin(PI * (0.12 + 0.86 * ((u - 0.14) / 0.86))) *
            (0.8 + 0.25 * rand());
      bulbs.push([
        x + Math.sin(a) * r,
        y + 0.6 + (u < 0.14 ? u * 16 : 2.4 + (u - 0.14) * 7.6),
        z + Math.cos(a) * r,
      ]);
    }
    const hang = (a, b, drop) => {
      const n = Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.5);
      for (let i = 0; i <= n; i++) {
        const k = i / n;
        bulbs.push([
          a[0] + (b[0] - a[0]) * k,
          a[1] + (b[1] - a[1]) * k - drop * 4 * k * (1 - k),
          a[2] + (b[2] - a[2]) * k,
        ]);
      }
    };
    const crown = [x, y + 7.6, z];
    for (const [u, w] of [
      [6.6, -5.5],
      [15, -4],
      [14.5, 15.5],
      [2, 21],
      [-15.5, 13.5],
    ])
      hang(crown, [u, height(u, w) + 5.4, w], 0.9);
  }
  const glow = new T.MeshBasicMaterial({ color: 0xffd08a }),
    lights = new T.InstancedMesh(
      new T.IcosahedronGeometry(0.045, 0),
      glow,
      bulbs.length,
    ),
    halo = new T.Points(
      new T.BufferGeometry().setAttribute(
        "position",
        new T.Float32BufferAttribute(bulbs.flat(), 3),
      ),
      new T.PointsMaterial({
        map: soft,
        color: 0xffa648,
        size: 0.5,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
  bulbs.forEach((b, i) =>
    lights.setMatrixAt(i, new T.Matrix4().makeTranslation(...b)),
  );
  scene.add(lights, halo);

  // ------------------------------------------------------------ the ice
  const W = 1024,
    H = 520,
    sheet = document.createElement("canvas"),
    pen = sheet.getContext("2d");
  sheet.width = W;
  sheet.height = H;
  function resurface() {
    pen.fillStyle = "#c5dbe4";
    pen.fillRect(0, 0, W, H);
    const r = random(9);
    for (let i = 0; i < 70; i++) {
      const x = r() * W,
        y = r() * H,
        q = 20 + r() * 90,
        g = pen.createRadialGradient(x, y, 0, x, y, q);
      g.addColorStop(
        0,
        i % 2 ? "rgba(255,255,255,.35)" : "rgba(92,140,160,.3)",
      );
      g.addColorStop(1, "rgba(255,255,255,0)");
      pen.fillStyle = g;
      pen.fillRect(x - q, y - q, 2 * q, 2 * q);
    }
    // Pressure cracks, white and branching.
    for (let i = 0; i < 15; i++) {
      let x = r() * W,
        y = r() * H,
        a = r() * 6.28;
      pen.strokeStyle = `rgba(255,255,255,${0.35 + r() * 0.4})`;
      pen.lineWidth = 0.7 + r() * 1.4;
      pen.beginPath();
      pen.moveTo(x, y);
      for (let j = 0; j < 26; j++) {
        a += (r() - 0.5) * 0.7;
        pen.lineTo((x += Math.cos(a) * 11), (y += Math.sin(a) * 11));
      }
      pen.stroke();
    }
    // Tiny bubbles, caught on the way up.
    for (let i = 0; i < 900; i++) {
      pen.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.4})`;
      pen.fillRect(r() * W, r() * H, 1.6, 1.6);
    }
  }
  resurface();
  const surface = new T.CanvasTexture(sheet);
  surface.colorSpace = T.SRGBColorSpace;
  surface.anisotropy = 8;
  const plate = new T.CircleGeometry(1, 72)
      .rotateX(-PI / 2)
      .scale(rink.rx + 0.6, 1, rink.rz + 0.6),
    ice = new T.Mesh(
      plate,
      new T.MeshStandardMaterial({
        map: surface,
        roughness: 0.16,
        metalness: 0,
        envMapIntensity: 1.3,
        transparent: true,
      }),
    );
  ice.position.set(rink.x, 0.05, rink.z);
  ice.receiveShadow = true;
  ice.renderOrder = 1;
  const bank = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 2),
    new T.MeshStandardMaterial({ color: 0xe9f0f7, roughness: 0.95 }),
    110,
  );
  for (let i = 0; i < 110; i++) {
    const a = (i / 110) * 2 * PI,
      r = 1.03 + rand() * 0.02,
      s = 0.3 + rand() * 0.32;
    bank.setMatrixAt(
      i,
      new T.Matrix4()
        .makeRotationY(
          Math.atan2(-Math.cos(a) * rink.rz, -Math.sin(a) * rink.rx) +
            (rand() - 0.5) * 0.3,
        )
        .scale(new T.Vector3(s * 2.8, s * 0.3, s * 0.9))
        .setPosition(
          rink.x + Math.cos(a) * (rink.rx + 0.4) * r,
          0.03,
          rink.z + Math.sin(a) * (rink.rz + 0.4) * r,
        ),
    );
  }
  bank.receiveShadow = true;
  scene.add(ice, bank);
  let scored = 0,
    renew = 0;
  const trails = new Map(),
    on = (x, z) => [
      ((x - rink.x) / (rink.rx + 0.6) / 2 + 0.5) * W,
      ((z - rink.z) / (rink.rz + 0.6) / 2 + 0.5) * H,
    ];

  // ------------------------------------------------------------ snow
  const frost = new T.MeshStandardMaterial({
      color: 0xf0f5fa,
      roughness: 0.95,
    }),
    coal = new T.MeshStandardMaterial({ color: 0x15151a, roughness: 0.8 }),
    carrot = new T.MeshStandardMaterial({ color: 0xdd6a1c, roughness: 0.8 }),
    ball = new T.IcosahedronGeometry(1, 4);
  {
    const p = ball.attributes.position,
      q = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      q.fromBufferAttribute(p, i);
      q.multiplyScalar(
        1 + 0.025 * Math.sin(q.x * 9 + q.y * 7) * Math.sin(q.z * 8),
      );
      p.setXYZ(i, ...q);
    }
    ball.computeVertexNormals();
  }
  const men = [];
  function snowman(m, fresh) {
    const g = new T.Group(),
      n = men.length;
    g.position.set(m.x, footing(m.x, m.z) - 0.04, m.z);
    g.rotation.y = m.a;
    const part = (geo, mat, x, y, z, s = 1) => {
      const o = new T.Mesh(geo, mat);
      o.position.set(x, y, z);
      o.scale.setScalar(s);
      o.castShadow = true;
      g.add(o);
      return o;
    };
    const rolls = [
      [0.42, 0.36],
      [0.31, 0.94],
      [0.22, 1.38],
    ].map(([r, y]) => part(ball, frost, 0, y, 0, r));
    const face = [];
    for (const [u, y, z] of [
      [-0.07, 1.45, 0.2],
      [0.07, 1.45, 0.2],
      [0, 1.08, 0.29],
      [0, 0.96, 0.31],
      [0, 0.83, 0.29],
    ])
      face.push(part(ball, coal, u, y, z, 0.02));
    const nose = part(
      new T.ConeGeometry(0.028, 0.2, 10).rotateX(PI / 2),
      carrot,
      0,
      1.38,
      0.3,
    );
    face.push(nose);
    const scarf = part(
      new T.TorusGeometry(0.2, 0.045, 10, 26).rotateX(PI / 2),
      new T.MeshStandardMaterial({
        color: [0xb4352a, 0x2f5f7a, 0xd09a2a, 0x3f6b4a][n % 4],
        roughness: 1,
      }),
      0,
      1.2,
      0,
    );
    face.push(scarf);
    for (const s of [-1, 1]) {
      const arm = part(
        new T.CylinderGeometry(0.009, 0.016, 0.62, 6),
        materials.beam,
        s * 0.5,
        1.1,
        0,
      );
      arm.geometry.setAttribute(
        "color",
        new T.Float32BufferAttribute(
          new Array(arm.geometry.attributes.position.count * 3).fill(0.4),
          3,
        ),
      );
      arm.rotation.z = -s * 1.1;
      face.push(arm);
    }
    scene.add(g);
    men.push({ g, m, rolls, face, age: fresh ? 0 : 9, step: 0 });
  }
  const sledKit = new Kit();
  sledKit.place(0, 0, 0);
  for (const s of [-0.2, 0.2]) {
    const c = new T.CatmullRomCurve3(
      [
        [-0.55, 0.03],
        [0.4, 0.03],
        [0.58, 0.1],
        [0.62, 0.26],
      ].map(([z, y]) => new T.Vector3(s, y, z)),
    );
    sledKit.add(
      "timber",
      new T.TubeGeometry(c, 18, 0.018, 7),
      0,
      0,
      0,
      0,
      0,
      0,
      0x9c6b42,
    );
    for (const z of [-0.35, 0.25])
      sledKit.box("timber", 0.03, 0.2, 0.05, s, 0.13, z, 0x9c6b42);
  }
  for (let i = 0; i < 5; i++)
    sledKit.box(
      "timber",
      0.075,
      0.018,
      1.02,
      -0.19 + i * 0.095,
      0.24,
      0,
      0xc48a56,
    );
  const sled = sledKit.build(materials);
  scene.add(sled);
  // Powder thrown up by runners, blades and mittens.
  const N = 160,
    dust = new T.Points(
      new T.BufferGeometry().setAttribute(
        "position",
        new T.BufferAttribute(new Float32Array(N * 3).fill(-99), 3),
      ),
      new T.PointsMaterial({
        map: soft,
        color: 0xf4f8fc,
        size: 0.13,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
      }),
    ),
    grains = Array.from({ length: N }, () => ({
      life: 0,
      p: [0, -99, 0],
      v: [0, 0, 0],
    }));
  dust.frustumCulled = false;
  scene.add(dust);
  let grain = 0;
  function throwSnow(x, y, z, n, push = 1, vx = 0, vz = 0) {
    for (let i = 0; i < n; i++) {
      const g = grains[grain++ % N];
      g.life = 0.7 + Math.random() * 0.5;
      g.p = [
        x + (Math.random() - 0.5) * 0.3,
        y + 0.05,
        z + (Math.random() - 0.5) * 0.3,
      ];
      g.v = [
        vx + (Math.random() - 0.5) * 1.6 * push,
        (0.5 + Math.random() * 1.3) * push,
        vz + (Math.random() - 0.5) * 1.6 * push,
      ];
    }
  }

  // ------------------------------------------------------------ foraging
  const wild = new Map();
  let picked = null,
    picking = 0;

  // ------------------------------------------------------------ hands
  const hands = [new T.Vector3(), new T.Vector3()],
    feet = [new T.Vector3(), new T.Vector3()],
    down = new T.Vector3(0, -1, 0),
    fore = new T.Vector3(),
    toes = new T.Vector3();
  const place = (o, p, out, up, ahead) => {
    const a = p.root.rotation.y,
      { x, y, z } = p.root.position;
    return o.set(
      x + Math.cos(a) * out + Math.sin(a) * ahead,
      y + up,
      z - Math.sin(a) * out + Math.cos(a) * ahead,
    );
  };
  const spread = [0.17, -0.17];
  const blades = new T.InstancedMesh(
      new T.BoxGeometry(0.008, 0.05, 0.31),
      new T.MeshStandardMaterial({
        color: 0xdfe4e6,
        metalness: 0.8,
        roughness: 0.25,
      }),
      24,
    ),
    blade = new T.Object3D();
  let worn = 0;
  blades.frustumCulled = false;
  scene.add(blades);
  let boiled = false,
    poured = false,
    sipped = 0,
    singing = null,
    lastCount = -1;
  return {
    fire,
    throwSnow,
    get men() {
      return men;
    },
    // Both hands around a mug, and now and then a sip.
    drink(p, tea, t) {
      if (tea.t < kettle + 1.5) return null;
      const k = tea.t % 13,
        up = k > 9 ? Math.sin(((k - 9) / 4) * PI) ** 0.6 : 0;
      if (up > 0.9 && t - sipped > 6) {
        sipped = t;
        cue("sip", p.root.position.x, p.root.position.z);
      }
      place(hands[1], p, -0.045, 0.86 + up * 0.36, 0.34 - up * 0.13);
      place(hands[0], p, 0.05, 0.85 + up * 0.35, 0.34 - up * 0.13);
      place(mug.position, p, 0, 0.8 + up * 0.36, 0.36 - up * 0.13);
      mug.rotation.set(-up * 0.6, p.root.rotation.y, 0, "YXZ");
      mug.visible = true;
      return { hands, elbows: down };
    },
    // Long, slow strokes: push off one foot, ride the other.
    glide(p, speed, phase) {
      const a = p.root.rotation.y,
        s = p.tall / 1.76,
        go = Math.min(1, speed / 1.5),
        w = Math.sin(phase);
      for (const [i, side] of [
        [0, 1],
        [1, -1],
      ]) {
        const push = Math.max(0, w * side) * go;
        place(
          feet[i],
          p,
          side * (0.1 + push * 0.3) * s,
          0.09 + push * 0.1,
          (0.05 - push * 0.42) * s,
        );
        place(
          hands[i],
          p,
          side * 0.34 * s,
          0.98 * s,
          (0.1 - w * side * 0.24 * go) * s,
        );
      }
      p.lean(0.2 * go, w * 0.14 * go);
      for (const f of feet) {
        if (worn >= 24) break;
        blade.position.set(
          f.x + Math.sin(a) * 0.05,
          f.y - 0.065,
          f.z + Math.cos(a) * 0.05,
        );
        blade.rotation.y = a;
        blade.updateMatrix();
        blades.setMatrixAt(worn++, blade.matrix);
      }
      p.root.position.y -= 0.05 * go;
      fore.set(Math.sin(a), 0.2, Math.cos(a));
      toes.set(Math.sin(a), -0.05, Math.cos(a));
      return { feet, hands, knees: fore, elbows: down, toes };
    },
    // Both hands over the keys, and down on the one you pressed.
    keys(p, t, struck) {
      const since = struck ? (performance.now() - struck.t) / 1000 : 9,
        press = Math.max(0, 1 - since * 5) * 0.028,
        reach_ = struck ? (struck.k - 6) * 0.036 : 0,
        left = struck && struck.k < 5;
      for (const [i, side] of [
        [0, 1],
        [1, -1],
      ]) {
        const on = left ? i === 0 : i === 1;
        // Facing the wall, the high notes are on the right.
        spread[i] += ((on ? -reach_ : side * 0.17) - spread[i]) * 0.25;
        hands[i].set(4.3 - spread[i], 0.785 - (on ? press : 0), -7.85 + 0.27);
      }
      return { hands, elbows: down };
    },
    dance(p, t, i) {
      const beat = t * 5.07 + i;
      p.root.position.y += Math.abs(Math.sin(beat)) * 0.055;
      for (const [k, side] of [
        [0, 1],
        [1, -1],
      ])
        place(
          hands[k],
          p,
          side * 0.52,
          1.05 + 0.2 * Math.sin(beat + k * 1.2),
          0.16,
        );
      return { hands, elbows: down };
    },
    squeeze(p, t) {
      const open = 0.17 + 0.09 * Math.sin(t * 1.9);
      squeeze.visible = true;
      place(squeeze.position, p, 0, 1.12, 0.27);
      squeeze.rotation.y = p.root.rotation.y;
      for (const m of folds)
        m.position.x = m.userData.s ? m.userData.s * open : m.userData.u * open;
      place(hands[0], p, open + 0.07, 1.08, 0.28);
      place(hands[1], p, -open - 0.07, 1.08, 0.28);
      return { hands, elbows: down };
    },
    bass(p, t) {
      const at = new T.Vector3(bandstand.x + 0.35, sy, bandstand.z + 1.62);
      p.root.rotation.y = 0.1;
      p.root.position.set(at.x - 0.36, sy, at.z - 0.2);
      hands[0].set(
        at.x + 0.02,
        sy + 1.45 + 0.12 * Math.sin(t * 0.8),
        at.z + 0.05,
      );
      hands[1].set(
        at.x - 0.08,
        sy + 0.86,
        at.z + 0.2 + 0.03 * Math.sin(t * 10),
      );
      return { hands, elbows: down };
    },
    sledder(p) {
      const ahead = sledAngle;
      p.root.position.y -= 0.36;
      p.root.rotation.y = ahead;
      for (const [i, side] of [
        [0, 1],
        [1, -1],
      ]) {
        place(feet[i], p, side * 0.13, 0.68, 0.66);
        place(hands[i], p, side * 0.27, 0.66, 0.08);
      }
      fore.set(Math.sin(ahead), 1, Math.cos(ahead));
      toes.set(Math.sin(ahead) * 0.4, 0.9, Math.cos(ahead) * 0.4);

      return { hands, feet, elbows: down, knees: fore, toes };
    },
    begin() {
      mug.visible = squeeze.visible = false;
      worn = 0;
    },
    pickAt(at) {
      picked = at;
      picking = 1;
    },
    update(t, dt, { s, me, focus, camera, night, inside, speed }) {
      const m = s.time % 1440,
        season = air.season;
      blades.count = worn;
      blades.instanceMatrix.needsUpdate = true;
      // ---- porch
      const tea = s.tea,
        since = tea?.t ?? 0;
      jug.position.copy(jugAt);
      jug.rotation.z = 0;
      if (tea && since < kettle) {
        const boil = since / kettle;
        jug.position.y += Math.random() * 0.004 * boil ** 3;
        if (!boiled && since > kettle - 3) {
          boiled = true;
          cue("whistle", ox, oz);
        }
      }
      if (tea && since > kettle && since < kettle + 2.2) {
        if (!poured) cue("pour", ox, oz);
        poured = true;
        const k = Math.sin(((since - kettle) / 2.2) * PI);
        jug.position.x -= 0.25 * k;
        jug.position.y += 0.34 * k;
        jug.rotation.z = 0.75 * k;
      }
      if (!tea) boiled = poured = false;

      steam.forEach((q) => {
        const hot = tea && (since < kettle ? since > 6 : true);
        q.visible = !!hot;
        if (!hot) return;
        const k = (t * 0.32 + q.userData.k) % 1,
          at = since > kettle + 1.5 && mug.visible ? mug.position : jugAt;
        q.position.set(
          at.x +
            (at === jugAt ? 0.2 : 0) +
            Math.sin(t + q.userData.k * 20) * 0.03 * (1 + k * 2),
          at.y + 0.1 + k * 0.5,
          at.z,
        );
        q.scale.setScalar(0.05 + k * 0.24);
        q.material.opacity = 0.3 * Math.sin(k * PI);
      });
      // Rain runs off the edge of the porch roof in single drops.
      const wet = air.rainK.value;
      drips.forEach((o) => {
        o.visible = wet > 0.1;
        if (!o.visible) return;
        const k = o.userData.k + dt * (0.9 + wet * 0.9);
        if (k >= 1 && Math.random() < 0.6)
          cue("drip", o.userData.x, bz + 1.2, 0.8);
        o.userData.k = k % 1;
        const f = Math.max(0, o.userData.k - 0.3) / 0.7;
        o.position.set(o.userData.x, py + 2.38 - f * f * 2.34, bz + 1.2);
      });
      // ---- the year's evenings
      const near = (x, z, r) => Math.hypot(focus.x - x, focus.z - z) < r;
      concert.visible =
        !!eventAt(s.time + 40, "concert") ||
        !!eventAt(s.time - 20, "concert") ||
        !!eventAt(s.time, "concert");
      const party = eventAt(s.time, "birthday");
      supper.visible =
        !!eventAt(s.time + 25, "supper") || !!eventAt(s.time, "supper");
      cake.visible = !!party || !!eventAt(s.time + 15, "birthday");
      flames.visible = !!party && m < party.from + 26;
      const date = dateOf(s.time),
        pit = eventAt(s.time, "bonfire");
      wood.visible = date === 9 || (date === 10 && m < 1300);
      const burn = pit
        ? Math.min(1, (m - pit.from) / 9) *
          Math.min(1, (pit.until + 45 - m) / 60)
        : date === 10 && m >= 1360
          ? Math.max(0, 1 - (m - 1360) / 45) * 0.5
          : 0;
      fire.update(t, burn * (1 - Math.min(1, air.now.rain * 1.4)), camera, 0);
      const lit =
        season.winter *
        Math.max(
          T.MathUtils.smoothstep(night, 0.1, 0.5),
          T.MathUtils.smoothstep(m, 1060, 1120) * 0.5,
        ) *
        (m > 900 || m < 60 ? 1 : 0);
      lights.visible = season.winter > 0.4;
      halo.visible = lit > 0.02;
      glow.color.set(0xffd08a).multiplyScalar(0.25 + lit * 1.6);
      halo.material.opacity = lit * 0.55;
      const playing = eventAt(s.time, "concert");
      row.visible = !!playing;
      // One lamp does for all of these, since no two share an evening.
      if (season.winter > 0.5) {
        fire.light.position.set(
          linden[0],
          height(...linden) + 4,
          linden[1] + 3,
        );
        fire.light.intensity = lit * 60;
      } else if (!burn) fire.light.position.set(bonfire.x, fy + 2.3, bonfire.z);
      if (playing) {
        fire.light.position.set(bandstand.x, sy + 2.2, bandstand.z + 0.8);
        fire.light.intensity = 9 + 24 * night;
      }
      // ---- ice
      const hard = season.winter > 0.6;
      ice.visible = bank.visible = season.winter > 0.35;
      ice.material.opacity = T.MathUtils.smoothstep(season.winter, 0.35, 0.65);
      if (!hard && scored) {
        resurface();
        surface.needsUpdate = true;
        scored = 0;
        trails.clear();
      }
      if (scored > renew && t % 0.3 < dt) {
        renew = scored;
        surface.needsUpdate = true;
      }
      // ---- sled
      sled.visible = season.winter > 0.5;
      if (s.sled && me) {
        const p = me.root.position;
        sled.position.set(
          p.x + Math.sin(sledAngle) * 0.18,
          footing(p.x, p.z),
          p.z + Math.cos(sledAngle) * 0.18,
        );
        const d = 0.6,
          fx = Math.sin(sledAngle),
          fz = Math.cos(sledAngle);
        sled.rotation.set(
          -Math.atan2(
            footing(p.x + fx * d, p.z + fz * d) -
              footing(p.x - fx * d, p.z - fz * d),
            2 * d,
          ),
          sledAngle,
          0,
          "YXZ",
        );
        if (speed > 1.5)
          for (const q of [-0.2, 0.2])
            throwSnow(
              p.x + q,
              sled.position.y,
              p.z + 0.4,
              speed > 5 ? 2 : 1,
              0.5 + speed * 0.09,
              0,
              speed * 0.35,
            );
      } else {
        const [x, z] = sledRun.from;
        sled.position.set(x + 1.1, footing(x + 1.1, z), z);
        sled.rotation.set(0.1, 0.4, 0);
      }
      // ---- snowmen
      const list = s.snowmen || [];
      if (men.length > list.length || men.some((q, i) => q.m.x !== list[i].x)) {
        for (const q of men) scene.remove(q.g);
        men.length = 0;
      }
      const start = lastCount;
      for (let i = men.length; i < list.length; i++)
        snowman(list[i], start >= 0 && i >= start);
      lastCount = list.length;
      for (const q of men) {
        if (q.age > 5) continue;
        q.age += dt;
        // Rolled up one ball at a time.
        q.rolls.forEach((o, i) => {
          const k = T.MathUtils.clamp((q.age - i * 1.1) / 0.95, 0, 1);
          o.visible = k > 0;
          o.scale.setScalar([0.42, 0.31, 0.22][i] * (0.25 + 0.75 * k));
          o.rotation.x = k * 5;
        });
        for (const o of q.face) o.visible = q.age > 3.5;
        const step = Math.floor(q.age / 1.1);
        if (step !== q.step && q.age < 4) {
          q.step = step;
          cue("scrunch", q.m.x, q.m.z);
          throwSnow(q.m.x, footing(q.m.x, q.m.z) + 0.3, q.m.z, 14, 0.7);
        }
      }
      const dp = dust.geometry.attributes.position;
      grains.forEach((g, i) => {
        if (g.life > 0) {
          g.life -= dt;
          g.v[1] -= 3.4 * dt;
          for (let k = 0; k < 3; k++) g.p[k] += g.v[k] * dt;
          if (g.life <= 0) g.p[1] = -99;
        }
        dp.setXYZ(i, ...g.p);
      });
      dp.needsUpdate = true;
      dust.visible = season.winter > 0.4;
      // ---- wild things
      for (const p of patches) {
        const want =
          inSeason(s, p) &&
          Math.hypot(camera.position.x - p.at[0], camera.position.z - p.at[1]) <
            55;
        let g = wild.get(p.id);
        if (want && !g) {
          g = grow(p.kind, p.id.length * 31 + p.at[0] * 7, materials);
          g.position.set(p.at[0], height(...p.at) - 0.01, p.at[1]);
          g.rotation.y = p.turn;
          g.scale.setScalar(1.5);
          scene.add(g);
          wild.set(p.id, g);
        }
        if (g)
          g.visible = want && (ripe(s, p) || (picked === p.id && picking > 0));
        if (g && picked === p.id && picking > 0) {
          picking -= dt * 2.2;
          g.scale.setScalar(1.5 * Math.max(0.01, picking));
        } else if (g && ripe(s, p)) g.scale.setScalar(1.5);
      }
      singing =
        party && near(lx, lz, 60) && m < party.from + 26
          ? birthdays(s.time)
          : null;
      // What there is to hear, for the sound desk.
      return {
        pyre: burn > 0.02 ? [bonfire.x, bonfire.z, burn] : null,
        singing,
        inside,
      };
    },
    // A blade's line on the ice.
    score(i, x, z) {
      const last = trails.get(i),
        p = on(x, z);
      trails.set(i, p);
      if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) > 60) return;
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 1.5)
        return void trails.set(i, last);
      pen.strokeStyle = "rgba(255,255,255,.5)";
      pen.lineWidth = 1.3;
      pen.beginPath();
      pen.moveTo(...last);
      pen.lineTo(...p);
      pen.stroke();
      scored++;
    },
  };
}
