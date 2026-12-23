import * as T from "three";
import { Kit, slab, prism } from "./kit.js";
import { surface, paint } from "./assets.js";
import { blocks, cabins } from "./town.js";
import { random } from "./nature.js";
import { weathered } from "./weather.js";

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
const walls = [0xf3e9d6, 0xe9dcc3, 0xf1eee6, 0xe3cfae, 0xd9d6c6, 0xe8d3bd],
  boards = [0xc79a6c, 0x9d7450, 0xb58457, 0x86654a, 0xa98a68],
  shutters = [0x53684f, 0x7b3a31, 0x3f5a69, 0x6b5638, 0x4f5d63],
  blooms = [0xb3202c, 0xc9405f, 0xd9d2cb, 0xb84a86, 0xd2702c];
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
      put("stone", w + 0.34, 0.09, 0.26, 0, -h / 2 - 0.11, 0.08, 0xd8d2c6);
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
      if (o.box != null) {
        put("beam", w + 0.2, 0.2, 0.24, 0, -h / 2 - 0.17, 0.22, 0xb79a78);
        const s = Math.sin(a),
          c = Math.cos(a);
        for (let i = 0; i < (w + 0.1) / 0.12; i++) {
          const dx = -w / 2 + i * 0.12 + rand() * 0.04,
            dz = 0.22 + (rand() - 0.5) * 0.18;
          k.ball(
            "leaf",
            0.07 + rand() * 0.04,
            x + dx * c + dz * s,
            yy - h / 2 - 0.03 - rand() * 0.12 + (rand() < 0.3 ? -0.1 : 0),
            z - dx * s + dz * c,
            rand() < 0.45 ? 0x4a6b2e : o.box,
            0,
          );
        }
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
    const half = (front ? w : d) / 2,
      len = (front ? d : w) + over * 2.2,
      a = Math.atan2(rise, half),
      ext = over / Math.cos(a),
      run = Math.hypot(half, rise) + ext;
    for (const s of [-1, 1]) {
      // Tiles run up the slope.
      const g = new T.BoxGeometry(run, 0.13, len),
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
      slope("beam", slab(run - 0.06, 0.1, len - 0.12), -0.12, 0xc4a27c);
      for (const e of [-1, 1])
        slope(
          "beam",
          slab(run, 0.26, 0.07).translate(0, 0, (e * len) / 2),
          -0.05,
          0x9f7d5b,
        );
    }
    const ridge = y + rise + 0.2;
    front
      ? kit.box(mat, 0.34, 0.1, len, 0, ridge, 0, color)
      : kit.box(mat, len, 0.1, 0.34, 0, ridge, 0, color);
  }
  function chimney(x, y, z, h) {
    kit.box("stone", 0.7, h, 0.7, x, y + h / 2, z, 0xe0d8cc);
    kit.box("stone", 0.88, 0.12, 0.88, x, y + h, z, 0xc8c0b4);
    kit.box("beam", 0.5, 0.08, 0.5, x, y + h + 0.24, z, 0x777777);
  }
  function balcony(w, y, z, depth, color, bloom) {
    kit.box("timber", w, 0.13, depth, 0, y, z + depth / 2, color);
    kit.box("beam", w + 0.06, 0.12, 0.12, 0, y + 1, z + depth, 0xa98866);
    for (let i = 0; i <= w / 0.2; i++)
      kit.box(
        "timber",
        0.13,
        0.86,
        0.03,
        -w / 2 + 0.06 + i * ((w - 0.12) / Math.floor(w / 0.2)),
        y + 0.5,
        z + depth,
        color,
      );
    for (const s of [-1, 1]) {
      kit.box(
        "timber",
        0.04,
        0.86,
        depth,
        s * (w / 2 - 0.02),
        y + 0.5,
        z + depth / 2,
        color,
      );
      kit.box(
        "beam",
        0.12,
        0.12,
        depth,
        s * (w / 2),
        y + 1,
        z + depth / 2,
        0xa98866,
      );
      kit.box(
        "beam",
        0.12,
        0.9,
        0.12,
        s * w * 0.4,
        y - 0.42,
        z + 0.42,
        0xa98866,
        0.85,
      );
    }
    kit.box(
      "beam",
      w * 0.84,
      0.18,
      0.2,
      0,
      y + 0.95,
      z + depth + 0.13,
      0xa07f5e,
    );
    flowers(0, y + 1.03, z + depth + 0.15, w * 0.82, bloom);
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
      kit.box("cloth", w / n, 0.03, 1.5, x, y, z + 0.68, c, 0.38);
      kit.box("cloth", w / n, 0.24, 0.02, x, y - 0.39, z + 1.38, c);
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
        wall = walls[i % walls.length],
        wood = boards[(i * 3) % boards.length],
        shut = shutters[(i * 2) % shutters.length],
        bloom = blooms[i % blooms.length],
        stoneBase = i % 3 === 1,
        front = i % 5 !== 3,
        roofing = [
          ["shingle", 0xd8cdbd],
          ["slate", 0xc9ced2],
          ["shingle", 0xb9a68f],
          ["tile", 0xc29a86],
        ][i % 4];
      const s1 = sides(w, d),
        s2 = sides(w, d, 0.09);
      kit.box(
        stoneBase ? "stone" : "plaster",
        w,
        2.8,
        d,
        0,
        1.75,
        0,
        stoneBase ? 0xe6ddd0 : wall,
      );
      const top = tall ? 5.75 : 3.15;
      if (tall) {
        kit.box("timber", w + 0.18, 2.6, d + 0.18, 0, 4.45, 0, wood);
        for (const x of [-1, 1])
          for (const z of [-1, 1])
            kit.box(
              "beam",
              0.22,
              2.6,
              0.22,
              x * (w / 2 + 0.06),
              4.45,
              z * (d / 2 + 0.06),
              0xa78663,
            );
        kit.box("beam", w + 0.34, 0.2, d + 0.34, 0, 3.2, 0, 0xa78663);
      }
      const rise = (front ? w : d) * (0.29 + (i % 3) * 0.035),
        gw = (front ? w : d) + 0.1;
      if (front)
        for (const s of [-1, 1])
          gable("timber", gw, rise, top, s * (d / 2), 0.16, wood);
      else {
        const keep = kit.frame.clone();
        kit.frame.multiply(new T.Matrix4().makeRotationY(PI / 2));
        for (const s of [-1, 1])
          gable("timber", gw, rise, top, s * (w / 2), 0.16, wood);
        kit.frame.copy(keep);
      }
      roof(w + 0.2, d + 0.2, top, rise, 1.05, ...roofing, front);
      if (front)
        win(s2.front, 0, top + rise * 0.36, 0.8, 0.8, { frame: 0xe9e0cf });
      const dx = i % 2 ? w * 0.22 : 0;
      door(
        dx,
        0.36,
        d / 2,
        1.05,
        2.15,
        [0x55422f, 0x3e5648, 0x6f3029, 0x39495a][i % 4],
        i % 2,
      );
      lantern(dx + 0.95, 2.2, d / 2);
      kit.box("stone", 1.8, 0.2, 1, dx, 0.12, d / 2 + 0.55, 0xd9d3c8);
      kit.box("stone", 2.1, 0.2, 1.5, dx, -0.03, d / 2 + 0.75, 0xd9d3c8);
      const o = { shutter: shut, box: bloom };
      for (const u of dx ? [-w * 0.3, -w * 0.05] : [-w * 0.32, w * 0.32])
        win(s1.front, u, 1.85, 1, 1.25, o);
      for (const side of [s1.east, s1.west])
        for (const u of [-d * 0.26, d * 0.22])
          win(side, u, 1.85, 0.95, 1.2, { shutter: shut });
      win(s1.back, -w * 0.25, 1.85, 0.95, 1.2, {});
      win(s1.back, w * 0.25, 1.85, 0.95, 1.2, {});
      if (tall) {
        for (const u of [-w * 0.3, 0, w * 0.3])
          win(s2.front, u, 4.55, u ? 0.95 : 0.9, u ? 1.2 : 1.9, {
            shutter: u ? shut : null,
          });
        for (const side of [s2.east, s2.west])
          for (const u of [-d * 0.26, d * 0.22])
            win(side, u, 4.5, 0.9, 1.1, { box: i % 2 ? bloom : null });
        for (const u of [-w * 0.25, w * 0.25])
          win(s2.back, u, 4.5, 0.9, 1.1, {});
        balcony(w * 0.92, 3.36, d / 2 + 0.09, 1.15, wood, bloom);
      }
      chimney(w * 0.24, top + rise * 0.25, -d * 0.18, rise * 0.75 + 0.9);
      // Woodpile and shrubs, because someone lives here.
      const wx = -w / 2 - 0.35;
      for (let r = 0; r < 5; r++)
        for (let n = 0; n < 9 - (r % 2); n++)
          kit.add(
            "beam",
            new T.CylinderGeometry(0.1, 0.1, 0.55, 7),
            wx,
            0.12 + r * 0.18,
            -d * 0.4 + n * 0.21 + (r % 2) * 0.1,
            0,
            0,
            PI / 2,
            [0xd9b88f, 0xc7a076, 0xb58f68][(r + n) % 3],
          );
      if (b.garden)
        for (let n = 0; n < 9; n++) {
          const x = (rand() - 0.5) * w * 1.1;
          if (Math.abs(x - dx) < 1.2) continue;
          const z = d / 2 + 0.55 + rand() * 0.35,
            r = 0.26 + rand() * 0.2;
          for (let k = 0; k < 5; k++)
            kit.ball(
              "leaf",
              r * (0.6 + rand() * 0.4),
              x + (rand() - 0.5) * r,
              r * 0.6 + rand() * r * 0.7,
              z + (rand() - 0.5) * r,
              [0x4b6a30, 0x5d7a38, 0x3f5c2c][k % 3],
              1,
            );
          flowers(x, r * 1.25, z, r, blooms[n % 5]);
        }
    },
    shop(b, i) {
      const { w, d } = b,
        wall = walls[(i * 2 + 1) % walls.length],
        wood = boards[(i + 1) % boards.length],
        s1 = sides(w, d);
      kit.box("plaster", w, 3.2, d, 0, 1.75, 0, wall);
      kit.box("stone", w + 0.1, 0.8, d + 0.1, 0, 0.3, 0, 0xddd4c6);
      const half = i % 2;
      kit.box(
        half ? "timber" : "plaster",
        w + 0.14,
        2.7,
        d + 0.14,
        0,
        4.65,
        0,
        half ? wood : wall,
      );
      kit.box("beam", w + 0.3, 0.22, d + 0.3, 0, 3.3, 0, 0x9d7d5c);
      if (!half)
        // Exposed framing on the plaster storeys.
        for (let k = 0; k <= 4; k++)
          for (const z of [-1, 1])
            kit.box(
              "beam",
              0.2,
              2.6,
              0.12,
              (k / 4 - 0.5) * w,
              4.65,
              z * (d / 2 + 0.08),
              0x9d7d5c,
            );
      const rise = w * 0.36,
        s2 = sides(w, d, 0.07);
      for (const s of [-1, 1])
        gable(
          half ? "timber" : "plaster",
          w + 0.1,
          rise,
          6,
          (s * d) / 2,
          0.16,
          half ? wood : wall,
        );
      roof(
        w + 0.14,
        d + 0.14,
        6,
        rise,
        0.8,
        ...[
          ["shingle", 0xcabda9],
          ["slate", 0xc2c8cc],
          ["tile", 0xbd9480],
        ][i % 3],
      );
      win(s2.front, 0, 6 + rise * 0.38, 0.9, 0.95, {});
      const g = (w - 2.6) / 2;
      for (const s of [-1, 1]) {
        const x = s * (0.95 + g / 2);
        win(s1.front, x, 1.72, g - 0.25, 1.75, { frame: 0x3d342b, lit: true });
        kit.box("timber", g, 0.65, 0.16, x, 0.45, d / 2 + 0.03, 0xa9845f);
      }
      door(0, 0.14, d / 2, 1.25, 2.3, 0x45382c, true);
      awning(w * 0.92, 3.05, d / 2 + 0.05, b.awning);
      sign(
        b.sign,
        0,
        3.62,
        d / 2 + 0.2,
        Math.min(w * 0.7, 6),
        0.5,
        0,
        "#2d2a26",
        "#f0e4c8",
      );
      for (const u of [-w * 0.3, 0, w * 0.3])
        win(s2.front, u, 4.75, 0.95, 1.3, {
          shutter: shutters[i % 5],
          box: blooms[(i + 2) % 5],
        });
      for (const side of [s2.east, s2.west])
        for (const u of [-d * 0.24, d * 0.24]) win(side, u, 4.7, 0.9, 1.2, {});
      for (const u of [-w * 0.3, 0, w * 0.3])
        win(s2.back, u, 4.7, 0.9, 1.2, {
          shutter: shutters[i % 5],
          box: blooms[(i + 1) % 5],
        });
      for (const u of [-w * 0.27, w * 0.27])
        win(s1.back, u, 1.85, 1.3, 1.4, {});
      for (const side of [s1.east, s1.west])
        win(side, d * 0.1, 1.85, 1.2, 1.4, {});
      chimney(-w * 0.26, 6.8, -d * 0.2, rise * 0.7 + 0.8);
      // Planters flank the door.
      for (const s of [-1, 1]) {
        kit.pole(
          "stone",
          0.22,
          0.45,
          s * 1.05,
          0.3,
          d / 2 + 0.5,
          0xc9bda8,
          0,
          0,
          0.3,
        );
        for (let k = 0; k < 6; k++)
          kit.ball(
            "leaf",
            0.17,
            s * 1.05 + (rand() - 0.5) * 0.3,
            0.62 + rand() * 0.35,
            d / 2 + 0.5 + (rand() - 0.5) * 0.3,
            [0x4b6a30, 0x5d7a38][k % 2],
            1,
          );
      }
      lantern(-0.95, 2.35, d / 2);
      lantern(0.95, 2.35, d / 2);
    },
    inn(b) {
      const { w, d } = b,
        s1 = sides(w, d),
        s2 = sides(w, d, 0.1);
      kit.box("plaster", w, 3.3, d, 0, 1.8, 0, 0xf0e3ca);
      kit.box("stone", w + 0.12, 1, d + 0.12, 0, 0.4, 0, 0xd9d0c2);
      kit.box("timber", w + 0.2, 5.2, d + 0.2, 0, 6, 0, 0xa87b52);
      for (const y of [3.42, 6])
        kit.box("beam", w + 0.36, 0.22, d + 0.36, 0, y, 0, 0x8f6f50);
      const rise = 4.3;
      for (const s of [-1, 1])
        gable("timber", w + 0.1, rise, 8.6, (s * d) / 2, 0.18, 0xa87b52);
      roof(w + 0.2, d + 0.2, 8.6, rise, 1.3, "shingle", 0xc4b49e);
      for (const f of [s1.front, s1.back])
        for (const u of [-w * 0.36, -w * 0.18, w * 0.18, w * 0.36])
          win(f, u, 1.95, 1.3, 1.6, { frame: 0x3d342b, lit: true });
      for (const y of [4.75, 7.35])
        for (const f of [s2.front, s2.back])
          for (const u of [-w * 0.36, -w * 0.13, w * 0.13, w * 0.36])
            win(f, u, y, 0.95, 1.25, { shutter: 0x53684f });
      for (const y of [1.95, 4.75, 7.35])
        for (const side of [s2.east, s2.west])
          for (const u of [-d * 0.28, 0, d * 0.28])
            win(side, u, y, 0.95, 1.25, { box: y > 4 ? 0xb3202c : null });
      win(s2.front, 0, 10.2, 1.1, 1.1, {});
      door(0, 0.14, d / 2, 1.6, 2.4, 0x4d3626, true);
      balcony(w * 0.94, 3.56, d / 2 + 0.1, 1.2, 0xa87b52, 0xb3202c);
      balcony(w * 0.94, 6.14, d / 2 + 0.1, 1.2, 0xa87b52, 0xc9405f);
      // The lake side gets balconies as well.
      const keep = kit.frame.clone();
      kit.frame.multiply(new T.Matrix4().makeRotationY(PI));
      balcony(w * 0.94, 3.56, d / 2 + 0.1, 1.2, 0xa87b52, 0xc9405f);
      balcony(w * 0.94, 6.14, d / 2 + 0.1, 1.2, 0xa87b52, 0xb3202c);
      sign(b.sign, 0, 3.05, d / 2 + 0.12, 5, 0.46, 0, "#38281d", "#f0dfb8");
      kit.frame.copy(keep);
      sign(b.sign, 0, 2.95, d / 2 + 0.12, 4.4, 0.42, 0, "#38281d", "#f0dfb8");
      chimney(w * 0.28, 9.8, -d * 0.2, 3.2);
      chimney(-w * 0.28, 9.8, d * 0.1, 3.2);
      for (const s of [-1, 1]) lantern(s * 1.2, 2.3, d / 2);
    },
    hall(b) {
      const { w, d } = b,
        s = sides(w, d);
      kit.box("plaster", w, 6.8, d, 0, 3.5, 0, 0xecd9b4);
      kit.box("stone", w + 0.14, 1.1, d + 0.14, 0, 0.45, 0, 0xd9d0c2);
      kit.box("stone", w + 0.4, 0.22, d + 0.4, 0, 6.9, 0, 0xe2dacb);
      for (const x of [-1, 1])
        for (const z of [-1, 1])
          for (let y = 0; y < 11; y++)
            kit.box(
              "stone",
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
        gable("plaster", d, 3.6, 7, (q * w) / 2, 0.16, 0xecd9b4);
      kit.frame.copy(keep);
      for (const u of [-w * 0.36, -w * 0.19, w * 0.19, w * 0.36]) {
        win(s.front, u, 2.1, 1.05, 1.7, {});
        win(s.front, u, 5.1, 1.05, 1.8, { box: 0xb3202c });
        win(s.back, u, 5.1, 1.05, 1.6, {});
      }
      win(s.front, 0, 5.2, 1.3, 2, { box: 0xb3202c });
      for (const q of [s.east, s.west])
        for (const u of [-d * 0.25, d * 0.25])
          for (const y of [2.1, 5.1]) win(q, u, y, 1, 1.6, {});
      door(0, 0.3, d / 2, 1.8, 2.7, 0x3d4b3f, true);
      for (const q of [-1, 1])
        kit.pole(
          "stone",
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
      kit.box("stone", 3.5, 0.25, 1.5, 0, 3.35, d / 2 + 0.72, 0xe4ddd0);
      kit.box("stone", 3.6, 0.3, 1.8, 0, 0.05, d / 2 + 0.8, 0xd6cebf);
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
      kit.box("plaster", 2.1, 3, 2.1, 0, 11, 0, 0xecd9b4);
      kit.box("stone", 2.4, 0.18, 2.4, 0, 12.5, 0, 0xe2dacb);
      kit.add(
        "slate",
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
        wall = b.key === "clinic" ? 0xeef0ea : 0xe5d3b0;
      kit.box("plaster", w, 3.6, d, 0, 2, 0, wall);
      kit.box("stone", w + 0.14, 1.2, d + 0.14, 0, 0.5, 0, 0xddd4c6);
      kit.box("timber", w + 0.16, 2.3, d + 0.16, 0, 4.95, 0, 0xb58a60);
      const rise = 3;
      for (const q of [-1, 1])
        gable("timber", w + 0.1, rise, 6.1, (q * d) / 2, 0.16, 0xb58a60);
      roof(
        w + 0.16,
        d + 0.16,
        6.1,
        rise,
        1,
        b.key === "clinic" ? "slate" : "shingle",
        0xc6cbcf,
      );
      const s2 = sides(w, d, 0.08);
      for (const u of [-w * 0.34, w * 0.34]) {
        win(s.front, u, 2.2, 1.7, 1.6, { lit: true });
        win(s2.front, u, 4.95, 1.3, 1.1, { box: 0xd9d2cb });
        win(s.back, u, 2.2, 1.3, 1.4, {});
      }
      win(s2.front, 0, 4.95, 1.3, 1.1, { box: 0xd9d2cb });
      win(s2.front, 0, 7.2, 1, 0.9, {});
      for (const q of [s.east, s.west])
        for (const u of [-d * 0.26, d * 0.26]) win(q, u, 2.2, 1.2, 1.4, {});
      door(0, 0.2, d / 2, 1.5, 2.3, 0x40566a, true);
      kit.box("shingle", 3, 0.12, 1.7, 0, 3.05, d / 2 + 0.8, 0xb9b0a2, 0.18);
      for (const q of [-1, 1])
        kit.box("beam", 0.14, 2.9, 0.14, q * 1.3, 1.5, d / 2 + 1.45, 0xa98866);
      kit.box("stone", 3, 0.25, 1.8, 0, 0.05, d / 2 + 0.85, 0xd6cebf);
      sign(
        b.sign,
        0,
        3.6,
        d / 2 + 0.12,
        Math.min(5, w * 0.62),
        0.46,
        0,
        b.key === "clinic" ? "#3c5a52" : "#4a3a2c",
        "#f3ead6",
      );
      if (b.key === "clinic")
        for (const v of [
          [0.7, 0.22],
          [0.22, 0.7],
        ])
          kit.box("trim", v[0], v[1], 0.06, 0, 4.0, d / 2 + 0.16, 0x9a2f2f);
      chimney(w * 0.27, 7, -d * 0.2, 2.4);
    },
    school(b) {
      build.civic({ ...b, key: "school" }, 0);
      const { w, d } = b;
      kit.box("beam", 1.5, 1.4, 1.5, 0, 9.7, 0, 0xc6a581);
      kit.add(
        "shingle",
        new T.ConeGeometry(1.35, 1.5, 4, 1),
        0,
        11.1,
        0,
        0,
        PI / 4,
        0,
        0xb9b0a2,
      );
      kit.ball("metal", 0.28, 0, 9.7, 0.78, 0xb79a5a);
      const s = sides(w, d);
      for (const u of [-w * 0.17, w * 0.17])
        win(s.front, u, 2.2, 1.7, 1.6, { lit: true });
    },
    cinema(b) {
      const { w, d } = b,
        s = sides(w, d);
      kit.box("plaster", w, 6.6, d, 0, 3.4, 0, 0xd9b99a);
      kit.box("stone", w + 0.14, 1, d + 0.14, 0, 0.4, 0, 0xcfc5b6);
      kit.box("plaster", w * 0.62, 2, 0.5, 0, 7.5, d / 2 - 0.2, 0xd9b99a);
      kit.box("stone", w * 0.66, 0.2, 0.7, 0, 8.55, d / 2 - 0.2, 0xe2dacb);
      kit.box("stone", w + 0.4, 0.22, d + 0.4, 0, 6.7, 0, 0xe2dacb);
      roof(w + 0.1, d + 0.1, 6.8, 2.2, 0.5, "slate", 0xb5bbc0, false);
      const keep = kit.frame.clone();
      kit.frame.multiply(new T.Matrix4().makeRotationY(PI / 2));
      for (const q of [-1, 1])
        gable("plaster", d, 2.2, 6.8, (q * w) / 2, 0.16, 0xd9b99a);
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
        "#6d2723",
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
          barn: 0x9b6f4b,
          gym: 0xb98f66,
          workshop: 0x8d6a4c,
          boathouse: 0x7f7f78,
        }[b.key];
      kit.box("stone", w + 0.2, 1.5, d + 0.2, 0, 0.35, 0, 0xd4cabb);
      kit.box("timber", w, tall, d, 0, tall / 2 + 0.3, 0, c);
      const front = b.key === "boathouse" || b.key === "barn" ? true : false,
        rise = (front ? w : d) * 0.33,
        top = tall + 0.3;
      if (front)
        for (const q of [-1, 1])
          gable("timber", w, rise, top, (q * d) / 2, 0.16, c);
      else {
        const keep = kit.frame.clone();
        kit.frame.multiply(new T.Matrix4().makeRotationY(PI / 2));
        for (const q of [-1, 1])
          gable("timber", d, rise, top, (q * w) / 2, 0.16, c);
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
            "beam",
            0.28,
            tall,
            0.28,
            x * (w / 2),
            tall / 2 + 0.3,
            z * (d / 2),
            0x97775a,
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
      kit.box("stone", w + 0.2, 1.3, d + 0.2, 0, 0.2, 0, 0xd4cabb);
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
      kit.box("stone", 2, 0.3, 1.2, 0, 0.2, d / 2 + 0.6, 0xd9d3c8);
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
      kit.box("stone", w + 0.16, 1.2, d + 0.16, 0, 0.4, 0, 0xcfc6b8);
      for (const q of [-1, 1])
        gable("plaster", w, 6, 6.5, (q * d) / 2, 0.2, white);
      roof(w, d, 6.5, 6, 0.5, "slate", 0xa9b1b7);
      for (const q of [-1, 1])
        for (let i = 0; i < 4; i++)
          kit.box(
            "stone",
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
      kit.box("stone", 4.16, 1.6, 4.16, tx, 0.5, tz, 0xcfc6b8);
      for (const y of [6.2, 10.4, 14.4])
        kit.box("stone", 4.3, 0.2, 4.3, tx, y, tz, 0xd8cfc0);
      kit.add(
        "shingle",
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
        "shingle",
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
            "stone",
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
        "stone",
        new T.TorusGeometry(1.15, 0.14, 6, 16, PI),
        0,
        3.15,
        d / 2 + 0.05,
        0,
        0,
        0,
        0xd8cfc0,
      );
      kit.box("stone", 3.4, 0.3, 1.8, 0, 0.05, d / 2 + 0.85, 0xd6cebf);
    },
  };
  [...blocks, ...cabins].forEach((b, i) => {
    kit.place(b.x, b.y + 0.02, b.z, b.a);
    // Footing down into the slope.
    kit.box("stone", b.w + 0.24, 2.4, b.d + 0.24, 0, -0.85, 0, 0xcfc6b8);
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
          g.font = `600 ${h * 0.62}px Georgia, serif`;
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
