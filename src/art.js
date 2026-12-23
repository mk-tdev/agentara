import { buildDistricts } from "./districts.js";
import * as T from "three";
import {
  cafe,
  restaurant,
  cinema,
  fountain,
  trees,
  tables,
  pots,
} from "./map.js";
const pi = Math.PI,
  tau = pi * 2;
const cream = 0xffe5b7,
  tile = 0xd65c35,
  teal = 0x176458,
  wood = 0x9c5129,
  iron = 0x273439,
  gold = 0xefad48,
  glass = 0x28484a;
let seed = 198;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const shade = (color, d = 0.25) =>
  new T.Color(color).multiplyScalar(1 - d / 2 + rand() * d);
const cube = new T.BoxGeometry(),
  sphere = new T.SphereGeometry(1, 12, 8),
  leaf = new T.DodecahedronGeometry(1),
  cylinder = new T.CylinderGeometry(1, 1, 1, 16),
  taper = new T.CylinderGeometry(0.73, 1, 1, 14);
const material = new T.MeshStandardMaterial({ roughness: 0.88 });
function texture(w, h, draw) {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  const ctx = el.getContext("2d");
  draw(ctx, w, h);
  const map = new T.CanvasTexture(el);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
function paving() {
  const map = texture(1024, 1024, (c, w, h) => {
    c.fillStyle = "#b39b87";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 20; i++) {
      const offset = (i % 2) * 50;
      for (let j = -1; j < 10; j++) {
        const x = j * 102.4 + offset,
          y = i * 51.2;
        const l = 73 + rand() * 12;
        c.fillStyle = "hsl(" + (28 + rand() * 10) + " 33% " + l + "%)";
        c.beginPath();
        c.roundRect(x + 1, y + 1, 100.7, 49.5, 4 + rand() * 5);
        c.fill();
        c.fillStyle = "#fff5";
        c.fillRect(x + 8, y + 1, 88, 2);
        for (let n = 0; n < 34; n++) {
          c.fillStyle = rand() < 0.5 ? "#7d5e4510" : "#fff2";
          c.fillRect(x + rand() * 98, y + rand() * 47, rand() * 7, rand() * 5);
        }
      }
    }
    const data = c.getImageData(0, 0, w, h);
    for (let i = 0; i < data.data.length; i += 4) {
      const d = rand() * 17 - 9;
      for (let j = 0; j < 3; j++) data.data[i + j] += d;
    }
    c.putImageData(data, 0, 0);
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(7, 7);
  map.center.set(0.5, 0.5);
  map.rotation = 0.28;
  return map;
}
export function makeTown(scene) {
  seed = 198;
  const root = new T.Group();
  scene.add(root);
  const batches = new Map(),
    temp = new T.Object3D();
  let base = new T.Matrix4();
  function at(x, y, z, a, build) {
    const old = base;
    base = base
      .clone()
      .multiply(new T.Matrix4().makeRotationY(a).setPosition(x, y, z));
    build();
    base = old;
  }
  function put(geo, color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    temp.position.set(x, y, z);
    temp.rotation.set(rx, ry, rz, "YXZ");
    temp.scale.set(w, h, d);
    temp.updateMatrix();
    if (!batches.has(geo)) batches.set(geo, []);
    batches
      .get(geo)
      .push([base.clone().multiply(temp.matrix), new T.Color(color)]);
  }
  const box = (...a) => put(cube, ...a),
    ball = (...a) => put(sphere, ...a);
  function cyl(c, x, y, z, r, h, g = cylinder) {
    put(g, c, x, y, z, r, h, r);
  }
  function mesh(geo, mat, x, y, z, rx = 0, ry = 0) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0, "YXZ");
    m.applyMatrix4(base);
    m.receiveShadow = true;
    root.add(m);
    return m;
  }
  const shadow = new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    map: texture(128, 128, (c) => {
      const grad = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      grad.addColorStop(0, "#35170abc");
      grad.addColorStop(0.47, "#4421065c");
      grad.addColorStop(1, "#33160500");
      c.fillStyle = grad;
      c.fillRect(0, 0, 128, 128);
    }),
  });
  const occlude = (x, z, w, d = w) =>
    mesh(new T.PlaneGeometry(w, d), shadow, x, 0.018, z, -pi / 2);
  function sign(
    x,
    y,
    z,
    w,
    h,
    label,
    bg,
    ink,
    style = "bold",
    font = "Georgia",
  ) {
    const tex = texture(
      1024,
      Math.max(128, Math.round((1024 * h) / w)),
      (c, W, H) => {
        c.fillStyle = bg;
        c.fillRect(0, 0, W, H);
        c.strokeStyle = ink;
        c.lineWidth = 4;
        c.strokeRect(9, 9, W - 18, H - 18);
        c.fillStyle = ink;
        c.font = style + " " + H * 0.74 + "px " + font;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText(label, W / 2, H * 0.54, W * 0.91);
      },
    );
    mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: 0x666666,
      }),
      x,
      y,
      z,
    );
  }
  function plant(x, y, z, size, flowers = true) {
    for (let j = 0; j < 19; j++) {
      const a = rand() * tau,
        r = Math.sqrt(rand()) * size;
      put(
        leaf,
        pick([0x2f613c, 0x629336, 0x8fa83e, 0x437836]),
        x + r * Math.cos(a),
        y + rand() * 0.28,
        z + r * Math.sin(a),
        0.12,
        0.28,
        0.11,
        rand() * 2,
        a,
        0.4,
      );
    }
    if (flowers)
      for (let j = 0; j < 24; j++) {
        const a = rand() * tau,
          r = Math.sqrt(rand()) * size;
        put(
          leaf,
          pick([0xf61f60, 0xff6084, 0xd30e49, 0xffaeae, 0xfff1d1]),
          x + r * Math.cos(a),
          y + 0.26 + rand() * 0.22,
          z + r * Math.sin(a),
          0.106,
          0.098,
          0.105,
        );
      }
  }
  function pot(x, y, z, r = 0.42) {
    cyl(0xc5663b, x, y + 0.23, z, r * 0.9, 0.46);
    cyl(0xee9061, x, y + 0.45, z, r, 0.11);
    plant(x, y + 0.52, z, r);
    if (!y) occlude(x, z, 1.7);
  }
  function tree(x, z, size = 1) {
    occlude(x, z, 4);
    cyl(cream, x, 0.22, z, 0.78, 0.44);
    cyl(0x835339, x, 0.45, z, 0.71, 0.06);
    plant(x, 0.48, z, 0.62);
    cyl(wood, x, 1.9, z, 0.18, 3.3, taper);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      put(
        cylinder,
        wood,
        x + Math.sin(a) * 0.43,
        2.74,
        z + Math.cos(a) * 0.43,
        0.081,
        2,
        0.081,
        0.57,
        a,
      );
      const cx = x + Math.sin(a) * size,
        cz = z + Math.cos(a) * size,
        cy = 3.7 + rand() * 1.45;
      put(leaf, shade(0x54832e, 0.6), cx, cy, cz, 0.86, 0.86, 0.86);
      for (let j = 0; j < 112; j++) {
        const b = rand() * tau,
          s = rand() * 2 - 1,
          t = Math.sqrt(1 - s * s),
          r = 0.064 + rand() * 0.21;
        put(
          leaf,
          shade(pick([0x7eaa31, 0x578725, 0x33743b, 0x9fba38, 0x486b25]), 0.7),
          cx + Math.sin(b) * t,
          cy + s,
          cz + Math.cos(b) * t,
          r * 1.35,
          r,
          r * 1.32,
          rand(),
          b,
        );
      }
    }
  }
  function roof(w, y, d) {
    for (const side of [-1, 1]) {
      const rise = 0.34,
        L = d * 0.5 + 0.39;
      box(
        tile,
        0,
        y + L * rise * 0.5,
        -d * 0.5 + side * L * 0.5,
        w + 0.62,
        0.23,
        L * 1.07,
        side * 0.33,
      );
      for (let j = 0; j < (w + 0.5) / 0.24; j++) {
        const x = -w / 2 - 0.2 + j * 0.24;
        put(
          cylinder,
          shade(tile, 0.5),
          x,
          y + L * rise * 0.5 + 0.1,
          -d / 2 + (side * L) / 2,
          0.128,
          L * 1.07,
          0.128,
          pi / 2 + side * 0.33,
        );
        for (let i = 0; i < 6; i++)
          put(
            cylinder,
            shade(0xf87d42),
            x,
            y + L * rise * (1 - i / 6) + 0.09,
            -d / 2 + (side * L * i) / 6,
            0.14,
            0.058,
            0.14,
            pi / 2 + side * 0.33,
          );
      }
    }
    put(
      cylinder,
      tile,
      0,
      y + (d * 0.5 + 0.39) * 0.34 + 0.21,
      -d / 2,
      0.21,
      w + 0.67,
      0.21,
      0,
      0,
      pi / 2,
    );
    box(cream, 2, y + 0.84, -3, 0.65, 1.9, 0.75);
    box(tile, 2, y + 1.8, -3, 0.84, 0.25, 0.94);
  }
  function windowAt(x, y, z, shutter) {
    box(cream, x, y, z, 1.57, 2, 0.14);
    box(glass, x, y, z + 0.08, 1.31, 1.8, 0.14);
    box(cream, x, y, z + 0.17, 0.064, 1.8, 0.09);
    box(cream, x, y + 0.19, z + 0.17, 1.3, 0.08, 0.1);
    for (let s of [-1, 1]) {
      box(shutter, x + s * 0.98, y, z + 0.08, 0.52, 1.9, 0.13);
      for (let j = -4; j <= 4; j++)
        box(
          shade(shutter),
          x + s * 0.98,
          y + j * 0.19,
          z + 0.17,
          0.44,
          0.113,
          0.08,
          0.3,
        );
    }
    box(cream, x, y - 1, z + 0.14, 1.84, 0.16, 0.43);
    if (rand() < 0.74) {
      box(tile, x, y - 0.91, z + 0.31, 1.31, 0.3, 0.35);
      for (let i = -1; i <= 1; i++)
        plant(x + i * 0.39, y - 0.78, z + 0.31, 0.24);
    }
  }
  function lantern(x, y, z) {
    box(iron, x, y + 0.28, z, 0.07, 0.07, 0.65);
    box(iron, x, y, z + 0.25, 0.32, 0.52, 0.31);
    box(0xffc155, x, y, z + 0.26, 0.27, 0.38, 0.34);
    cyl(iron, x, y + 0.29, z + 0.25, 0.29, 0.19, taper);
  }
  function house(w, h, c, shutter, shop) {
    const d = 6;
    box(c, 0, h / 2, -d / 2, w, h, d);
    box(cream, 0, h - 0.1, -d / 2, w + 0.28, 0.33, d + 0.32);
    box(cream, 0, 0.29, -d / 2, w + 0.2, 0.58, d + 0.13);
    for (let s of [-1, 1])
      for (let j = 0; j < h / 0.37; j++)
        box(
          shade(cream),
          s * (w / 2 - 0.15),
          j * 0.37 + 0.18,
          0,
          j % 2 ? 0.53 : 0.35,
          0.345,
          0.14,
        );
    for (let y = 5.2; y < h - 0.7; y += 3.1) {
      for (let x of [-w * 0.32, 0, w * 0.32]) windowAt(x, y, 0, shutter);
      at(w / 2, y, -3, pi / 2, () => windowAt(0, 0, 0, shutter));
      at(-w / 2, y, -3, -pi / 2, () => windowAt(0, 0, 0, shutter));
    }
    roof(w, h, d);
    if (shop) {
      box(wood, 0, 1.46, 0.08, w - 0.86, 2.94, 0.24);
      for (let i = -1; i <= 1; i++) {
        const x = (i * (w - 0.75)) / 3;
        box(0x3b2923, x, 1.44, 0.23, (w - 1.51) / 3, 2.69, 0.1);
        for (let j = 0; j < 3; j++) {
          if (i !== 0) {
            box(wood, x, 0.56 + j * 0.64, 0.32, 2, 0.08, 0.27);
            for (let k = 0; k < 6; k++)
              cyl(
                pick([cream, teal, tile, wood]),
                x - 0.78 + k * 0.3,
                0.75 + j * 0.64,
                0.32,
                0.095,
                0.26,
              );
          }
        }
        box(gold, x, 2.48, 0.29, 1.85, 0.08, 0.08);
        if (i === 0) {
          for (let s of [-1, 1]) {
            box(wood, s * 0.54, 1.34, 0.34, 1.04, 2.67, 0.08);
            box(glass, s * 0.54, 1.68, 0.395, 0.89, 1.74, 0.055);
            box(0xd5824b, s * 0.54, 0.45, 0.396, 0.87, 0.54, 0.066);
            box(gold, s * 0.16, 1.23, 0.465, 0.049, 0.39, 0.059);
          }
          box(wood, 0, 0.054, 0.61, 2.4, 0.11, 0.7);
        }
      }
      for (let i = 0; i < 19; i++) {
        const x = ((i - 9) * (w - 0.38)) / 19,
          col = i % 2 ? 0xfff5da : shutter;
        box(col, x, 2.92, 0.99, (w - 0.37) / 19, 0.095, 2.07, 0.36);
        box(col, x, 2.41, 1.94, (w - 0.37) / 19, 0.31, 0.09);
        put(cylinder, col, x, 2.27, 1.94, 0.18, 0.1, 0.145, pi / 2);
      }
      box(wood, 0, 3.69, 0.14, w * 0.82, 0.85, 0.28);
      sign(
        0,
        3.69,
        0.29,
        w * 0.8,
        0.79,
        shop,
        shop === "Cove Coffee" ? "#204538" : "#f7dfb4",
        shop === "Cove Coffee" ? "#fff0cf" : "#193454",
        "italic bold",
      );
      for (let u = 0; u < 14; u++)
        plant(-w / 2 + 0.15 + rand() * 0.68, h - 0.4 - u * 0.16, 0.23, 0.28);
      for (let s of [-1, 1]) {
        lantern(s * (w / 2 - 0.33), 2.4, 0.2);
        pot(s * (w / 2 - 0.41), 0, 0.7);
      }
    } else {
      box(wood, 0, 1.42, 0.1, 1.69, 2.86, 0.14);
      box(shutter, 0, 1.36, 0.19, 1.41, 2.68, 0.12);
      ball(gold, 0.47, 1.22, 0.3, 0.09, 0.09, 0.09);
      windowAt(-w * 0.32, 1.88, 0, shutter);
      windowAt(w * 0.32, 1.88, 0, shutter);
      lantern(1.24, 2.19, 0.26);
    }
    occlude(0, 0, w * 1.6, 2);
  }
  function theater() {
    const coral = 0xe86653;
    box(coral, 0, 3.23, -2.7, 7.8, 6.46, 5.4);
    for (const side of [-1, 1]) {
      for (let j = 0; j < 3; j++)
        box(cream, 0, 5 + j * 0.23, 0.1, 7.85, 0.092, 0.19);
      box(0xf47762, side * 1.36, 3.6, 0.15, 1.1, 7.2, 0.42);
      box(cream, side * 1.85, 3.55, 0.42, 0.14, 7.12, 0.13);
      box(cream, side * 3.7, 3, 0.03, 0.23, 6, 0.17);
      box(gold, side * 2.84, 1.72, 0.26, 1.41, 2.21, 0.22);
      sign(
        side * 2.84,
        1.72,
        0.4,
        1.28,
        2,
        side > 0 ? "☀" : "☾",
        side > 0 ? "#e74022" : "#123855",
        "#fff19e",
      );
      lantern(side * 2.85, 3.45, 0.21);
      for (let j = 0; j < 2; j++) {
        const x = side * (j * 0.85 + 0.425);
        box(wood, x, 1.37, 0.51, 0.86, 2.74, 0.17);
        box(glass, x, 1.46, 0.62, 0.74, 2.16, 0.08);
        box(gold, x + 0.26 * side, 1.19, 0.7, 0.042, 0.7, 0.05);
      }
    }
    box(coral, 0, 3.61, 0, 2.2, 7.22, 1);
    box(cream, 0, 7.22, 0, 2.28, 0.15, 1.04);
    for (let s of [-1, 1]) {
      box(cream, 1.03 * s, 5.47, 0.55, 0.083, 3.44, 0.09);
      for (let j = 0; j < 3; j++)
        box(cream, s * 2.9, 5.89 + j * 0.165, 0.12, 1.64, 0.072, 0.23);
      for (let j = 0; j < 7; j++)
        ball(0xffd954, s * 0.66, 3.92 + 0.38 * j, 1.16, 0.055, 0.055, 0.055);
      pot(s * 3.5, 0, 0.88, 0.53);
    }
    box(0x9e2127, 0, 5.04, 0.92, 1.13, 3.05, 0.63);
    for (let j = 0; j < 6; j++)
      sign(
        0,
        6.27 - j * 0.495,
        1.25,
        0.92,
        0.521,
        "CINEMA"[j],
        "#a91d27",
        "#ffea80",
        "900",
        "Arial",
      );
    for (let s of [-1, 1]) box(gold, s * 0.55, 5.04, 1.25, 0.09, 3.05, 0.12);
    box(coral, 0, 3.18, 1.09, 5, 0.9, 2.3);
    sign(
      0,
      3.18,
      2.25,
      4.84,
      0.63,
      "THE GOLDEN COAST",
      "#ffebbc",
      "#67272b",
      "bold",
      "Arial",
    );
    for (let i = -12; i <= 12; i++)
      for (let s of [-1, 1])
        ball(0xffe894, i * 0.194, 3.18 + s * 0.39, 2.28, 0.055, 0.055, 0.055);
    occlude(0, 0, 11, 3);
  }
  at(...[cafe[0], 0, cafe[1], cafe[2]], () =>
    house(8, 7, 0xffca8c, teal, "Cove Coffee"),
  );
  at(restaurant[0], 0, restaurant[1], restaurant[2], () =>
    house(8, 6.96, 0xfbe0a9, 0xde402e, "Blue Marlin"),
  );
  at(cinema[0], 0, cinema[1], 0, theater);
  at(-12.6, 0, 6, 1.2, () => house(8, 7, 0xffd788, teal));
  trees.filter(([, z]) => z < 5).forEach(([x, z]) => tree(x, z));
  pots.forEach(([x, z]) => pot(x, 0, z, 0.49));
  tables.forEach(([x, z], i) =>
    at(x, 0, z, i < 2 ? 0.58 : -0.51, () => {
      occlude(0, 0, 2.8);
      cyl(iron, 0, 0.38, 0, 0.066, 0.76);
      cyl(iron, 0, 0.04, 0, 0.3, 0.08);
      cyl(i < 2 ? wood : cream, 0, 0.78, 0, 0.58, 0.09);
      for (let s of [-1, 1]) {
        cyl(cream, 0.22 * s, 0.91, 0.2, 0.083, 0.165);
        box(wood, s * 0.88, 0.48, 0, 0.44, 0.09, 0.48);
        box(wood, s * 1.11, 0.82, 0, 0.09, 0.31, 0.46);
        for (let u of [-1, 1])
          for (let v of [-1, 1])
            box(
              iron,
              s * (0.88 + u * 0.2),
              u === 1 ? 0.46 : 0.22,
              v * 0.2,
              0.042,
              u === 1 ? 0.92 : 0.44,
              0.042,
            );
      }
      if (i >= 2) {
        cyl(iron, 0, 1.55, 0, 0.041, 3.1);
        for (let j = 0; j < 10; j++)
          at(0, 0, 0, (j * tau) / 10, () =>
            put(
              taper,
              j % 2 ? 0xe44226 : 0xff6c46,
              0,
              2.56,
              0.71,
              0.48,
              1.62,
              0.1,
              pi / 2 + 0.37,
            ),
          );
        cyl(
          0xeb4129,
          0,
          2.66,
          0,
          1.39,
          0.36,
          new T.CylinderGeometry(0.38, 1, 1, 10),
        );
      }
    }),
  );
  at(2.55, 0, 6, -0.98, () => {
    occlude(0, 0, 3, 1.5);
    for (let j = 0; j < 4; j++) {
      box(wood, 0, 0.53, j * 0.136 - 0.2, 1.92, 0.082, 0.115);
      box(wood, 0, 0.66 + j * 0.135, -0.27, 1.92, 0.112, 0.085);
    }
    for (const s of [-1, 1]) {
      box(iron, s * 0.76, 0.48, -0.22, 0.09, 1, 0.09);
      box(iron, s * 0.76, 0.26, 0.22, 0.09, 0.52, 0.09);
    }
  });
  for (const [x, z] of [
    [-2, 10],
    [-1.32, 10.5],
  ])
    pot(x, 0, z, 0.46);
  const round = new T.CylinderGeometry(1, 1, 1, 56);
  const [fx, fz] = fountain;
  at(fx, 0, fz, 0, () => {
    occlude(0, 0, 6);
    for (const [r, h, y, c] of [
      [1.92, 0.18, 0.09, cream],
      [1.79, 0.52, 0.33, 0xe2a76c],
      [1.92, 0.15, 0.61, cream],
      [1.61, 0.02, 0.7, 0x2abbbf],
      [0.37, 0.96, 1.08, cream],
      [0.77, 0.13, 1.49, cream],
      [0.68, 0.055, 1.57, 0x47cad1],
      [0.15, 0.57, 1.77, cream],
      [0.39, 0.1, 2.04, cream],
    ])
      cyl(c, 0, y, 0, r, h, round);
    for (let j = 0; j < 44; j++)
      at(0, 0, 0, (j * tau) / 44, () => {
        box(
          shade(j % 2 ? 0x1a8497 : 0x356084),
          0,
          0.36,
          1.794,
          0.239,
          0.285,
          0.047,
        );
        box(cream, 0, 0.36, 1.825, 0.117, 0.117, 0.02, 0, 0, 0.785);
        box(shade(cream), 0, 0.633, 1.745, 0.247, 0.155, 0.35);
      });
    ball(gold, 0, 2.22, 0, 0.17, 0.17, 0.17);
    for (let j = 0; j < 120; j++) {
      const a = rand() * tau,
        r = Math.sqrt(rand()) * 1.51;
      ball(
        pick([0x8ce5dc, 0x49dad2, 0x51d3cd, 0x1eb1b7]),
        Math.sin(a) * r,
        0.711,
        Math.cos(a) * r,
        0.07 + rand() * 0.08,
        0.006,
        0.018 + rand() * 0.042,
      );
    }
    for (let j = 0; j < 16; j++)
      at(0, 0, 0, (j * tau) / 16, () =>
        box(cream, 0, 1.55, 0.751, 0.29, 0.097, 0.09),
      );
    for (let j = 0; j < 8; j++)
      at(0, 0, 0, (j * tau) / 8, () => {
        const pts = [];
        for (let k = 0; k <= 12; k++) {
          const t = k / 12;
          pts.push(
            new T.Vector3(0, 1.55 + 0.52 * t - 1.36 * t * t, 0.71 + t * 0.59),
          );
        }
        mesh(
          new T.TubeGeometry(new T.CatmullRomCurve3(pts), 12, 0.024, 5, false),
          new T.MeshBasicMaterial({
            color: 0xb6efff,
            transparent: true,
            opacity: 0.76,
          }),
          0,
          0,
          0,
        );
      });
  });
  const drops = new T.InstancedMesh(
    sphere,
    new T.MeshBasicMaterial({ color: 0xeaffff }),
    104,
  );
  scene.add(drops);
  // Seafront, rotated to follow the promenade.
  at(8.85, 0, 0, -Math.atan(0.65), () => {
    box(0xb99b7d, -0.35, -0.74, 0, 0.73, 1.47, 41);
    for (let i = -14; i <= 22; i++) {
      box(shade(cream), -0.23, 0.12, i, 0.59, 0.27, 0.98);
      if (i % 2 === 0) {
        cyl(iron, -0.26, 0.54, i, 0.065, 1);
        ball(gold, -0.26, 1.08, i, 0.102, 0.102, 0.102);
        for (let j = 0; j < 8; j++)
          box(
            iron,
            -0.25,
            0.93 - 0.24 * Math.sin(((j + 0.5) * pi) / 8),
            i + j * 0.25 + 0.125,
            0.034,
            0.034,
            0.27,
            0.37 * Math.cos(((j + 0.5) * pi) / 8),
          );
      }
    }
    ball(0xf8d594, 0.7, -1.47, -1, 3.6, 0.57, 6);
    for (let j = 0; j < 34; j++)
      put(
        leaf,
        shade(0xb19b86),
        rand() * 1.38,
        -1.08,
        rand() * 18 - 9,
        0.56,
        0.56,
        0.74,
        rand(),
        rand(),
      );
    for (let j = 0; j < 42; j++) {
      const x = rand() * 2.1,
        z = rand() * 7 - 4;
      put(leaf, shade(0xc79059), x, -0.94, z, 0.052, 0.036, 0.046);
    }
    for (let i = 0; i < 29; i++)
      box(shade(wood, 0.56), i * 0.36, -0.55, 8, 0.345, 0.18, 2.15);
    for (let i = 0; i < 6; i++)
      for (let s of [-1, 1]) cyl(wood, i * 2, -0.87, 8 + s * 1.04, 0.13, 1.6);
    for (const [x, z, angle] of [
      [4.65, 5, -0.5],
      [6.9, 10, 0.35],
      [8.4, -2, 0.86],
    ])
      at(x, -1.22, z, angle, () => {
        ball(cream, 0, 0, 0, 0.86, 0.47, 1.98);
        ball(teal, 0, 0.12, 0, 0.84, 0.43, 1.94);
        ball(cream, 0, 0.27, 0, 0.8, 0.36, 1.86);
        ball(0x804220, 0, 0.38, 0, 0.67, 0.3, 1.63);
        for (let i = -1; i <= 1; i++)
          box(0xed965a, 0, 0.68, i * 0.86, 1.26, 0.086, 0.27);
      });
  });
  buildDistricts({
    box,
    at,
    ball,
    put,
    cyl,
    mesh,
    sign,
    occlude,
    rand,
    pick,
    shade,
    leaf,
    cylinder,
    taper,
    paving,
  });
  const water = new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: `
 varying vec3 p;
 void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform float time; varying vec3 p;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);}
 float wave(vec2 xy){return sin(xy.x+sin(xy.y*1.7+time))*.5+sin(xy.y*2.+time+sin(xy.x*1.24))*.5;}
 void main(){
 vec2 q=p.xz;float d=max(max((q.x+.65*q.y-8.85)*.84,max(q.y-36.,-63.-q.y)),max(-70.-q.x,3.-abs(q.x+34.)));
 float ripple=noise(q*vec2(.8,2.3)+time*.36);
 float w=wave(q*vec2(1.25,2.45)+ripple*2.)*.48 +.2*wave(q*6.+time*.65);
 float depth=smoothstep(-1.,23.,d+w*1.7+noise(q*.13)*4.);
 vec3 col=mix(vec3(.048,.76,.67),vec3(.008,.259,.389),depth);
 col+=vec3(.06,.12,.106)*(noise(q*.16+time*.04)-.5);
 col+=.088*w+smoothstep(.48,.72,w)*.55*ripple;
 col+=.48*smoothstep(.65,.98,sin(d*6.+w*2.-time))*clamp(1.-abs(d)*.43,0.,1.);
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
  });
  mesh(new T.PlaneGeometry(900, 900, 1, 1), water, 0, -1.21, 0, -pi / 2);
  for (const [geo, all] of batches) {
    const regions = new Map();
    for (const item of all) {
      const m = item[0].elements;
      const region = Math.floor(m[12] / 24) * 100 + Math.floor(m[14] / 24);
      if (!regions.has(region)) regions.set(region, []);
      regions.get(region).push(item);
    }
    for (const instances of regions.values()) {
      const batch = new T.InstancedMesh(geo, material, instances.length);
      instances.forEach(([matrix, c], i) => {
        batch.setMatrixAt(i, matrix);
        batch.setColorAt(i, c);
      });
      batch.castShadow = batch.receiveShadow = true;
      root.add(batch);
    }
  }
  // Reveal the walker when a nearby roof or tree would hide them.
  const cutaway = (scene.userData.cutaway = new T.Vector3(0, 0, -900));
  const applied = new Set();
  root.traverse((o) => {
    const m = o.material;
    if (!o.isInstancedMesh && !m?.emissiveMap) return;
    if (!m?.isMeshStandardMaterial || applied.has(m)) return;
    applied.add(m);
    m.onBeforeCompile = (shader) => {
      shader.uniforms.focusPoint = { value: cutaway };
      shader.fragmentShader =
        "uniform vec3 focusPoint;\n" +
        shader.fragmentShader.replace(
          "#include <clipping_planes_fragment>",
          `
    #include <clipping_planes_fragment>
    if (vViewPosition.z < focusPoint.z-1.4 && distance(vViewPosition.xy,focusPoint.xy*vViewPosition.z/focusPoint.z)<1.22) discard;
    `,
        );
    };
  });
  return (t) => {
    water.uniforms.time.value = t;
    for (let i = 0; i < 104; i++) {
      const a = (i * pi) / 4,
        u = (i / 104 + t * 0.89) % 1,
        r = i < 80 ? 0.71 + u * 0.59 : 0.48 * u;
      const y =
        i < 80 ? 1.55 + 0.52 * u - 1.36 * u * u : 2.3 + 1.7 * u - 2.44 * u * u;
      temp.position.set(fx + Math.sin(a) * r, y, fz + Math.cos(a) * r);
      temp.rotation.set(0, 0, 0);
      temp.scale.set(0.028, 0.063, 0.028);
      temp.updateMatrix();
      drops.setMatrixAt(i, temp.matrix);
    }
    drops.instanceMatrix.needsUpdate = true;
  };
}
