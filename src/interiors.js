import * as T from "three";
import { rooms } from "./rooms.js";
import { profiles } from "./map.js";
const PI = Math.PI,
  wood = 0x9e5831,
  oak = 0xd99857,
  ivory = 0xffe9bd,
  iron = 0x233640,
  gold = 0xefaa47,
  green = 0x1b6959,
  red = 0xb43038;
const block = new T.BoxGeometry(),
  round = new T.CylinderGeometry(1, 1, 1, 24),
  sphere = new T.SphereGeometry(1, 12, 8);
function paint(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  draw(ctx, w, h);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
function landscape(ctx, w, h, t = 0) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#479ac3");
  sky.addColorStop(0.51, "#ffdfad");
  sky.addColorStop(0.52, "#2a909c");
  sky.addColorStop(1, "#58c3ba");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#fff1ad";
  ctx.beginPath();
  ctx.arc(w * 0.66, h * 0.33, h * 0.15, 0, 2 * PI);
  ctx.fill();
  for (let j = 0; j < 3; j++) {
    ctx.fillStyle = ["#7ba9a1", "#497f81", "#21565a"][j];
    ctx.beginPath();
    ctx.moveTo(0, h * 0.56);
    for (let x = 0; x < w; x += 5)
      ctx.lineTo(
        x,
        h *
          (0.4 +
            j * 0.056 +
            0.077 * Math.sin(x * 0.016 + j + t * 0.15) +
            0.041 * Math.cos(x * 0.031)),
      );
    ctx.lineTo(w, h * 0.54);
    ctx.fill();
  }
  ctx.fillStyle = "#fff5d5";
  for (let j = 0; j < 24; j++)
    ctx.fillRect((j * 171 + t * 8) % w, h * (0.58 + (j % 9) * 0.048), 31, 2);
  const x = (w * 0.38 + t * 12) % w,
    y = h * 0.78;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - h * 0.25);
  ctx.lineTo(x + h * 0.15, y);
  ctx.fill();
  ctx.fillStyle = "#653b31";
  ctx.fillRect(x - 12, y + 3, h * 0.23, 9);
}
export function interior(key) {
  const room = rooms[key],
    { w, d } = room,
    W = w / 2,
    D = d / 2;
  const home = key.startsWith("house"),
    film = key === "cinema",
    gym = key === "gym",
    cafe = key === "coffee";
  const theme = home ? Number(key.slice(5)) : 0;
  const accent = home
    ? [green, 0x536e9a, 0xba603b, 0x956188, 0x728742][theme % 5]
    : film
      ? 0x792134
      : gym
        ? 0x13646f
        : cafe
          ? green
          : 0x174968;
  const restaurant = key === "lunch";
  const wall = film ? 0x271c34 : gym ? 0xd2e6df : 0xffe3b3;
  const scene = new T.Scene();
  scene.background = new T.Color(film ? 0x160e1f : 0x143537);
  const base = new T.Group();
  scene.add(base);
  const mats = new Map(),
    textures = new Set();
  let parent = base,
    movie;
  function group(x, z, a, build) {
    const old = parent;
    parent = new T.Group();
    old.add(parent);
    parent.position.set(x, 0, z);
    parent.rotation.y = a;
    build();
    parent = old;
  }
  function solid(geo, color, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
    if (!mats.has(color))
      mats.set(color, new T.MeshStandardMaterial({ color, roughness: 0.69 }));
    const m = new T.Mesh(geo, mats.get(color));
    m.scale.set(sx, sy, sz);
    m.rotation.set(rx, ry, rz);
    m.position.set(x, y, z);
    parent.add(m);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
  const box = (...a) => solid(block, ...a);
  const ball = (...a) => solid(sphere, ...a);
  const cyl = (c, x, y, z, r, h) => solid(round, c, x, y, z, r, h, r);
  function card(x, y, z, width, height, map, glow = false) {
    const mat = glow
      ? new T.MeshBasicMaterial({ map })
      : new T.MeshStandardMaterial({ map });
    const panel = new T.Mesh(new T.PlaneGeometry(width, height), mat);
    panel.position.set(x, y, z);
    panel.receiveShadow = true;
    parent.add(panel);
    textures.add(map);
    return panel;
  }
  function label(
    x,
    y,
    z,
    width,
    height,
    text,
    bg = "#18463e",
    ink = "#ffedcd",
  ) {
    card(
      x,
      y,
      z,
      width,
      height,
      paint(1024, 216, (g, w, h) => {
        g.fillStyle = bg;
        g.fillRect(0, 0, w, h);
        g.strokeStyle = ink;
        g.strokeRect(9, 9, w - 18, h - 18);
        g.font = "bold 136px Georgia";
        g.fillStyle = ink;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(text, w / 2, h * 0.54, w * 0.93);
      }),
      true,
    );
  }
  const floor = paint(1024, 1024, (g, w, h) => {
    if (restaurant) {
      for (let j = 0; j < 10; j++)
        for (let k = 0; k < 10; k++) {
          g.fillStyle = (j + k) % 2 ? "#f2e5cc" : "#c77858";
          g.fillRect(j * 102.4, k * 102.4, 103, 103);
          g.strokeStyle = "#ad795f";
          g.strokeRect(j * 102.4, k * 102.4, 102.4, 102.4);
        }
      return;
    }
    g.fillStyle = "#684533";
    g.fillRect(0, 0, w, h);
    for (let j = 0; j < 24; j++)
      for (let k = -1; k < 6; k++) {
        const x = (k + (j % 2) * 0.5) * 180,
          y = j * 43;
        g.fillStyle = film
          ? "#542039"
          : gym
            ? "#50636a"
            : "hsl(29 48% " + (52 + ((j * 11 + k * 7) % 12)) + "%)";
        g.fillRect(x + 1, y + 1, 179, 42);
        for (let m = 0; m < 7; m++) {
          g.fillStyle = "#fff1";
          g.fillRect(x + (((j + 7 * m) * 17) % 146), y + 5 * m + 4, 25, 1);
        }
      }
  });
  floor.wrapS = floor.wrapT = T.RepeatWrapping;
  floor.repeat.set(w / 8, d / 8);
  card(0, 0, 0, w, d, floor).rotation.x = -PI / 2;
  box(iron, 0, -0.18, 0, w + 0.28, 0.32, d + 0.28);
  const H = film ? 5.2 : 4.1;
  const sides = [];
  for (const [x, z, a, len] of [
    [0, -D, 0, w],
    [0, D, PI, w],
    [-W, 0, PI / 2, d],
    [W, 0, -PI / 2, d],
  ]) {
    group(x, z, a, () => {
      sides.push({ node: parent, x, z });
      box(wall, 0, H / 2, -0.11, len + 0.2, H, 0.22);
      box(accent, 0, 0.58, 0.012, len, 1.16, 0.06);
      for (let j = 0; j < len; j += 0.29)
        box(
          film ? 0x491e31 : accent,
          j - len / 2,
          0.57,
          0.061,
          0.05,
          1.12,
          0.075,
        );
      for (const h of [0.11, 1.16, H - 0.14])
        box(film ? gold : wood, 0, h, 0.087, len, 0.11, 0.13);
      if (z === D) {
        box(wood, 0, 1.39, 0.11, 1.99, 2.78, 0.17);
        box(accent, 0, 1.34, 0.23, 1.77, 2.68, 0.095);
        box(iron, 0, 1.74, 0.31, 1.38, 1.4, 0.05);
        for (const j of [-1, 1])
          box(ivory, j * 0.35, 1.74, 0.35, 0.61, 1.32, 0.032);
        ball(gold, 0.69, 1, 0.38, 0.073, 0.073, 0.073);
        label(0, 3.03, 0.17, 1.45, 0.35, "EXIT");
      }
      if (Math.abs(x) > 0) {
        for (let j of [-1, 1]) {
          const dx = j * len * 0.244;
          if (!film) {
            box(wood, dx, 2.34, 0.072, len * 0.34, 2.19, 0.15);
            card(
              dx,
              2.34,
              0.16,
              len * 0.32,
              2,
              paint(640, 448, landscape),
              true,
            );
            box(wood, dx, 2.34, 0.19, 0.073, 2, 0.075);
            box(wood, dx, 2.73, 0.19, len * 0.32, 0.072, 0.075);
            box(oak, dx, 1.29, 0.16, len * 0.36, 0.114, 0.34);
          } else {
            for (let u = -3; u <= 3; u++)
              box(red, dx + u * 0.34, 2.65, 0.19, 0.18, 4.87, 0.24);
            box(gold, dx, 2.29, 0.38, 0.55, 0.98, 0.14);
            box(ivory, dx, 2.29, 0.47, 0.39, 0.8, 0.06);
          }
        }
      }
    });
  }
  const ceiling = box(film ? iron : ivory, 0, H + 0.1, 0, w, 0.2, d);
  const lamps = [];
  if (!film)
    for (const x of [-W * 0.56, 0, W * 0.56])
      for (const z of [-D * 0.42, D * 0.5]) {
        group(x, z, 0, () => {
          lamps.push(parent);
          cyl(iron, 0, H - 0.46, 0, 0.025, 0.93);
          cyl(accent, 0, H - 0.93, 0, 0.38, 0.24);
          cyl(gold, 0, H - 1.07, 0, 0.39, 0.055);
          ball(0xffeda6, 0, H - 1.09, 0, 0.16, 0.13, 0.16);
        });
      }
  if (film) {
    const canvas = document.createElement("canvas");
    canvas.width = 896;
    canvas.height = 392;
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    box(iron, 0, 2.65, -D + 0.18, 10.85, 4.8, 0.22);
    card(0, 2.65, -D + 0.31, 10.5, 4.58, map, true);
    const g = canvas.getContext("2d");
    let last = -1;
    movie = (t) => {
      if (Math.floor(t * 12) === last) return;
      last = Math.floor(t * 12);
      landscape(g, 896, 392, t);
      g.fillStyle = "#092a39";
      g.font = "italic bold 50px Georgia";
      g.textAlign = "center";
      g.fillText("The Golden Coast", 448, 95);
      map.needsUpdate = true;
    };
    for (let s of [-1, 1])
      for (let j = 0; j < 8; j++)
        cyl(
          j % 2 ? red : 0x87172c,
          s * (5.36 + j * 0.2),
          2.55,
          -D + 0.44,
          0.18,
          5.1,
        );
    box(0xb83b44, 0, 0.012, 0, 2.05, 0.017, d);
    for (let s of [-1, 1])
      for (let j = -5; j < 6; j++)
        box(gold, s * 0.95, 0.024, j, 0.06, 0.014, 0.33);
  } else if (home) {
    label(
      -2.81,
      2.75,
      -D + 0.06,
      3.31,
      0.63,
      profiles.find((p) => p.home === key).name,
    );
    box(accent, -1.74, 0.014, 1.65, 3.5, 0.022, 3.9);
    box(ivory, -1.74, 0.028, 1.65, 3.24, 0.019, 3.62);
    box(accent, -1.74, 0.042, 1.65, 3.13, 0.015, 3.51);
  } else {
    label(
      0,
      3.2,
      -D + 0.07,
      5.84,
      0.84,
      gym ? "WEST END  /  TRAINING" : cafe ? "Cove Coffee" : "Blue Marlin",
      cafe ? "#124636" : "#153852",
    );
    if (!gym) {
      for (const x of [-4.38, 4.38])
        label(
          x,
          2.36,
          -D + 0.09,
          2.03,
          0.68,
          cafe
            ? x < 0
              ? "Latte   $4.50"
              : "House roast"
            : x < 0
              ? "Fresh pasta"
              : "Harbor lunch",
          "#243331",
        );
      if (cafe)
        for (let j = -4; j <= 4; j++)
          box(j % 2 ? accent : ivory, j * 0.27, 0.015, 1.14, 0.27, 0.024, 5.98);
    } else {
      for (const s of [-1, 1])
        box(0xf1b238, 0, 0.02, s * 1.12, 12, 0.018, 0.08);
    }
  }
  function mug(x, y, z) {
    cyl(ivory, x, y + 0.096, z, 0.108, 0.192);
    cyl(0x623420, x, y + 0.195, z, 0.09, 0.009);
    ball(ivory, x + 0.121, y + 0.103, z, 0.06, 0.05, 0.025);
  }
  function plate(x, y, z) {
    cyl(0xfffafa, x, y + 0.021, z, 0.228, 0.04);
    cyl(0xe6ad36, x, y + 0.061, z, 0.153, 0.044);
    for (let i = 0; i < 7; i++)
      ball(
        i % 2 ? 0xc9341e : green,
        x + 0.08 * Math.sin(i * 2.4),
        y + 0.093,
        z + 0.091 * Math.cos(i * 2.4),
        0.044,
        0.032,
        0.044,
      );
  }
  function vase(x, y, z) {
    cyl(0xc2663d, x, y + 0.13, z, 0.13, 0.28);
    for (let j = 0; j < 7; j++) {
      const a = j * 2.4;
      ball(
        j % 2 ? 0xe95344 : 0xffb737,
        x + 0.12 * Math.sin(a),
        y + 0.37 + 0.05 * Math.cos(a),
        z + 0.12 * Math.cos(a),
        0.099,
        0.095,
        0.093,
      );
    }
  }
  for (const item of room.items)
    group(item.x, item.z, item.a, () => {
      const { type, w, d } = item;
      switch (type) {
        case "counter":
          box(wood, 0, 0.55, 0, w, 1.1, d);
          box(ivory, 0, 1.1, 0, w + 0.14, 0.12, d + 0.16);
          if (restaurant) {
            box(accent, 0, 0.58, d / 2, w, 0.97, 0.055);
            for (let j = -3; j <= 3; j++)
              box(gold, j, 0.58, d / 2 + 0.04, 0.04, 0.97, 0.05);
            for (let j = 0; j < 3; j++) plate(j * 0.59 - 0.63, 1.16, 0);
            for (const x of [-2.5, 1.92]) {
              cyl(iron, x, 1.36, 0, 0.34, 0.4);
              cyl(0xb6b3ad, x, 1.57, 0, 0.36, 0.048);
              cyl(wood, x, 1.63, 0, 0.065, 0.1);
            }
            vase(3.25, 1.16, 0);
            break;
          }
          for (let j = -17; j <= 17; j++)
            box(oak, j * 0.21, 0.57, d / 2, 0.079, 0.91, 0.04);
          for (let j = 0; j < 5; j++) mug(j * 0.26 + 0.93, 1.16, 0);
          box(iron, -2.9, 1.51, 0, 1.12, 0.68, 0.62);
          box(accent, -2.9, 1.54, 0.25, 1.15, 0.52, 0.19);
          for (let j = 0; j < 3; j++)
            ball(gold, -3.2 + j * 0.3, 1.64, 0.35, 0.056, 0.056, 0.056);
          vase(2.99, 1.16, 0.11);
          break;
        case "shelves":
          for (let y of [1.34, 1.93]) {
            box(wood, 0, y, 0, w, 0.09, 0.52);
            for (let j = 0; j < Math.floor(w / 0.39); j++) {
              const x = -w / 2 + 0.26 + j * 0.38;
              if (restaurant) {
                cyl(j % 3 ? 0x31543d : 0x864635, x, y + 0.215, 0, 0.093, 0.34);
                cyl(0x31543d, x, y + 0.442, 0, 0.045, 0.12);
                cyl(ivory, x, y + 0.21, 0, 0.099, 0.126);
              } else if (j % 3 === 0) mug(x, y + 0.06, 0);
              else {
                cyl(j % 2 ? accent : 0xd16c41, x, y + 0.25, 0, 0.128, 0.38);
                cyl(oak, x, y + 0.46, 0, 0.135, 0.055);
              }
            }
          }
          break;
        case "plant":
          cyl(0xc67245, 0, 0.32, 0, 0.33, 0.64);
          cyl(oak, 0, 0.62, 0, 0.37, 0.1);
          for (let j = 0; j < 14; j++)
            ball(
              j % 2 ? green : 0x549144,
              0.26 * Math.cos(j * 2.4),
              1.04 + 0.25 * Math.sin(j),
              0.26 * Math.sin(j * 2.4),
              0.13,
              0.57,
              0.15,
              0.52,
              j * 2.4,
            );
          break;
        case "bistro":
        case "dining":
          cyl(iron, 0, 0.39, 0, 0.07, 0.78);
          cyl(iron, 0, 0.044, 0, 0.34, 0.08);
          if (restaurant) {
            box(0xfff8e3, 0, 0.755, 0, w, 0.19, d);
            box(0x254f68, 0, 0.85, 0, 0.41, 0.018, d + 0.025);
            for (const side of [-1, 1]) {
              plate(0.34 * side, 0.86, 0);
              box(0xb7b7ae, 0.36 * side, 0.87, 0.285, 0.244, 0.023, 0.035);
              cyl(0x4c8c9f, 0.35 * side, 0.962, -0.389, 0.077, 0.196);
            }
            vase(0, 0.86, -0.31);
            break;
          }
          cyl(oak, 0, 0.79, 0, 0.68, 0.11);
          mug(0.34, 0.85, 0.14);
          break;
        case "chair":
        case "seat":
          box(film ? red : wood, 0, 0.45, 0, w, 0.16, d);
          box(film ? red : accent, 0, 0.85, -d * 0.42, w, 0.91, 0.14);
          if (film)
            for (let j of [-1, 1])
              box(iron, j * 0.55, 0.57, 0, 0.13, 0.34, 0.91);
          for (let j of [-1, 1])
            for (let k of [-1, 1])
              box(iron, j * w * 0.39, 0.21, k * d * 0.37, 0.069, 0.42, 0.069);
          break;
        case "stage":
          box(iron, 0, 0.15, 0, w, 0.3, d);
          break;
        case "projector":
          box(wood, 0, 0.66, 0, w, 1.32, d);
          box(iron, 0, 1.52, 0, 0.89, 0.49, 0.67);
          solid(round, gold, 0, 1.52, -0.41, 0.13, 0.24, 0.13, PI / 2);
          break;
        case "treadmill":
          box(iron, 0, 0.113, 0, w, 0.226, d);
          box(0x55636a, 0, 0.231, 0, w - 0.24, 0.025, d - 0.096);
          for (const s of [-1, 1]) {
            box(0xb8c3bc, s * 0.61, 0.83, -0.86, 0.084, 1.23, 0.085);
            box(iron, s * 0.61, 1.13, -0.47, 0.1, 0.101, 0.97);
          }
          box(iron, 0, 1.39, -0.93, 1.22, 0.42, 0.17);
          box(0x54ded4, 0, 1.39, -0.831, 0.58, 0.24, 0.02);
          break;
        case "mat":
          box(accent, 0, 0.032, 0, w, 0.055, d);
          break;
        case "rack":
        case "weights":
          for (let h of [0.47, 0.94, 1.41]) {
            box(iron, 0, h, 0, w, 0.1, d);
            for (let j = -2; j <= 2; j++) {
              const x = j * w * 0.166,
                z = j * d * 0.166;
              box(0xc9d3cc, x, h + 0.18, z, 0.46, 0.078, 0.071);
              for (let k of [-1, 1])
                ball(
                  j % 2 ? iron : accent,
                  x + 0.16 * k,
                  h + 0.18,
                  z,
                  0.087,
                  0.14,
                  0.14,
                );
            }
          }
          break;
        case "bench":
          box(iron, 0, 0.3, 0, 0.31, 0.6, d);
          box(accent, 0, 0.68, 0, w, 0.18, d);
          break;
        case "bed":
          box(wood, 0, 0.29, 0, w, 0.58, d);
          box(ivory, 0, 0.65, 0, w, 0.24, d);
          box(accent, 0, 0.82, 0.38, w + 0.06, 0.18, d - 0.68);
          box(wood, 0, 0.86, -1.34, w, 1.48, 0.16);
          for (const side of [-1, 1])
            ball(0xfff5de, side * 0.51, 0.87, -0.91, 0.48, 0.17, 0.32);
          break;
        case "sofa":
          box(accent, 0, 0.35, 0, d, 0.62, w);
          box(accent, 0, 0.85, -0.49, d, 0.84, 0.3);
          for (let s of [-1, 1]) {
            box(accent, s * 1.39, 0.64, 0.04, 0.23, 0.4, 1.24);
            ball(ivory, s * 0.89, 0.85, -0.22, 0.33, 0.29, 0.24);
          }
          break;
        case "kitchen":
          box(oak, 0, 0.54, 0, w, 1.08, d);
          box(ivory, 0, 1.09, 0, w + 0.06, 0.095, d + 0.08);
          for (let j = -2; j <= 2; j++)
            box(accent, j * 0.85, 0.55, 0.396, 0.803, 0.93, 0.035);
          break;
        case "lowtable":
        case "desk": {
          const y = type === "desk" ? 0.82 : 0.47;
          box(oak, 0, y, 0, w, 0.1, d);
          for (const a of [-1, 1])
            for (const b of [-1, 1])
              box(wood, w * a * 0.4, y / 2, d * b * 0.4, 0.074, y, 0.074);
          mug(0, y + 0.05, 0);
          vase(0.34 * w, y + 0.05, 0.28 * d);
          if (type === "desk") {
            box(iron, -0.48, 1.14, -0.22, 0.92, 0.59, 0.05);
            box(0x6fc5c0, -0.48, 1.14, -0.19, 0.84, 0.51, 0.02);
          }
          break;
        }
      }
    });
  const light = new T.DirectionalLight(0xffe7bf, film ? 0.52 : 1.48);
  light.position.set(3, 8, 4);
  light.castShadow = true;
  Object.assign(light.shadow.camera, {
    left: -10,
    right: 10,
    bottom: -10,
    top: 10,
    near: 0.1,
    far: 32,
  });
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.bias = -0.00045;
  light.shadow.normalBias = 0.012;
  scene.add(
    light,
    new T.HemisphereLight(
      film ? 0xd5dbff : 0xfff8e3,
      0xffcab2,
      film ? 1.12 : 1.76,
    ),
  );
  const fill = new T.PointLight(film ? 0x83caff : 0xffcc83, film ? 29 : 6, 12);
  fill.position.set(0, 3, -D + 1.3);
  scene.add(fill);
  return {
    scene,
    update(eye, camera, t) {
      ceiling.visible = eye;
      ceiling.castShadow = false;
      lamps.forEach((l) => (l.visible = eye));
      sides.forEach(
        ({ node, x, z }) =>
          (node.visible =
            eye ||
            camera.position.x * x + camera.position.z * z < x * x + z * z),
      );
      movie?.(t);
    },
    dispose() {
      base.traverse((m) => {
        if (m.geometry && ![block, round, sphere].includes(m.geometry))
          m.geometry.dispose();
        if (m.material?.map) m.material.dispose();
      });
      mats.forEach((m) => m.dispose());
      textures.forEach((m) => m.dispose());
      light.shadow.dispose();
    },
  };
}
