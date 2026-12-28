import * as T from "three";
import { Kit, slab, prism } from "./kit.js";
import { surface, paint } from "./assets.js";
import { blocks, cabins } from "./town.js";
import { random } from "./nature.js";
import { weathered } from "./weather.js";

// Boards, tin and tiles are drawn here: a picture and its relief from one plan.
function drawn(size, px, draw, options = {}) {
  const relief = new Float32Array(px * px);
  const map = paint(px, px, (g) => draw(g, px, relief, random(9)), {
    repeat: true,
  });
  const bump = paint(
    px,
    px,
    (g) => {
      const im = g.createImageData(px, px),
        at = (x, y) => relief[((y + px) % px) * px + ((x + px) % px)];
      for (let y = 0; y < px; y++)
        for (let x = 0; x < px; x++) {
          const dx = at(x - 1, y) - at(x + 1, y),
            dy = at(x, y + 1) - at(x, y - 1),
            l = Math.hypot(dx, dy, 1),
            k = (y * px + x) * 4;
          im.data.set(
            [
              127.5 + (127.5 * dx) / l,
              127.5 + (127.5 * dy) / l,
              127.5 + 127.5 / l,
              255,
            ],
            k,
          );
        }
      g.putImageData(im, 0, 0);
    },
    { repeat: true, data: true },
  );
  bump.flipY = true;
  for (const m of [map, bump]) m.repeat.setScalar(1 / size);
  return new T.MeshStandardMaterial({
    map,
    normalMap: bump,
    vertexColors: true,
    ...options,
  });
}
const speckle = (g, n, r, n1, colors, wide, tall) => {
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[Math.floor(r() * colors.length)];
    g.fillRect(r() * n1, r() * n1, wide * (0.3 + r()), tall * (0.3 + r()));
  }
};
// Painted boards, lapped to shed the rain, with the paint wearing thin.
const boarding = (g, n, relief, r) => {
  const row = n / 10;
  for (let i = 0; i < 10; i++) {
    const v = 226 + r() * 26;
    g.fillStyle = `rgb(${v},${v},${v - 4})`;
    g.fillRect(0, i * row, n, row);
  }
  speckle(g, 260, r, n, ["rgba(90,78,62,.07)", "rgba(255,255,255,.1)"], 90, 2);
  speckle(g, 60, r, n, ["rgba(70,60,48,.08)"], 5, 130);
  for (let i = 0; i < 26; i++) {
    g.fillStyle = "rgba(120,104,84,.5)";
    g.fillRect(
      r() * n,
      Math.floor(r() * 10) * row + row * 0.8,
      4 + r() * 18,
      3,
    );
  }
  for (let i = 0; i < 10; i++) {
    g.fillStyle = "rgba(20,18,16,.62)";
    g.fillRect(0, (i + 1) * row - 3, n, 3);
    g.fillStyle = "rgba(20,18,16,.16)";
    g.fillRect(0, i * row, n, 5);
  }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) relief[y * n + x] = ((y % row) / row) * 5;
};
// Corrugated tin, ribs running down the slope, with rust creeping up from laps.
const tin = (g, n, relief, r) => {
  g.fillStyle = "#e9e7e2";
  g.fillRect(0, 0, n, n);
  for (let i = 0; i < 90; i++) {
    const x = r() * n,
      y = r() * n,
      s = 12 + r() * 60,
      q = g.createRadialGradient(x, y, 0, x, y, s);
    q.addColorStop(0, `rgba(${120 + r() * 40},${66 + r() * 20},38,.34)`);
    q.addColorStop(1, "rgba(120,70,40,0)");
    g.fillStyle = q;
    g.fillRect(x - s, y - s, s * 2, s * 2);
  }
  speckle(g, 240, r, n, ["rgba(70,40,24,.16)", "rgba(255,255,255,.12)"], 3, 90);
  for (let i = 0; i < 16; i++) {
    const x = ((i + 0.5) / 16) * n;
    g.fillStyle = "rgba(20,16,14,.13)";
    g.fillRect(x - n / 80, 0, n / 40, n);
  }
  g.fillStyle = "rgba(30,20,14,.5)";
  g.fillRect(0, n - 4, n, 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++)
      relief[y * n + x] =
        2.1 * Math.cos((x / n) * Math.PI * 32) + (y > n - 5 ? -3 : 0);
};
const checks = (g, n, relief, r) => {
  const s = n / 4;
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      const v = 0.9 + r() * 0.12;
      g.fillStyle =
        (i + j) % 2
          ? `rgb(${232 * v},${222 * v},${200 * v})`
          : `rgb(${128 * v},${62 * v},${48 * v})`;
      g.fillRect(i * s, j * s, s, s);
      g.strokeStyle = "rgba(50,44,38,.7)";
      g.lineWidth = 3;
      g.strokeRect(i * s, j * s, s, s);
    }
  speckle(g, 160, r, n, ["rgba(60,48,36,.1)"], 30, 14);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++)
      relief[y * n + x] = Math.min(x % s, y % s) < 3 ? -1.5 : 0;
};
// Cast concrete, stained where the rain runs.
const cast = (g, n, relief, r) => {
  g.fillStyle = "#bdb9b0";
  g.fillRect(0, 0, n, n);
  speckle(
    g,
    900,
    r,
    n,
    ["rgba(70,66,58,.07)", "rgba(236,232,222,.09)", "rgba(74,80,60,.06)"],
    44,
    26,
  );
  speckle(g, 70, r, n, ["rgba(48,46,38,.12)"], 6, 190);
  for (let i = 0; i < n * n; i++) relief[i] = r() * 0.5;
};

