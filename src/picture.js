// The valley as a picture book would draw it, for Mission Control. The build
// paints it once from the same land, roads and roofs as the 3D town.
import {
  blocks,
  cabins,
  hut,
  roads,
  piers,
  stream,
  shore,
  plaza,
  pool,
  pitch,
  allotment,
  pasture,
  footpath,
  spur,
  isle,
  cable,
  stables,
} from "./town.js";
import { height } from "./terrain.js";
import { trees, random } from "./nature.js";
import { sheet } from "./valley-sheet.js";

const n = (v) => +v.toFixed(1);
const line = (list) => "M" + list.map(([x, z]) => n(x) + " " + n(z)).join("L");
const bands = [
  [9, "#b9d98d"],
  [24, "#a6cb80"],
  [50, "#8fba79"],
  [90, "#7fa67c"],
  [140, "#8d9f93"],
  [190, "#a9b3b3"],
  [240, "#cfd9dc"],
  [280, "#f4f8fa"],
];
const step = 6;

// Everything above one height, as closed loops with the corners rubbed off.
export function above(level) {
  const cols = Math.ceil(sheet.w / step) + 3,
    rows = Math.ceil(sheet.h / step) + 3,
    at = (c, r) => [sheet.x + (c - 1) * step, sheet.y + (r - 1) * step],
    tall = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const [x, z] = at(c, r);
      const rim = !r || !c || r === rows - 1 || c === cols - 1;
      tall.push(rim || z > shore(x) ? -1 : height(x, z) - level);
    }
  const next = new Map(),
    point = new Map();
  // An edge is named by its lower corner, so neighbors agree on it.
  const cross = (a, b) => {
    const id = Math.min(a, b) + "/" + Math.max(a, b);
    if (!point.has(id)) {
      const [p, q] = [a, b].map((k) => at(k % cols, Math.floor(k / cols))),
        t = tall[a] / (tall[a] - tall[b]);
      point.set(id, [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
    return id;
  };
  for (let r = 0; r < rows - 1; r++)
    for (let c = 0; c < cols - 1; c++) {
      const k = r * cols + c,
        ring = [k, k + 1, k + cols + 1, k + cols],
        enter = [],
        leave = [];
      ring.forEach((a, i) => {
        const b = ring[(i + 1) % 4];
        if (tall[a] > 0 && tall[b] <= 0) leave.push(cross(a, b));
        if (tall[a] <= 0 && tall[b] > 0) enter.push(cross(a, b));
      });
      leave.forEach((id, i) => next.set(id, enter[i]));
    }
  let d = "";
  while (next.size) {
    const start = next.keys().next().value,
      loop = [];
    for (let id = start; next.has(id);) {
      loop.push(point.get(id));
      const to = next.get(id);
      next.delete(id);
      id = to;
    }
    if (loop.length < 6) continue;
    const mid = (i) => {
      const a = loop[i % loop.length],
        b = loop[(i + 1) % loop.length];
      return n((a[0] + b[0]) / 2) + " " + n((a[1] + b[1]) / 2);
    };
    d += "M" + mid(0);
    for (let i = 1; i <= loop.length; i++) {
      const [x, z] = loop[i % loop.length];
      d += "Q" + n(x) + " " + n(z) + " " + mid(i);
    }
    d += "Z";
  }
  return d;
}

const roofs = {
  home: ["#e8785a", "#c95a45"],
  shop: ["#f0b04a", "#cf8a30"],
  hall: ["#7d8fd0", "#5f6fb0"],
};
function house(b) {
  const [light, dark] = roofs[b.kind] ?? roofs.shop,
    w = b.w + 1.4,
    d = b.d + 1.4;
  return (
    `<g transform="translate(${n(b.x)} ${n(b.z)}) rotate(${n((-b.a * 180) / Math.PI)})">` +
    `<rect x="${n(-w / 2)}" y="${n(-d / 2)}" width="${n(w)}" height="${n(d / 2)}" fill="${light}"/>` +
    `<rect x="${n(-w / 2)}" y="0" width="${n(w)}" height="${n(d / 2)}" fill="${dark}"/>` +
    `<path d="M${n(-w / 2)} 0H${n(w / 2)}" stroke="#fff3dc" stroke-width=".7"/>` +
    `<rect x="${n(w / 4)}" y="${n(-d / 3)}" width="1.7" height="1.7" fill="#6b4a48"/></g>`
  );
}
const slab = (x, z, w, d, fill, more = "") =>
  `<rect x="${n(x - w / 2)}" y="${n(z - d / 2)}" width="${n(w)}" height="${n(d)}" rx="1.5" fill="${fill}" ${more}/>`;

export function paint() {
  const right = sheet.x + sheet.w,
    bottom = sheet.y + sheet.h,
    coast = [];
  for (let x = sheet.x - 6; x <= right + 6; x += 4) coast.push([x, shore(x)]);
  const land = (drop) =>
    line(coast.map(([x, z]) => [x, z + drop])) +
    `L${right + 6} ${sheet.y}L${sheet.x - 6} ${sheet.y}Z`;
  const homes = [...blocks, ...cabins, { ...hut, kind: "shop" }].filter(
      (b) => b.w,
    ),
    ways = Object.values(roads);
  // The planted woods stop where the town does. The picture lets them run on.
  const wood = trees.filter(([, x, z]) => z > sheet.y && z < shore(x) + 2);
  for (let x = sheet.x; x < right; x += 6.5)
    for (let z = sheet.y; z < bottom; z += 6.5) {
      const r = random(x * 31 + z * 7),
        p = x + r() * 6,
        q = z + r() * 6,
        h = height(p, q);
      if (
        Math.abs(p) > 150 &&
        q < shore(p) - 5 &&
        h < 60 + r() * 70 &&
        r() < 0.62
      )
        wood.push([r() < 0.2 ? "birch" : "pine", p, q]);
    }
  const crowns = (pine, [dx, dz], size) =>
    wood
      .filter(([kind]) => pine === /pine|spruce|fir|larch/.test(kind))
      .map(([, x, z]) => `M${n(x + dx)} ${n(z + dz)}h.1`)
      .join("") + `" stroke-width="${size}`;
  const tree = (d, color) => `<path d="${d}" stroke="${color}"/>`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${sheet.x} ${sheet.y} ${sheet.w} ${sheet.h}" width="${sheet.w * 3}" height="${sheet.h * 3}">` +
    `<rect x="${sheet.x}" y="${sheet.y}" width="${sheet.w}" height="${sheet.h}" fill="#4aa3bd"/>` +
    [
      [22, "#5bb1c7"],
      [12, "#74c2d2"],
      [5, "#9ad6dc"],
      [1.6, "#f3e3b5"],
      [-1.5, "#c9e39c"],
    ]
      .map(([drop, fill]) => `<path d="${land(drop)}" fill="${fill}"/>`)
      .join("") +
    bands
      .map(
        ([h, fill]) =>
          `<path d="${above(h)}" fill="${fill}" fill-rule="evenodd"/>`,
      )
      .join("") +
    `<circle cx="${isle.x}" cy="${isle.z}" r="${isle.r + 2}" fill="#f3e3b5"/><circle cx="${isle.x}" cy="${isle.z}" r="${isle.r}" fill="#a6cb80"/>` +
    slab(pasture.x, pasture.z, pasture.w, pasture.d, "#d5e8a0") +
    slab(allotment.x, allotment.z, allotment.w, allotment.d, "#b98d62") +
    `<path d="${[-3, -1, 1, 3].map((k) => `M${allotment.x - 5.5} ${allotment.z + k}h11`).join("")}" stroke="#7fb35f" stroke-width="1.1"/>` +
    `<g fill="none" stroke-linecap="round" stroke-linejoin="round">` +
    `<path d="${line(stream)}" stroke="#5bb1c7" stroke-width="4.6"/>` +
    [footpath, spur]
      .map(
        (p) =>
          `<path d="${line(p)}" stroke="#fff6dd" stroke-width="1.5" stroke-dasharray="2.4 2.6"/>`,
      )
      .join("") +
    ways
      .map((r) =>
        r.kind === "dirt"
          ? `<path d="${line(r.line)}" stroke="#fff6dd" stroke-width="1.6" stroke-dasharray="2.4 2.6"/>`
          : `<path d="${line(r.line)}" stroke="#fbeccb" stroke-width="${r.width + 1.4}"/>`,
      )
      .join("") +
    `</g>` +
    slab(plaza.x, plaza.z, plaza.w, plaza.d, "#fbeccb") +
    `<circle cx="6.4" cy="9.2" r="2.6" fill="#74c2d2" stroke="#d9c49a"/>` +
    slab(
      pitch.x,
      pitch.z,
      pitch.w,
      pitch.d,
      "#7cc06c",
      'stroke="#fff" stroke-width=".7"',
    ) +
    `<circle cx="${pool.x}" cy="${pool.z}" r="4" fill="#74c2d2" stroke="#fff6dd"/>` +
    piers
      .map(
        (p) =>
          `<path d="M${p.x} ${n(p.from)}V${n(p.to)}${p.tee ? `M${p.x - p.tee / 2} ${n(p.to - 1.5)}h${p.tee}` : ""}" stroke="#a87a50" stroke-width="${p.w}"/>`,
      )
      .join("") +
    `<g stroke-linecap="round">` +
    tree(crowns(false, [1.1, 1.3], 5.4), "#5e8a5a") +
    tree(crowns(false, [0, 0], 5), "#79b161") +
    tree(crowns(false, [-0.7, -0.8], 2.2), "#9bcb77") +
    tree(crowns(true, [1, 1.2], 4.6), "#3f6f5c") +
    tree(crowns(true, [0, 0], 4.2), "#4f8a6b") +
    tree(crowns(true, [-0.6, -0.7], 1.6), "#76ab82") +
    `</g>` +
    `<g fill="#20304a" opacity=".22">` +
    homes
      .map(
        (b) =>
          `<rect x="${n(-b.w / 2)}" y="${n(-b.d / 2)}" width="${n(b.w + 1.4)}" height="${n(b.d + 1.4)}" transform="translate(${n(b.x + 1.8)} ${n(b.z + 2)}) rotate(${n((-b.a * 180) / Math.PI)})"/>`,
      )
      .join("") +
    `</g>` +
    homes.map(house).join("") +
    slab(stables.x, stables.z, 8, 5, "#a86a4a") +
    `<path d="${line([cable.from, cable.to])}" stroke="#2a3557" stroke-width=".7" opacity=".7"/>` +
    `</svg>`
  );
}