export function makeMaterials() {
  const plain = (o) => new T.MeshStandardMaterial({ vertexColors: true, ...o });
  const all = {
    plaster: surface("painted_plaster_wall", 3.2, {
      color: new T.Color(1.5, 1.52, 1.5),
    }),
    timber: surface("weathered_brown_planks", 2.4, {
      color: new T.Color(3, 2.55, 2.1),
    }),
    beam: surface("dark_wooden_planks", 2, {
      color: new T.Color(3.4, 2.9, 2.4),
    }),
    stone: surface("rustic_stone_wall_02", 2.6),
    cobble: surface("cobblestone_floor_04", 2.4),
    shingle: surface("roof_slates_02", 2.6),
    slate: surface("grey_roof_tiles_02", 2.6),
    tile: surface("clay_roof_tiles_02", 2.4),
    siding: drawn(1.7, 512, boarding, { roughness: 0.62 }),
    zinc: drawn(2.4, 512, tin, { roughness: 0.5, metalness: 0.22 }),
    checker: drawn(1.6, 256, checks, { roughness: 0.4 }),
    concrete: drawn(3, 512, cast, { roughness: 0.88 }),
    trim: plain({ roughness: 0.6 }),
    metal: plain({ roughness: 0.42, metalness: 0.75 }),
    cloth: plain({ roughness: 0.95, side: T.DoubleSide }),
    leaf: plain({ roughness: 0.9 }),
    glass: plain({
      color: 0x3a4a55,
      roughness: 0.07,
      metalness: 0.25,
      envMapIntensity: 2.1,
      emissive: 0xffb765,
      emissiveIntensity: 0,
    }),
    lamp: plain({ emissive: 0xffc97e, emissiveIntensity: 0, roughness: 0.4 }),
  };
  for (const k in all) if (k !== "glass" && k !== "lamp") weathered(all[k]);
  return all;
}
// How each house is painted: walls, trim, shutters, and the tin on its roof.
const coats = [
  ["siding", 0x3fae9e, 0xf4f0e4, 0x1f6d66, 0x8c5142],
  ["plaster", 0xf2a93a, 0xfaf1dc, 0x8a4526, 0x7d4a3c],
  ["siding", 0x9ed39c, 0xf6f3e8, 0x2f7450, 0x5d7c68],
  ["siding", 0xe9826c, 0xfbf3e4, 0x7e3a34, 0x7c4a40],
  ["plaster", 0x62b3d8, 0xf4f4ee, 0x215f94, 0xa9b0ae],
  ["timber", 0xc98a4e, 0xf3ead6, 0x5a3a22, 0x6f4236],
  ["siding", 0xf4e6bd, 0xffffff, 0x2a7f78, 0x94523f],
  ["plaster", 0xe8a0a6, 0xfaf2ea, 0x3a7a72, 0x6d8478],
];
const blooms = [0xe0217a, 0xf0641e, 0xf5efe6, 0xd81b86, 0xf2b01e];
const PI = Math.PI;

export function makeBuildings(scene, materials) {
  const kit = new Kit(),
    signs = [],
    rand = random(41);
  const flowers = (x, y, z, w, color, along = "x") => {
    for (let i = 0; i < w / 0.13; i++) {
      const o = -w / 2 + i * 0.13 + rand() * 0.05,
        u = (rand() - 0.5) * 0.14,
        h = y + rand() * 0.13;
      const p = along === "x" ? [x + o, h, z + u] : [x + u, h, z + o];
      kit.ball(
        "leaf",
        0.075 + rand() * 0.035,
        ...p,
        rand() < 0.45 ? 0x486b2c : color,
        0,
      );
    }
  };
  // Everything on a wall is built facing +z, then turned with `side`.
  function win(side, u, y, w, h, o = {}) {
    side(u, y, (k, x, yy, z, a) => {
      const put = (m, ww, hh, dd, dx, dy, dz, c) => {
        const s = Math.sin(a),
          cc = Math.cos(a);
        k.box(
          m,
          ww,
          hh,
          dd,
          x + dx * cc + dz * s,
          yy + dy,
          z - dx * s + dz * cc,
          c,
          0,
          a,
        );
      };
      put(
        "glass",
        w,
        h,
        0.05,
        0,
        0,
        0.0,
        rand() < 0.68 || o.lit ? 0xffffff : 0x1c1c1c,
      );
      const f = o.frame ?? 0xf2ede2;
      for (const s of [-1, 1]) {
        put("trim", 0.09, h + 0.18, 0.14, s * (w / 2 + 0.03), 0, 0.03, f);
        put("trim", w + 0.1, 0.09, 0.14, 0, s * (h / 2 + 0.03), 0.03, f);
      }
      if (w > 0.7) put("trim", 0.05, h, 0.08, 0, 0, 0.02, f);
      put("trim", w, 0.04, 0.07, 0, h * 0.18, 0.02, f);
      put("trim", w + 0.3, 0.08, 0.22, 0, -h / 2 - 0.1, 0.07, f);
      if (o.shutter != null)
        for (const s of [-1, 1]) {
          put(
            "trim",
            w * 0.5,
            h + 0.1,
            0.05,
            s * (w * 0.78 + 0.04),
            0,
            0.07,
            o.shutter,
          );
          for (let i = -3; i <= 3; i++)
            put(
              "trim",
              w * 0.4,
              0.028,
              0.03,
              s * (w * 0.78 + 0.04),
              i * h * 0.13,
              0.1,
              new T.Color(o.shutter).multiplyScalar(0.72),
            );
        }
    });
  }
  function door(x, y, z, w, h, color, glass) {
    kit.box("beam", w + 0.24, h + 0.14, 0.12, x, y + h / 2 + 0.05, z, 0xb99a77);
    kit.box("trim", w, h, 0.12, x, y + h / 2, z + 0.05, color);
    for (const s of [-1, 1])
      kit.box(
        glass ? "glass" : "trim",
        w * 0.34,
        h * 0.36,
        0.04,
        x + s * w * 0.22,
        y + h * 0.7,
        z + 0.11,
        glass ? 0xffffff : new T.Color(color).multiplyScalar(0.8),
      );
    kit.box(
      "trim",
      w * 0.8,
      h * 0.28,
      0.03,
      x,
      y + h * 0.25,
      z + 0.115,
      new T.Color(color).multiplyScalar(0.8),
    );
    kit.ball("metal", 0.045, x + w * 0.38, y + h * 0.47, z + 0.17, 0xb79a5a);
  }
  // Ridge runs front to back when `gable` is front, side to side otherwise.
  function roof(w, d, y, rise, over, mat, color, front = true) {
    // Shingle and slate gave way to tin. Clay tiles stayed.
    if (mat === "shingle") [mat, color] = ["zinc", 0x8a5445];
    if (mat === "slate") [mat, color] = ["zinc", 0x8fa39c];
    const half = (front ? w : d) / 2,
      len = (front ? d : w) + over * 2.2,
      a = Math.atan2(rise, half),
      ext = over / Math.cos(a),
      run = Math.hypot(half, rise) + ext;
    for (const s of [-1, 1]) {
      // Tiles run up the slope.
      const g = new T.BoxGeometry(run, 0.07, len),
        uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++)
        uv.setXY(i, uv.getY(i) * len, uv.getX(i) * run);
      const mid = run / 2 - ext,
        cx = s * (half - Math.cos(a) * mid),
        cy = y + Math.sin(a) * mid + 0.1;
      const slope = (m, geo, dy, c) =>
        front
          ? kit.add(m, geo, cx, cy + dy, 0, 0, 0, -s * a, c)
          : kit.add(
              m,
              geo.rotateZ(-s * a).translate(cx, cy + dy, 0),
              0,
              0,
              0,
              0,
              PI / 2,
              0,
              c,
            );
      slope(mat, g, 0, color);
      slope("beam", slab(run - 0.06, 0.07, len - 0.12), -0.1, 0xb08a64);
      for (const e of [-1, 1])
        slope(
          "trim",
          slab(run, 0.24, 0.05).translate(0, 0, (e * len) / 2),
          -0.05,
          0xf0ebdf,
        );
    }
    const ridge = y + rise + 0.2;
    front
      ? kit.box(mat, 0.34, 0.1, len, 0, ridge, 0, color)
      : kit.box(mat, len, 0.1, 0.34, 0, ridge, 0, color);
  }
  // A blue tank on a stand, and a dish: every roof has one or the other.
  function tank(x, y, z) {
    for (const s of [-1, 1])
      for (const q of [-1, 1])
        kit.box(
          "metal",
          0.07,
          1.1,
          0.07,
          x + s * 0.42,
          y,
          z + q * 0.42,
          0x777a78,
        );
    kit.box("beam", 1.15, 0.08, 1.15, x, y + 0.55, z, 0x8a7a66);
    kit.pole("trim", 0.52, 1.15, x, y + 1.16, z, 0x2166b0, 0, 0, 0.52, 14);
    kit.pole("trim", 0.54, 0.14, x, y + 1.8, z, 0x1b5796, 0, 0, 0.2, 14);
  }
  function chimney(x, y, z, h) {
    kit.box("concrete", 0.7, h, 0.7, x, y + h / 2, z, 0xe0d8cc);
    kit.box("concrete", 0.88, 0.12, 0.88, x, y + h, z, 0xc8c0b4);
    kit.box("beam", 0.5, 0.08, 0.5, x, y + h + 0.24, z, 0x777777);
  }
  // White posts and rails. `gap` leaves the way to a door open.
  function rails(w, y, z, color, gap = 0, at = 0) {
    const n = Math.round(w / 0.17);
    const runs = gap
      ? [
          [-w / 2, at - gap / 2],
          [at + gap / 2, w / 2],
        ]
      : [[-w / 2, w / 2]];
    for (const [a, b] of runs) {
      if (b - a < 0.2) continue;
      for (const h of [0.12, 0.86])
        kit.box("trim", b - a, 0.07, 0.07, (a + b) / 2, y + h, z, color);
    }
    for (let i = 0; i <= n; i++) {
      const x = -w / 2 + (i / n) * w;
      if (gap && Math.abs(x - at) < gap / 2) continue;
      kit.box("trim", 0.045, 0.74, 0.03, x, y + 0.49, z, color);
    }
  }
  const sideRail = (x, y, z, depth, color) => {
    for (const h of [0.12, 0.86])
      kit.box("trim", 0.07, 0.07, depth, x, y + h, z + depth / 2, color);
    for (let i = 1; i < depth / 0.17; i++)
      kit.box("trim", 0.03, 0.74, 0.045, x, y + 0.49, z + i * 0.17, color);
  };
  function balcony(w, y, z, depth, color) {
    kit.box("timber", w, 0.12, depth, 0, y, z + depth / 2, 0xc9a985);
    kit.box("trim", w + 0.06, 0.2, 0.06, 0, y - 0.02, z + depth, color);
    rails(w, y + 0.04, z + depth, color);
    for (const s of [-1, 1])
      sideRail(s * (w / 2 - 0.02), y + 0.04, z, depth, color);
  }
  function posts(w, y0, y1, z, color, n = 4) {
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1) - 0.5) * (w - 0.14);
      kit.box("trim", 0.14, y1 - y0, 0.14, x, (y0 + y1) / 2, z, color);
      kit.box("trim", 0.22, 0.1, 0.22, x, y1 - 0.12, z, color);
    }
  }
  // Pots along a step: ferns, crotons and something in flower.
  function pots(x, y, z, n, gap = 0.5) {
    for (let i = 0; i < n; i++) {
      const u = x + i * gap,
        s = 0.8 + rand() * 0.5;
      kit.pole(
        "concrete",
        0.12 * s,
        0.28 * s,
        u,
        y + 0.14 * s,
        z,
        [0xb5562f, 0x9aa3a0, 0x3d6f8c][i % 3],
        0,
        0,
        0.17 * s,
        9,
      );
      for (let k = 0; k < 9; k++) {
        const a = k * 2.4 + i,
          leaf = new T.PlaneGeometry(0.1 * s, 0.5 * s, 1, 3).translate(
            0,
            0.25 * s,
            0,
          );
        kit.add(
          "cloth",
          leaf,
          u,
          y + 0.27 * s,
          z,
          0.35 + 0.5 * rand(),
          a,
          0,
          [0x4f8a34, 0x6fa23c, 0xb4502c, 0x3c7434][(i + k) % 4],
        );
      }
      if (i % 2) flowers(u, y + 0.62 * s, z, 0.3, blooms[(i + n) % 5]);
    }
  }
  function lantern(x, y, z) {
    kit.box("metal", 0.05, 0.05, 0.3, x, y + 0.16, z + 0.12, 0x26292b);
    kit.box("lamp", 0.13, 0.2, 0.13, x, y, z + 0.26, 0xffe5b5);
    kit.pole(
      "metal",
      0.12,
      0.09,
      x,
      y + 0.14,
      z + 0.26,
      0x26292b,
      0,
      0,
      0.02,
      6,
    );
  }
  function sign(text, x, y, z, w, h, a, bg, ink) {
    signs.push({ frame: kit.frame.clone(), text, x, y, z, w, h, a, bg, ink });
  }
  // Wall helpers: u runs along the wall, y is height, n counts from the wall face.
  const sides = (w, d, grow = 0) => ({
    front: (u, y, f) => f(kit, u, y, d / 2 + grow + 0.03, 0),
    back: (u, y, f) => f(kit, -u, y, -d / 2 - grow - 0.03, PI),
    east: (u, y, f) => f(kit, w / 2 + grow + 0.03, y, -u, PI / 2),
    west: (u, y, f) => f(kit, -w / 2 - grow - 0.03, y, u, -PI / 2),
  });
  const gable = (mat, w, rise, y, z, depth, color) => {
    const g = prism(
      [
        [-w / 2, 0],
        [w / 2, 0],
        [0, rise],
      ],
      depth,
    );
    kit.add(mat, g, 0, y, z, 0, 0, 0, color);
  };
  function awning(w, y, z, color) {
    const n = Math.round(w / 0.5);
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + (i + 0.5) * (w / n),
        c = i % 2 ? 0xe9e1d0 : color;
      kit.box("cloth", w / n, 0.03, 1.75, x, y, z + 0.8, c, 0.3);
      kit.box("cloth", w / n, 0.22, 0.02, x, y - 0.36, z + 1.64, c);
    }
    for (const s of [-1, 1])
      kit.pole(
        "metal",
        0.02,
        1.5,
        (s * w) / 2,
        y - 0.3,
        z + 0.7,
        0x33373a,
        1.35,
      );
  }

  const build = {
    home(b, i) {
      const { w, d } = b,
        tall = b.floors > 1,
        [wood, wall, trim, shut, tinted] = coats[(i * 3) % coats.length],
        lower = tall && i % 3 === 0 ? ["plaster", 0xe9e2d0] : [wood, wall],
        front = i % 3 !== 1,
        porch = 1.15,
        s1 = sides(w, d),
        o = { shutter: shut, frame: trim };
      kit.box("concrete", w + 0.16, 0.5, d + 0.16, 0, 0.1, 0, 0xc9c4b8);
      kit.box(lower[0], w, 2.75, d, 0, 1.72, 0, lower[1]);
      const top = tall ? 5.7 : 3.1;
      if (tall) {
        kit.box(wood, w, 2.6, d, 0, 4.4, 0, wall);
        kit.box("trim", w + 0.1, 0.16, d + 0.1, 0, 3.1, 0, trim);
      }
      for (const x of [-1, 1])
        for (const z of [-1, 1])
          kit.box(
            "trim",
            0.16,
            top - 0.35,
            0.16,
            x * (w / 2),
            (top + 0.35) / 2,
            z * (d / 2),
            trim,
          );
      // One roof covers the rooms and the porch in front of them.
      const deep = d + porch,
        span = front ? w : deep,
        rise = span * (0.21 + (i % 3) * 0.03),
        keep = kit.frame.clone();
      kit.frame.multiply(new T.Matrix4().makeTranslation(0, 0, porch / 2));
      if (front)
        for (const s of [-1, 1])
          gable(
            wood,
            w,
            rise,
            top,
            s > 0 ? d / 2 - porch / 2 : -deep / 2,
            0.12,
            wall,
          );
      else {
        const turned = kit.frame.clone();
        kit.frame.multiply(new T.Matrix4().makeRotationY(PI / 2));
        for (const s of [-1, 1])
          gable(wood, deep, rise, top, s * (w / 2 - 0.06), 0.12, wall);
        kit.frame.copy(turned);
      }
      roof(w + 0.1, deep + 0.1, top, rise, 0.75, "zinc", tinted, front);
      kit.frame.copy(keep);
      if (front)
        win(s1.front, 0, top + rise * 0.36, 0.8, 0.55, { frame: trim });
      const dx = i % 2 ? w * 0.2 : 0;
      door(dx, 0.34, d / 2, 1.05, 2.15, shut, i % 2);
      lantern(dx + 0.95, 2.2, d / 2);
      // The porch: a tiled step, posts, and a rail with a way through.
      kit.box("checker", w, 0.14, porch, 0, 0.28, d / 2 + porch / 2, 0xffffff);
      kit.box(
        "concrete",
        w,
        0.6,
        porch - 0.02,
        0,
        -0.08,
        d / 2 + porch / 2,
        0xbab5a9,
      );
      kit.box(
        "concrete",
        1.7,
        0.2,
        0.5,
        dx,
        0.08,
        d / 2 + porch + 0.22,
        0xbab5a9,
      );
      posts(w, 0.3, tall ? 3.1 : top, d / 2 + porch - 0.1, trim, 5);
      rails(w - 0.1, 0.34, d / 2 + porch - 0.1, trim, 1.5, dx);
      if (tall) {
        balcony(w, 3.12, d / 2, porch, trim);
        posts(w, 3.2, top, d / 2 + porch - 0.1, trim, 5);
      }
      for (const u of dx ? [-w * 0.3, -w * 0.04] : [-w * 0.31, w * 0.31])
        win(s1.front, u, 1.85, 1, 1.25, o);
      for (const side of [s1.east, s1.west])
        for (const u of [-d * 0.26, d * 0.22]) win(side, u, 1.85, 0.95, 1.2, o);
      for (const u of [-w * 0.25, w * 0.25])
        win(s1.back, u, 1.85, 0.95, 1.2, o);
      if (tall) {
        for (const u of [-w * 0.3, 0, w * 0.3])
          win(s1.front, u, 4.5, u ? 0.95 : 0.9, u ? 1.2 : 1.8, {
            frame: trim,
            shutter: u ? shut : null,
          });
        for (const side of [s1.east, s1.west])
          for (const u of [-d * 0.26, d * 0.22])
            win(side, u, 4.45, 0.9, 1.1, o);
        for (const u of [-w * 0.25, w * 0.25])
          win(s1.back, u, 4.45, 0.9, 1.1, { frame: trim });
      }
      pots(dx ? -w * 0.42 : -w * 0.4, 0.35, d / 2 + 0.32, 3, 0.42);
      if (i % 3 === 0) tank(-w * 0.2, top + rise * 0.55, -d * 0.24);
      else {
        // A dish, aimed south over the water.
        const x = w * 0.3,
          y = top + rise * 0.5 + 0.55;
        kit.pole("metal", 0.03, 1, x, y - 0.3, -d * 0.1, 0x8a8d8a);
        kit.add(
          "trim",
          new T.SphereGeometry(0.42, 14, 5, 0, 2 * PI, 0, 0.9).scale(1, 0.5, 1),
          x,
          y + 0.1,
          -d * 0.1,
          -2.2,
          0.4,
          0,
          0xd9d8d2,
        );
      }
    },
    shop(b, i) {
      const { w, d } = b,
        [wood, wall, trim, shut, tinted] = coats[(i * 5 + 3) % coats.length],
        s1 = sides(w, d),
        s2 = sides(w, d, 0.05);
      kit.box("plaster", w, 3.3, d, 0, 1.75, 0, wall);
      kit.box("concrete", w + 0.1, 0.55, d + 0.1, 0, 0.15, 0, 0xb9b4a8);
      kit.box(wood, w + 0.1, 2.8, d + 0.1, 0, 4.75, 0, wall);
      kit.box("trim", w + 0.24, 0.16, d + 0.24, 0, 3.38, 0, trim);
      const rise = (d + 0.6) * 0.24;
      const keep = kit.frame.clone();
      kit.frame.multiply(new T.Matrix4().makeRotationY(PI / 2));
      for (const s of [-1, 1])
        gable(wood, d + 0.1, rise, 6.15, s * (w / 2 - 0.02), 0.14, wall);
      kit.frame.copy(keep);
      roof(w + 0.1, d + 0.1, 6.15, rise, 0.7, "zinc", tinted, false);
      // The front room stands open to the street, shelves and all.
      const g = (w - 2.4) / 2;
      for (const s of [-1, 1]) {
        const x = s * (0.9 + g / 2);
        win(s1.front, x, 1.72, g - 0.25, 1.75, { frame: trim, lit: true });
        kit.box("timber", g, 0.6, 0.3, x, 0.5, d / 2 + 0.1, 0xc99a6c);
        for (let r = 0; r < 2; r++)
          for (let k = 0; k < g / 0.21; k++)
            kit.box(
              "trim",
              0.15,
              0.14 + rand() * 0.1,
              0.12,
              x - g / 2 + 0.16 + k * 0.21,
              0.88 + r * 0.04,
              d / 2 + 0.14 + r * 0.14 - 0.06,
              [0xd8342a, 0xf2b01e, 0x2a7fb8, 0x3f9a56, 0xf4f0e4, 0xe0217a][
                Math.floor(rand() * 6)
              ],
            );
      }
      door(0, 0.14, d / 2, 1.25, 2.3, shut, true);
      kit.box("checker", w, 0.12, 1.2, 0, 0.06, d / 2 + 0.6, 0xffffff);
      awning(w * 0.96, 3.02, d / 2 + 0.05, b.awning);
      sign(
        b.sign,
        0,
        3.72,
        d / 2 + 0.2,
        Math.min(w * 0.86, 7.4),
        0.78,
        0,
        b.awning,
        "#fff3cf",
      );
      for (const u of [-w * 0.32, 0, w * 0.32])
        win(s2.front, u, 5.1, 1, 1.35, { shutter: shut, frame: trim });
      for (const side of [s2.east, s2.west])
        for (const u of [-d * 0.24, d * 0.24])
          win(side, u, 4.8, 0.9, 1.2, { shutter: shut, frame: trim });
      for (const u of [-w * 0.3, 0, w * 0.3])
        win(s2.back, u, 4.8, 0.9, 1.2, { shutter: shut, frame: trim });
      for (const u of [-w * 0.27, w * 0.27])
        win(s1.back, u, 1.85, 1.3, 1.4, { frame: trim });
      for (const side of [s1.east, s1.west])
        win(side, d * 0.1, 1.85, 1.2, 1.4, { frame: trim });
      for (const s of [-1, 1]) pots(s * 1.05 - 0.05, 0.12, d / 2 + 0.55, 1);
      tank(w * 0.24, 6.3 + rise * 0.6, -d * 0.2);
      lantern(-0.95, 2.35, d / 2);
      lantern(0.95, 2.35, d / 2);
    },
    inn(b) {
      const { w, d } = b,
        s1 = sides(w, d),
        s2 = sides(w, d, 0.1);
      kit.box("plaster", w, 3.3, d, 0, 1.8, 0, 0xf4e6bd);
      kit.box("concrete", w + 0.12, 1, d + 0.12, 0, 0.4, 0, 0xd9d0c2);
      kit.box("siding", w + 0.2, 5.2, d + 0.2, 0, 6, 0, 0x4bb3a6);
      for (const y of [3.42, 6])
        kit.box("trim", w + 0.36, 0.22, d + 0.36, 0, y, 0, 0xf4f0e4);
      const rise = 3.4;
      for (const s of [-1, 1])
        gable("siding", w + 0.1, rise, 8.6, (s * d) / 2, 0.18, 0x4bb3a6);
      roof(w + 0.2, d + 0.2, 8.6, rise, 1.3, "shingle", 0xc4b49e);
      for (const f of [s1.front, s1.back])
        for (const u of [-w * 0.36, -w * 0.18, w * 0.18, w * 0.36])
          win(f, u, 1.95, 1.3, 1.6, { frame: 0xf4f0e4, lit: true });
      for (const y of [4.75, 7.35])
        for (const f of [s2.front, s2.back])
          for (const u of [-w * 0.36, -w * 0.13, w * 0.13, w * 0.36])
            win(f, u, y, 0.95, 1.25, { shutter: 0x1f6d66 });
      for (const y of [1.95, 4.75, 7.35])
        for (const side of [s2.east, s2.west])
          for (const u of [-d * 0.28, 0, d * 0.28])
            win(side, u, y, 0.95, 1.25, { shutter: 0x1f6d66 });
      win(s2.front, 0, 9.7, 1.1, 0.8, {});
      door(0, 0.14, d / 2, 1.6, 2.4, 0x4d3626, true);
      balcony(w * 0.94, 3.56, d / 2 + 0.1, 1.2, 0xf4f0e4);
      balcony(w * 0.94, 6.14, d / 2 + 0.1, 1.2, 0xf4f0e4);
      // The lake side gets balconies as well.
      const keep = kit.frame.clone();
      kit.frame.multiply(new T.Matrix4().makeRotationY(PI));
      balcony(w * 0.94, 3.56, d / 2 + 0.1, 1.2, 0xf4f0e4);
      balcony(w * 0.94, 6.14, d / 2 + 0.1, 1.2, 0xf4f0e4);
      sign(b.sign, 0, 3.05, d / 2 + 0.12, 5, 0.46, 0, "#1f6d66", "#fff3cf");
      kit.frame.copy(keep);
      sign(b.sign, 0, 2.95, d / 2 + 0.12, 4.4, 0.42, 0, "#1f6d66", "#fff3cf");
      chimney(w * 0.28, 9.8, -d * 0.2, 3.2);
      for (const s of [-1, 1]) lantern(s * 1.2, 2.3, d / 2);
    },
    hall(b) {
      const { w, d } = b,
        s = sides(w, d);
      kit.box("plaster", w, 6.8, d, 0, 3.5, 0, 0xf6d98a);
      kit.box("concrete", w + 0.14, 1.1, d + 0.14, 0, 0.45, 0, 0xd9d0c2);
      kit.box("concrete", w + 0.4, 0.22, d + 0.4, 0, 6.9, 0, 0xe2dacb);
      for (const x of [-1, 1])
        for (const z of [-1, 1])
          for (let y = 0; y < 11; y++)
            kit.box(
              "concrete",
              y % 2 ? 0.75 : 0.5,
              0.5,
              y % 2 ? 0.5 : 0.75,
              x * (w / 2 - 0.2),
              1.3 + y * 0.52,
              z * (d / 2 - 0.2),
              0xd6cebf,
            );
      roof(w + 0.2, d + 0.2, 7, 3.6, 0.7, "slate", 0xb9c0c6, false);
      const keep = kit.frame.clone();
      kit.frame.multiply(new T.Matrix4().makeRotationY(PI / 2));
      for (const q of [-1, 1])
        gable("plaster", d, 3.6, 7, (q * w) / 2, 0.16, 0xf6d98a);
      kit.frame.copy(keep);
      for (const u of [-w * 0.36, -w * 0.19, w * 0.19, w * 0.36]) {
        win(s.front, u, 2.1, 1.05, 1.7, {});
        win(s.front, u, 5.1, 1.05, 1.8, { shutter: 0x2f7450 });
        win(s.back, u, 5.1, 1.05, 1.6, {});
      }
      win(s.front, 0, 5.2, 1.3, 2, { shutter: 0x2f7450 });
      for (const q of [s.east, s.west])
        for (const u of [-d * 0.25, d * 0.25])
          for (const y of [2.1, 5.1]) win(q, u, y, 1, 1.6, {});
      door(0, 0.3, d / 2, 1.8, 2.7, 0x2f7450, true);
      for (const q of [-1, 1])
        kit.pole(
          "concrete",
          0.16,
          3.1,
          q * 1.4,
          1.7,
          d / 2 + 1,
          0xe4ddd0,
          0,
          0,
          0.14,
          14,
        );
      kit.box("concrete", 3.5, 0.25, 1.5, 0, 3.35, d / 2 + 0.72, 0xe4ddd0);
      kit.box("concrete", 3.6, 0.3, 1.8, 0, 0.05, d / 2 + 0.8, 0xd6cebf);
      sign(
        "Town Hall",
        0,
        3.36,
        d / 2 + 1.49,
        2.4,
        0.2,
        0,
        "#cfc6b6",
        "#3a342c",
      );
      // Clock turret.
      kit.box("plaster", 2.1, 3, 2.1, 0, 11, 0, 0xf6d98a);
      kit.box("concrete", 2.4, 0.18, 2.4, 0, 12.5, 0, 0xe2dacb);
      kit.add(
        "zinc",
        new T.ConeGeometry(1.9, 2.6, 4, 1),
        0,
        13.9,
        0,
        0,
        PI / 4,
        0,
        0xaab2b8,
      );
      kit.pole("metal", 0.03, 1.3, 0, 15.7, 0, 0xb79a5a);
      for (const a of [0, PI / 2, PI, -PI / 2])
        signs.push({
          frame: kit.frame.clone(),
          clock: true,
          x: Math.sin(a) * 1.07,
          y: 11.3,
          z: Math.cos(a) * 1.07,
          w: 1.4,
          h: 1.4,
          a,
        });
    },
    civic(b, i) {
      const { w, d } = b,
        s = sides(w, d),
        wall =
          b.key === "clinic"
            ? 0xeef3ee
            : b.key === "school"
              ? 0xf2c25a
              : 0x9ed39c;
      const high =
        b.key === "clinic"
          ? 0x62b3d8
          : b.key === "school"
            ? 0xf4f0e4
            : 0xf6f3e8;
      kit.box("plaster", w, 3.6, d, 0, 2, 0, wall);
      kit.box("concrete", w + 0.14, 1.2, d + 0.14, 0, 0.5, 0, 0xddd4c6);
      kit.box("siding", w + 0.16, 2.3, d + 0.16, 0, 4.95, 0, high);
      const rise = 2.6;
      for (const q of [-1, 1])
        gable("siding", w + 0.1, rise, 6.1, (q * d) / 2, 0.16, high);
      roof(
        w + 0.16,
        d + 0.16,
        6.1,
        rise,
        1,
        b.key === "clinic" ? "slate" : "shingle",
        0x9fb0ab,
      );
      const s2 = sides(w, d, 0.08);
      for (const u of [-w * 0.34, w * 0.34]) {
        win(s.front, u, 2.2, 1.7, 1.6, { lit: true });
        win(s2.front, u, 4.95, 1.3, 1.1, { shutter: 0x2a7f78 });
        win(s.back, u, 2.2, 1.3, 1.4, {});
      }
      win(s2.front, 0, 4.95, 1.3, 1.1, { shutter: 0x2a7f78 });
      win(s2.front, 0, 6.95, 1, 0.7, {});
      for (const q of [s.east, s.west])
        for (const u of [-d * 0.26, d * 0.26]) win(q, u, 2.2, 1.2, 1.4, {});
      door(0, 0.2, d / 2, 1.5, 2.3, 0x2a7f78, true);
      kit.box("zinc", 3, 0.08, 1.7, 0, 3.05, d / 2 + 0.8, 0xb9b0a2, 0.18);
      for (const q of [-1, 1])
        kit.box("trim", 0.14, 2.9, 0.14, q * 1.3, 1.5, d / 2 + 1.45, 0xf4f0e4);
      kit.box("concrete", 3, 0.25, 1.8, 0, 0.05, d / 2 + 0.85, 0xd6cebf);
      sign(
        b.sign,
        0,
        3.6,
        d / 2 + 0.12,
        Math.min(5, w * 0.62),
        0.46,
        0,
        b.key === "clinic" ? "#3c5a52" : "#2f7450",
        "#f3ead6",
      );
      if (b.key === "clinic")
        for (const v of [
          [0.7, 0.22],
          [0.22, 0.7],
        ])
          kit.box("trim", v[0], v[1], 0.06, 0, 4.0, d / 2 + 0.16, 0x9a2f2f);
      tank(w * 0.27, 7.4, -d * 0.2);
    },
    school(b) {
      build.civic({ ...b, key: "school" }, 0);
      const { w, d } = b;
      kit.box("trim", 1.5, 1.4, 1.5, 0, 9.7, 0, 0xf4f0e4);
      kit.add(
        "zinc",
        new T.ConeGeometry(1.35, 1.5, 4, 1),
        0,
        11.1,
        0,
        0,
        PI / 4,
        0,
        0x8a5445,
      );
      kit.ball("metal", 0.28, 0, 9.7, 0.78, 0xb79a5a);
      const s = sides(w, d);
      for (const u of [-w * 0.17, w * 0.17])
        win(s.front, u, 2.2, 1.7, 1.6, { lit: true });
    },
    cinema(b) {
      const { w, d } = b,
        s = sides(w, d);
      kit.box("plaster", w, 6.6, d, 0, 3.4, 0, 0xec7d6c);
      kit.box("concrete", w + 0.14, 1, d + 0.14, 0, 0.4, 0, 0xcfc5b6);
      kit.box("plaster", w * 0.62, 2, 0.5, 0, 7.5, d / 2 - 0.2, 0xec7d6c);
      kit.box("concrete", w * 0.66, 0.2, 0.7, 0, 8.55, d / 2 - 0.2, 0xe2dacb);
      kit.box("concrete", w + 0.4, 0.22, d + 0.4, 0, 6.7, 0, 0xe2dacb);
      roof(w + 0.1, d + 0.1, 6.8, 2.2, 0.5, "slate", 0xb5bbc0, false);
      const keep = kit.frame.clone();
      kit.frame.multiply(new T.Matrix4().makeRotationY(PI / 2));
      for (const q of [-1, 1])
        gable("plaster", d, 2.2, 6.8, (q * w) / 2, 0.16, 0xec7d6c);
      kit.frame.copy(keep);
      kit.box("trim", 7, 0.5, 1.9, 0, 3.45, d / 2 + 0.95, 0x3b2a26);
      for (let i = 0; i < 24; i++)
        kit.ball("lamp", 0.055, -3.4 + i * 0.295, 3.22, d / 2 + 1.92, 0xffe2a8);
      sign(
        "Alpenglow Cinema",
        0,
        5.1,
        d / 2 + 0.12,
        5.6,
        0.8,
        0,
        "#b3202c",
        "#f5dfae",
      );
      sign(
        "TONIGHT  ·  THE LAST FERRY",
        0,
        3.47,
        d / 2 + 1.92,
        6.4,
        0.34,
        0,
        "#f2ead6",
        "#26201c",
      );
      for (const q of [-1, 1]) {
        door(q * 1.05, 0.12, d / 2, 1.6, 2.5, 0x5a2a26, true);
        win(s.front, q * 3.9, 1.75, 1.2, 1.9, { frame: 0x5a3a2c, lit: true });
        win(s.front, q * 4.3, 5, 0.8, 1.2, {});
      }
      for (const q of [s.east, s.west])
        for (const u of [-d * 0.3, d * 0.3]) win(q, u, 4.2, 0.9, 1.3, {});
    },
    barn(b, i) {
      const { w, d } = b,
        s = sides(w, d),
        tall = b.key === "barn" ? 4.6 : 3.7,
        c = {
          barn: 0xb5483c,
          gym: 0x62b3d8,
          workshop: 0xf2b84a,
          boathouse: 0x2f8f94,
        }[b.key];
      kit.box("concrete", w + 0.2, 1.5, d + 0.2, 0, 0.35, 0, 0xd4cabb);
      kit.box("siding", w, tall, d, 0, tall / 2 + 0.3, 0, c);
      const front = b.key === "boathouse" || b.key === "barn" ? true : false,
        rise = (front ? w : d) * 0.25,
        top = tall + 0.3;
      if (front)
        for (const q of [-1, 1])
          gable("siding", w, rise, top, (q * d) / 2, 0.16, c);
      else {
        const keep = kit.frame.clone();
        kit.frame.multiply(new T.Matrix4().makeRotationY(PI / 2));
        for (const q of [-1, 1])
          gable("siding", d, rise, top, (q * w) / 2, 0.16, c);
        kit.frame.copy(keep);
      }
      roof(
        w,
        d,
        top,
        rise,
        0.9,
        b.key === "gym" ? "slate" : "shingle",
        0xbdb09c,
        front,
      );
      for (const x of [-1, 1])
        for (const z of [-1, 1])
          kit.box(
            "trim",
            0.2,
            tall,
            0.2,
            x * (w / 2),
            tall / 2 + 0.3,
            z * (d / 2),
            0xf4f0e4,
          );
      const dw = b.key === "gym" ? 2 : 3;
      kit.box("beam", dw + 0.4, 3.1, 0.14, 0, 1.6, d / 2 + 0.04, 0x8f6f52);
      for (const q of [-1, 1]) {
        kit.box(
          "timber",
          dw / 2 - 0.04,
          2.85,
          0.1,
          (q * dw) / 4,
          1.5,
          d / 2 + 0.12,
          0xc09a72,
        );
        kit.box(
          "beam",
          0.14,
          Math.hypot(dw / 2, 2.6),
          0.05,
          (q * dw) / 4,
          1.5,
          d / 2 + 0.19,
          0x8f6f52,
          0,
          0,
          q * Math.atan2(dw / 2, 2.6),
        );
        for (const u of w > 12 ? [0.24, 0.39] : [0.33])
          win(s.front, q * w * u, 2.2, 1.15, 1.2, { lit: true });
      }
      for (const q of [s.east, s.west])
        for (const u of [-d * 0.25, d * 0.25]) win(q, u, 2.4, 1, 1, {});
      if (b.sign)
        sign(
          b.sign,
          0,
          3.5,
          d / 2 + 0.14,
          Math.min(w * 0.4, 4.6),
          0.44,
          0,
          "#2f3a36",
          "#efe3c6",
        );
      lantern(dw / 2 + 0.5, 2.6, d / 2);
    },
    cabin(b) {
      const { w, d } = b,
        s = sides(w, d);
      kit.box("concrete", w + 0.2, 1.3, d + 0.2, 0, 0.2, 0, 0xd4cabb);
      for (let i = 0; i < 9; i++) {
        const y = 0.95 + i * 0.29;
        for (const q of [-1, 1]) {
          kit.pole(
            "beam",
            0.165,
            w + 0.6,
            0,
            y,
            q * (d / 2 - 0.1),
            0xc39a70,
            0,
            PI / 2,
          );
          kit.pole(
            "beam",
            0.165,
            d + 0.6,
            q * (w / 2 - 0.1),
            y + 0.14,
            0,
            0xc39a70,
            PI / 2,
          );
        }
      }
      kit.box("beam", w - 0.3, 2.7, d - 0.3, 0, 2.1, 0, 0xb58c64);
      for (const q of [-1, 1])
        gable("timber", w, 2.5, 3.5, q * (d / 2 - 0.1), 0.2, 0xa57f5a);
      roof(w, d, 3.5, 2.5, 1.2, "shingle", 0xa99c88);
      door(0, 0.5, d / 2 + 0.05, 1.1, 2.1, 0x3c4a3a, true);
      const f = sides(w, d, 0.06);
      for (const q of [-1, 1])
        win(f.front, q * 2.5, 2, 1.1, 1.1, { shutter: 0x53684f });
      for (const q of [f.east, f.west]) win(q, 0, 2, 1.1, 1.1, {});
      kit.box("concrete", 2, 0.3, 1.2, 0, 0.2, d / 2 + 0.6, 0xd9d3c8);
      if (b.sign)
        sign(
          b.sign,
          0,
          3.6,
          d / 2 + 0.06,
          Math.min(2.8, b.sign.length * 0.26),
          0.36,
          0,
          "#33402f",
          "#efe3c6",
        );
      chimney(-w * 0.28, 3.2, 0, 3.2);
      lantern(0.9, 2.3, d / 2);
    },
    church(b) {
      const { w, d } = b,
        s = sides(w, d);
      const white = 0xf2ede0;
      kit.box("plaster", w, 6.4, d, 0, 3.3, 0, white);
      kit.box("concrete", w + 0.16, 1.2, d + 0.16, 0, 0.4, 0, 0xcfc6b8);
      for (const q of [-1, 1])
        gable("plaster", w, 6, 6.5, (q * d) / 2, 0.2, white);
      roof(w, d, 6.5, 6, 0.5, "slate", 0xa9b1b7);
      for (const q of [-1, 1])
        for (let i = 0; i < 4; i++)
          kit.box(
            "concrete",
            0.7,
            4.8,
            0.7,
            q * (w / 2 + 0.25),
            2.4,
            -d * 0.4 + i * d * 0.267,
            0xd8cfc0,
          );
      // Tower to the west of the door, slim shingled spire.
      const tx = -w / 2 - 1.1,
        tz = d / 2 - 2.6;
      kit.box("plaster", 4, 14.5, 4, tx, 7.2, tz, white);
      kit.box("concrete", 4.16, 1.6, 4.16, tx, 0.5, tz, 0xcfc6b8);
      for (const y of [6.2, 10.4, 14.4])
        kit.box("concrete", 4.3, 0.2, 4.3, tx, y, tz, 0xd8cfc0);
      kit.add(
        "zinc",
        new T.ConeGeometry(3.2, 1.6, 4, 1),
        tx,
        15.2,
        tz,
        0,
        PI / 4,
        0,
        0xa09382,
      );
      kit.add(
        "zinc",
        new T.ConeGeometry(1.9, 10, 8, 1),
        tx,
        19.8,
        tz,
        0,
        PI / 8,
        0,
        0xa09382,
      );
      kit.ball("metal", 0.24, tx, 24.9, tz, 0xc8a750);
      kit.box("metal", 0.08, 1.4, 0.08, tx, 25.7, tz, 0xc8a750);
      kit.box("metal", 0.75, 0.08, 0.08, tx, 25.9, tz, 0xc8a750);
      const arch = (side, u, y, ww, hh) => {
        win(side, u, y, ww, hh, { frame: 0xd8cfc0 });
        side(u, y + hh / 2, (k, x, yy, z, a) => {
          k.add(
            "glass",
            new T.CircleGeometry(ww / 2, 14, 0, PI),
            x + Math.sin(a) * 0.05,
            yy,
            z + Math.cos(a) * 0.05,
            0,
            a,
            0,
          );
          k.add(
            "concrete",
            new T.TorusGeometry(ww / 2 + 0.05, 0.08, 5, 14, PI),
            x,
            yy,
            z,
            0,
            a,
            0,
            0xd8cfc0,
          );
        });
      };
      for (const q of [s.east, s.west])
        for (let i = 0; i < 3; i++)
          arch(
            q,
            (-d * 0.267 + i * d * 0.267) * (q === s.east ? 1 : -1),
            3.7,
            1,
            2.8,
          );
      arch(s.front, 0, 6.9, 1.3, 1.9);
      const tower = (a) => (u, y, f) =>
        f(
          kit,
          tx + Math.sin(a) * 2.03 + Math.cos(a) * u,
          y,
          tz + Math.cos(a) * 2.03 - Math.sin(a) * u,
          a,
        );
      for (const a of [0, PI / 2, PI, -PI / 2]) {
        arch(tower(a), 0, 12, 1.1, 1.7);
        signs.push({
          frame: kit.frame.clone(),
          clock: true,
          x: tx + Math.sin(a) * 2.05,
          y: 8.4,
          z: tz + Math.cos(a) * 2.05,
          w: 2,
          h: 2,
          a,
        });
      }
      door(0, 0.2, d / 2, 2, 2.9, 0x4b3626, false);
      kit.add(
        "concrete",
        new T.TorusGeometry(1.15, 0.14, 6, 16, PI),
        0,
        3.15,
        d / 2 + 0.05,
        0,
        0,
        0,
        0xd8cfc0,
      );
      kit.box("concrete", 3.4, 0.3, 1.8, 0, 0.05, d / 2 + 0.85, 0xd6cebf);
    },
  };
  [...blocks, ...cabins].forEach((b, i) => {
    kit.place(b.x, b.y + 0.02, b.z, b.a);
    // Footing down into the slope.
    kit.box("concrete", b.w + 0.24, 2.4, b.d + 0.24, 0, -0.85, 0, 0xcfc6b8);
    build[b.kind](b, i);
  });
  const root = kit.build(materials);
  scene.add(root);
  // Signs and clocks carry their own artwork.
  const hands = [];
  for (const q of signs) {
    const group = new T.Group();
    group.applyMatrix4(q.frame);
    const map = q.clock
      ? paint(256, 256, (g) => {
          g.fillStyle = "#f4efe2";
          g.beginPath();
          g.arc(128, 128, 122, 0, 7);
          g.fill();
          g.lineWidth = 9;
          g.strokeStyle = "#2d2a26";
          g.stroke();
          for (let h = 0; h < 12; h++) {
            g.save();
            g.translate(128, 128);
            g.rotate((h * PI) / 6);
            g.fillStyle = "#2d2a26";
            g.fillRect(-4, -106, h % 3 ? 6 : 10, 24);
            g.restore();
          }
        })
      : paint(1024, Math.round((1024 * q.h) / q.w), (g, w, h) => {
          g.fillStyle = q.bg;
          g.fillRect(0, 0, w, h);
          for (let k = 0; k < 60; k++) {
            g.fillStyle = `rgba(${k % 2 ? "255,240,210" : "0,0,0"},.035)`;
            g.fillRect(0, Math.random() * h, w, 1 + Math.random() * 3);
          }
          g.fillStyle = q.ink;
          g.font = `800 ${h * 0.6}px "Overpass Variable", sans-serif`;
          g.shadowColor = "rgba(0,0,0,.45)";
          g.shadowOffsetX = g.shadowOffsetY = h * 0.035;
          g.textAlign = "center";
          g.textBaseline = "middle";
          g.letterSpacing = h * 0.03 + "px";
          g.fillText(q.text, w / 2, h * 0.53, w * 0.9);
        });
    const face = new T.Mesh(
      q.clock
        ? new T.CircleGeometry(q.w / 2, 40)
        : new T.PlaneGeometry(q.w, q.h),
      new T.MeshStandardMaterial({
        map,
        roughness: 0.7,
        emissive: 0xffffff,
        emissiveMap: map,
        emissiveIntensity: 0,
      }),
    );
    face.position.set(q.x, q.y, q.z);
    face.rotation.y = q.a;
    face.receiveShadow = true;
    group.add(face);
    if (q.clock)
      for (const [l, w, z] of [
        [0.52, 0.09, 0.02],
        [0.78, 0.055, 0.03],
      ]) {
        const g = new T.PlaneGeometry(w * q.w * 0.6, l * q.w * 0.5).translate(
            0,
            l * q.w * 0.2,
            0,
          ),
          hand = new T.Mesh(g, new T.MeshStandardMaterial({ color: 0x24211d }));
        hand.position.z = z;
        face.add(hand);
        hands.push([hand, l > 0.6]);
      }
    scene.add(group);
    q.face = face;
  }
  return {
    root,
    update(time, night) {
      materials.glass.emissiveIntensity = night * 0.85;
      materials.lamp.emissiveIntensity = night * 3.2;
      for (const q of signs)
        q.face.material.emissiveIntensity = night * (q.clock ? 0.5 : 0.35);
      for (const [h, minute] of hands)
        h.rotation.z = -(
          ((minute ? time % 60 : (time % 720) / 12) / 60) *
          PI *
          2
        );
    },
  };
}
