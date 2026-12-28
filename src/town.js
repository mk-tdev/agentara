// The town plan. Units are meters: +x is east, +z is south toward the lake.
// The server and the renderer both read this file, so people never walk
// through something that is drawn, or bump into something that is not.
import { paths } from "./trails.js";
const TAU = Math.PI * 2;
export const local = ([x, z, a = 0], u, v) => [
  x + u * Math.cos(a) + v * Math.sin(a),
  z - u * Math.sin(a) + v * Math.cos(a),
];

// Lake. An ellipse with a gently wandering northern shoreline.
export const lake = { x: 0, z: 278, rx: 430, rz: 230 };
const wander = (x) => 4.5 * Math.sin(x * 0.035 + 0.6) + 2 * Math.sin(x * 0.09);
export const inland = (x, z) =>
  (Math.hypot((x - lake.x) / lake.rx, (z - lake.z) / lake.rz) - 1) * lake.rz +
  wander(x);
export const shore = (x) => {
  const e = 1 - wander(x) / lake.rz;
  return lake.z - lake.rz * Math.sqrt(Math.max(0, e * e - (x / lake.rx) ** 2));
};
export const bounds = { west: -152, east: 152, north: -372, south: 82 };
// Where the valley floor ends and the mountain begins.
export const foothill = -178;

// Catmull-Rom through hand-placed points, resampled about every meter.
export function curve(points, step = 1) {
  const out = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p = [points[i - 1] || points[i], points[i], points[i + 1]];
    p.push(points[i + 2] || points[i + 1]);
    const n = Math.max(
      1,
      Math.round(Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]) / step),
    );
    for (let j = 0; j < n; j++) {
      const t = j / n;
      out.push(
        [0, 1].map(
          (k) =>
            0.5 *
            (2 * p[1][k] +
              (p[2][k] - p[0][k]) * t +
              (2 * p[0][k] - 5 * p[1][k] + 4 * p[2][k] - p[3][k]) * t * t +
              (3 * p[1][k] - p[0][k] - 3 * p[2][k] + p[3][k]) * t ** 3),
        ),
      );
    }
  }
  out.push(points.at(-1).slice());
  return out;
}
const promenade = [];
for (let x = -122; x <= 116; x += 8) promenade.push([x, shore(x) - 7.5]);
const way = (name, kind, width, points) => ({
  name,
  kind,
  width,
  line: curve(points),
});
export const roads = {
  promenade: way("Lakeside Promenade", "paved", 3.6, promenade),
  main: way("Church Street", "cobble", 5, [
    [1, shore(1) - 7.5],
    [0, 30],
    [0, 19],
    [0, 6],
    [0, -8],
    [2, -24],
    [7, -42],
    [10, -56],
    [11.6, -65],
  ]),
  millWest: way("Mill Lane", "cobble", 4.4, [
    [0, 6],
    [-17, 6],
    [-40, 4],
    [-62, -2],
    [-88, -6],
    [-110, 0],
    [-122, 18],
    [-121, shore(-121) - 8],
  ]),
  millEast: way("Mill Lane", "cobble", 4.4, [
    [0, 6],
    [17, 6],
    [38, 8],
    [60, 4],
    [84, 4],
    [106, 10],
    [118, 26],
    [114, shore(114) - 7.5],
  ]),
  upperWest: way("Larch Lane", "paved", 3.8, [
    [7, -42],
    [-14, -45],
    [-38, -41],
    [-62, -44],
    [-86, -36],
    [-94, -20],
    [-88, -6],
  ]),
  upperEast: way("Larch Lane", "paved", 3.8, [
    [7, -42],
    [30, -43],
    [56, -39],
    [80, -36],
    [93, -18],
    [84, 4],
  ]),
  trail: way("Summit Trail", "dirt", 1.8, [
    [10, -56],
    [-6, -68],
    [-26, -86],
    [-22, -104],
    [-42, -118],
    [-34, -136],
    ...paths.summit,
  ]),
  falls: way("Falls Path", "dirt", 1.6, paths.falls),
  link: way("Falls Traverse", "dirt", 1.5, paths.link),
  // `later` ways were laid after the woods were planted.
  spring: { ...way("Spring Path", "dirt", 1.3, paths.spring), later: true },
  farm: way("Pasture Track", "dirt", 2.8, [
    [106, 10],
    [118, 0],
    [122, -14],
    [124, -34],
  ]),
  park: way("Park Walk", "gravel", 2, [
    [-40, 4],
    [-50, 14],
    [-66, 23],
    [-84, 21],
    [-104, 20],
    [-121, 26],
  ]),
};
export const plaza = { x: 0, z: 6, w: 35, d: 27 };
export const fountain = [6.4, 9.2];
export const linden = [-7.2, 0.2];

// A stream comes down from the mountain and crosses three lanes.
export const stream = curve([
  [78, -300],
  [66, -220],
  [70, -170],
  [56, -128],
  [50, -98],
  [45, -72],
  [42, -42],
  [46, -18],
  [43, 7],
  [47, 30],
  [47, shore(47) + 5],
]);
function crossing(name) {
  let best;
  for (const [i, p] of roads[name].line.entries())
    for (const [j, q] of stream.entries()) {
      const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (!best || d < best.d) best = { d, i, j, p };
    }
  const l = roads[name].line,
    a = l[Math.max(0, best.i - 2)],
    b = l[Math.min(l.length - 1, best.i + 2)];
  return {
    key: "bridge_" + name,
    x: best.p[0],
    z: best.p[1],
    a: Math.atan2(-(b[1] - a[1]), b[0] - a[0]),
    w: 9,
    d: roads[name].width + 0.8,
  };
}
export const bridges = ["upperEast", "millEast", "promenade"].map(crossing);
export const piers = [
  { key: "pier", x: 1, w: 3, from: shore(1) - 6.5, to: shore(1) + 27, tee: 11 },
  { key: "dock", x: 30, w: 2.4, from: shore(30) - 6, to: shore(30) + 15 },
  {
    key: "swim",
    x: -84,
    w: 2.4,
    from: shore(-84) - 6,
    to: shore(-84) + 13,
    tee: 7,
  },
  {
    key: "jetty",
    x: 88,
    w: 2.4,
    from: shore(88) - 6,
    to: shore(88) + 17,
    tee: 8,
  },
];
// The campfire on the shore, with split logs around its landward side.
export const campfire = { x: -62, z: shore(-62) - 3.3 };
export const logs = [-68, -22.5, 22.5, 68].map((deg) => {
  const a = (deg * Math.PI) / 180;
  return [campfire.x + 2.15 * Math.sin(a), campfire.z - 2.15 * Math.cos(a), -a];
});
// Past the end of the promenade, the reeds belong to two alligators.
export const cove = {
  x: 134,
  sign: [120.6, shore(120.6) - 4.4],
  buoy: [117, shore(117) + 13],
  bank: [131.5, shore(131.5) - 1.9],
  pool: [135, shore(135) + 11],
};

// Buildings. `a` turns the front door: 0 faces south, toward the lake.
export const blocks = [];
export const lots = {};
function plot(key, name, x, z, a, w, d, kind, extra = {}) {
  const b = { key, name, x, z, a, w, d, kind, floors: 2, ...extra };
  blocks.push(b);
  lots[key] = [...local([x, z, a], 0, d / 2 + 1.7), name];
  return b;
}
const S = 0,
  N = Math.PI,
  E = Math.PI / 2,
  W = -Math.PI / 2,
  square = { level: "plaza" };
plot("coffee", "Lakeside Café", -11, -12.8, S, 11, 9, "shop", {
  ...square,
  sign: "Lakeside Café",
  awning: "#8c3f2f",
});
plot("hall", "Town Hall", 11, -14, S, 13, 10, "hall", square);
plot("grocer", "Village Grocer", -23, -3, E, 9, 9, "shop", {
  ...square,
  sign: "Village Grocer",
  awning: "#4d6146",
});
plot("florist", "Petal & Stem", -23, 14.6, E, 8.5, 8, "shop", {
  ...square,
  sign: "Petal & Stem",
  awning: "#6d5b7b",
});
plot("books", "The Paper Heron", 23, -3, W, 9, 9, "shop", {
  ...square,
  sign: "The Paper Heron",
  awning: "#39566b",
});
plot("cinema", "Alpenglow Cinema", 25, 16, W, 11, 11, "cinema", {
  ...square,
  sign: "Alpenglow Cinema",
});
plot("lunch", "The Heron Inn", -10.4, 25.2, N, 14, 10, "inn", {
  ...square,
  floors: 3,
  sign: "The Heron Inn",
  awning: "#7c3b34",
});
plot("bakery", "Karim’s Bakery", 9.5, 24.2, N, 9.5, 8.5, "shop", {
  ...square,
  sign: "Karim’s Bakery",
  awning: "#b1843f",
});
plot("library", "Public Library", -41, -7, S, 12, 9, "civic", {
  sign: "Public Library",
});
plot("clinic", "Lakeview Clinic", 33.5, -4, S, 8.5, 9, "civic", {
  ...square,
  sign: "Lakeview Clinic",
});
plot("school", "Village School", 64, -10.5, S, 17, 10, "school", {
  sign: "Village School",
});
plot("workshop", "Keller Workshop", -66, -14, S, 12, 9, "barn", {
  floors: 1,
  sign: "Keller Workshop",
});
plot("gym", "Sports Hall", 68, 17.5, N, 15, 11, "barn", {
  floors: 1,
  sign: "Sports Hall",
});
plot("boathouse", "Boathouse", 27, 34.5, S, 11, 8, "barn", {
  floors: 1,
  sign: "Boathouse",
});
plot("church", "St. Anne’s Church", 14, -78, S, 10, 18, "church", {
  floors: 1,
});
plot("ranger", "Ranger Cabin", -31, -74, 2.2, 8, 7, "cabin", {
  floors: 1,
  sign: "Ranger Station",
});
plot("barn", "Huber’s Barn", 134, -22, W, 16, 11, "barn", { floors: 1 });

// Homes sit along the lanes, each with its own garden gate.
const homes = [
  ["Larch", "upperWest", 14, 1, 9, 8],
  ["Bellflower", "upperWest", 32, 1, 10, 8.5],
  ["Rowan", "upperWest", 51, 1, 9.5, 8.5],
  ["Gentian", "upperWest", 70, 1, 9, 8],
  ["Hazel", "upperWest", 97, -1, 9.5, 8],
  ["Juniper", "upperWest", 115, -1, 8.5, 8],
  ["Edelweiss", "upperWest", 20, -1, 9, 8],
  ["Alder", "upperWest", 38, -1, 9, 8],
  ["Clover", "upperWest", 56, -1, 8.5, 8],
  ["Willow", "upperWest", 76, -1, 9, 8],
  ["Thistle", "upperEast", 17, -1, 9, 8],
  ["Spruce", "upperEast", 52, -1, 9.5, 8.5],
  ["Foxglove", "upperEast", 69, -1, 9, 8],
  ["Elder", "upperEast", 85, 1, 9.5, 8],
  ["Bramble", "upperEast", 97, -1, 8.5, 8],
  ["Primrose", "upperEast", 21, 1, 9, 8],
  ["Aspen", "upperEast", 49, 1, 9, 8],
  ["Heather", "upperEast", 66, 1, 8.5, 8],
  ["Millstone", "millWest", 90, 1, 9, 8],
  ["Harbour", "millEast", 97, 1, 9, 8],
  ["Lantern", "millWest", 119, -1, 8.5, 8],
  ["Cedar", "millEast", 92, -1, 9, 8],
];
homes.forEach(([name, road, s, side, w, d], i) => {
  const r = roads[road],
    p = r.line[s],
    q = r.line[s + 2],
    len = Math.hypot(q[0] - p[0], q[1] - p[1]),
    // Outward normal from the lane toward the lot.
    n = [((q[1] - p[1]) / len) * side, (-(q[0] - p[0]) / len) * side],
    away = r.width / 2 + 5.4 + d / 2;
  plot(
    "house" + i,
    name + " House",
    p[0] + n[0] * away,
    p[1] + n[1] * away,
    Math.atan2(-n[0], -n[1]),
    w,
    d,
    "home",
    { floors: i % 4 === 2 ? 1 : 2, garden: true },
  );
});
plot("house22", "Huber Farmhouse", 113, -18, E, 11, 9, "home", {
  garden: false,
});
export const homeCount = 23;

export const publicSpots = {
  plaza: [0, 11, "Market Square"],
  water: [6.4, 13, "the fountain"],
  linden: [-7.2, 3.6, "the old linden"],
  pier: [1, shore(1) + 21, "Town Pier"],
  dock: [30, shore(30) + 9, "Boathouse Dock"],
  sea: [-14, shore(-14) - 7.5, "the lakefront"],
  overlook: [62, shore(62) - 7.5, "Heron Point"],
  park: [-62, 27, "Lakeside Park"],
  stage: [-70, 15, "the bandstand"],
  playground: [-94, 12, "the playground"],
  beach: [-92, shore(-92) - 3.4, "Pebble Beach"],
  garden: [-36, 20, "the allotments"],
  bridge: [38, 7.8, "Mill Bridge"],
  churchyard: [4, -72, "the churchyard"],
  lookout: [-56, -147, "Valley Lookout"],
  trailhead: [6.6, -58.6, "the trailhead"],
  falls: [53, -220.5, "Silver Falls"],
  eagle: [-101, -280.6, "Eagle Rock"],
  hut: [13.5, -337, "Heron Hut"],
  summit: [-51.4, -316.4, "Heron Peak"],
  clearing: [-23, -99, "the forest clearing"],
  farm: [125, -22, "Huber Farm"],
  pitch: [95, 24, "the football pitch"],
  campfire: [campfire.x - 2.7, campfire.z + 0.9, "the campfire"],
  jetty: [88, shore(88) + 15.4, "the fishing pier"],
  cove: [118.2, shore(118.2) - 4.2, "Alligator Cove"],
  orchard: [74, -60, "the orchard"],
};
export const bandstand = { x: -70, z: 9.5, r: 3.4 };
// Places added after the town was planted. They are kept apart so that the
// trees and gardens laid out around the first plan stay where they are.
export const cabins = [
  {
    key: "mycabin",
    name: "Your Cabin",
    x: -137,
    z: 43.5,
    a: 0,
    w: 8,
    d: 6.5,
    kind: "cabin",
    floors: 1,
  },
  {
    key: "sauna",
    name: "Lakeside Sauna",
    x: -131,
    z: 55.4,
    a: 0,
    w: 5.4,
    d: 4.6,
    kind: "cabin",
    floors: 1,
    sign: "Sauna",
  },
];
// Footpath from the end of the promenade to the cabin and the sauna.
export const footpath = curve([
  [-121.5, 53.4],
  [-126, 51.4],
  [-131, 50.2],
  [-137, 49.4],
]);
export const spur = curve([
  [-126, 51.4],
  [-126.9, 56],
  [-128.6, 59.4],
  [-131, 59.6],
]);
export const hammock = { x: -44, z: 31, a: 0, span: 3.6 };
export const telescope = [-58.4, -145.6];
// The island, out past the beach. No bridge, no pier, and not on the map.
export const isle = { x: -124, z: 114, r: 11, bench: [-126.4, 116.6, 0.5] };
// Trestles for the Saturday market, and the two fruit stands that never close.
export const trestles = [
  [9.2, -1, 0],
  [13.4, -1, 0],
  [-13.8, 0.8, 0],
];
export const stands = [
  [12.4, 16.2, -0.5],
  [-14.6, 10.6, 1.4],
];
// Pleasures added later still.
export const rink = { x: -38, z: shore(-38) + 9.4, rx: 17, rz: 8.6 };
export const porch = {
  bench: [-134.7, 47.55, 0],
  stove: [-133.15, 47.5],
};
export const rail = [124, -16.5];
// Where Church Street ends and both trails begin: horses for hire by the day.
export const stables = {
  key: "stables",
  name: "Riding Stables",
  x: 0.2,
  z: -53.6,
  a: Math.PI / 2,
  w: 8.4,
  d: 4.4,
  kind: "stable",
};
export const sledRun = { from: [-35, -135], to: [-35, -80] };
export const bonfire = { x: -112, z: 24, r: 1.25 };
export const longTable = { x: -84, z: 26, w: 7.6, d: 0.95 };
export const rows = { x: -69.6, z: 19.4 };
export const wreck = [-68, shore(-68) + 19, 0.7];
export const laterSpots = {
  ...Object.fromEntries(
    cabins.map((b) => [
      b.key,
      [...local([b.x, b.z, b.a], 0, b.d / 2 + 1.7), b.name],
    ]),
  ),
  hammock: [hammock.x, hammock.z - 1.5, "the hammock"],
  market: [9.2, 0.6, "the market stalls"],
  concert: [rows.x, rows.z + 6.4, "the concert lawn"],
  bonfire: [bonfire.x, bonfire.z + 6.4, "the midsummer field"],
  supper: [longTable.x, longTable.z + 2.6, "the long table"],
  rink: [rink.x, shore(rink.x) - 1.2, "the skating cove"],
  sledding: [sledRun.from[0], sledRun.from[1] - 1, "the sled run"],
  cave: [50, -224.1, "the cave behind the falls"],
  spring: [28.7, -177.4, "the hot spring"],
  balloon: [115.6, 22.9, "the balloon meadow"],
  cablecar: [28.4, -63.6, "the cable car"],
  cabletop: [4.6, -338.4, "the top of the cable car"],
  ferrata: [55.6, -223.6, "the Silver Falls ferrata"],
  canyon: [57, -221.2, "the canyon"],
  stables: [5.2, -53.4, "the riding stables"],
};
// Warm water comes up here all year, on a ledge above the woods.
export const pool = { x: 33, z: -178.5, r: 3.1 };
// The balloon's meadow, the cable car's two ends, and the bicycle's rack.
export const field = { x: 119, z: 22 };
export const cable = { from: [32, -66], to: [-0.4, -335.4], over: 0.92 };
// Yellow boards for the newer places: title, line below, and where they stand.
export const boards = [
  ["Hot Spring", "A short walk along the hill", 6.7, -172.9, 0.35],
  ["Cable Car", "Up to Heron Hut", 26.4, -61.4, 0.5],
  ["Cable Car", "Down to the town", 5.4, -340.5, 0.9],
  ["Via Ferrata", "Clip on. 176 m up the rock", 57.9, -223.6, -0.75],
  ["Canyoning", "From the top, nine drops", 58.5, -220, -1],
  ["Balloon Meadow", "By day, in dry weather", 113.5, 23.7, -0.6],
  ["Riding Stables", "Horses for hire by the day", 6.5, -56.6, 0.5],
];
// Both stations stand on ground dug level for them.
export const platforms = [cable.from, cable.to].map(([x, z]) => ({
  x,
  z,
  w: 7.6,
  d: 6,
  lift: 0,
  fade: 3,
}));
// Food stalls on both sides of Church Street, where it comes down to the water.
export const hawkers = [
  [5.9, 32.8, -Math.PI / 2, 0xc9302c],
  [5.9, 36.4, -Math.PI / 2, 0x2f7fb8],
  [5.9, 40, -Math.PI / 2, 0xe0a526],
  [-5.3, 32.8, Math.PI / 2, 0xe0641e],
  [-5.3, 36.4, Math.PI / 2, 0x2f8a55],
  [-5.3, 40, Math.PI / 2, 0xc9302c],
];
export const bikeRack = [-26, shore(-26) - 10.6, 1.2];
// An old bell on the bottom of the lake.
export const sunkenBell = [-100, shore(-100) + 27];
// A dead tree the owl likes, three places rabbits live, and the otters' water.
export const snag = {
  x: -29,
  z: -95,
  a: 1.2,
  perch: (height) => [-28.2, height(-29, -95) + 3.05, -94.76],
};
export const warrens = [
  [96, 14],
  [-66, -70],
];
export const holt = [-96, shore(-96) + 11];
export const ledge = { x: 32.6, z: -178.5, w: 11, d: 9.5, lift: 0, fade: 6 };
export const pasture = { x: 133, z: -48, w: 34, d: 30, gate: 2.6 };
// Who lives in it: model, x, z, and which way they face.
export const cattle = [
  ["Cow_Brown_01", 127, -52, 0.6],
  ["Cow_Brown_01", 138, -44, 2.4],
  ["Cow_Brown_01", 142, -57, 4],
  ["Cow_Black_01", 131, -42, 5],
  ["Cow_Black_01", 122, -57, 1.4],
  ["Goat_White_01", 146, -40, 1],
  ["Goat_White_01", 144.5, -41.5, 3],
  ["Sheep_White_01", 146, -51, 2],
  ["Sheep_White_01", 148, -53, 0.4],
  ["Sheep_White_01", 145.4, -54, 5],
];
export const flats = [
  { x: -56, z: -150, w: 13, d: 11, lift: 3 },
  { x: -22, z: -101, w: 12, d: 10, lift: 0 },
  { x: 53, z: -221, w: 6, d: 5, lift: 0, high: true },
  { x: -101.5, z: -281.5, w: 6, d: 5, lift: 0.4, high: true },
  { x: 11, z: -338, w: 14, d: 10, lift: 0, high: true },
  { x: -52, z: -318, w: 7, d: 6.5, lift: -0.6, high: true },
  { x: campfire.x, z: campfire.z, w: 5.6, d: 3, lift: 0, fade: 2.2 },
];
export const hut = { x: 13.2, z: -340.4, w: 7, d: 4.6, a: 0 };
export const hutTable = [15.7, -334.6];
export const summitCross = [-54, -319.8];
export const pitch = { x: 95, z: 24, w: 26, d: 16 };
export const allotment = { x: -36, z: 25.5, w: 13, d: 8 };
// Boats pulled up on the grass: x, z, angle, color, length.
export const beached = [
  [33, shore(33) - 2.4, 1.9, 0xb98e63, 3.6],
  [-96, shore(-96) - 1.6, 1.2, 0x5e7f8c, 3.4],
];
export const benches = [
  ...[-108, -72, -54, -36, -20, 16, 60, 78, 96].map((x) => [
    x,
    shore(x) - 10.2,
    0,
  ]),
  [-5.2, 13.6, N],
  [-12, 4.2 + 6, E],
  [12.6, 1.4, W],
  [6.4, 3.9, S],
  [-58, 17, 0.4],
  [-78, 25.6, N],
  [-98, 15.6, E],
  [-60, -153, 0.2],
  [51, -219.8, 0.5],
  [-103.4, -282.6, 0.3],
  [7.2, -339.6, 0],
  [-54, -315.7, 0],
];
export const lamps = [];
for (const [name, gap, side] of [
  ["promenade", 21, -1],
  ["millWest", 23, 1],
  ["millEast", 23, -1],
  ["main", 17, 1],
  ["upperWest", 27, -1],
  ["upperEast", 27, 1],
]) {
  const { line, width } = roads[name];
  for (let i = 9; i < line.length - 5; i += gap) {
    const [p, q] = [line[i], line[i + 1]],
      l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    lamps.push([
      p[0] + ((q[1] - p[1]) / l) * side * (width / 2 + 0.55),
      p[1] - ((q[0] - p[0]) / l) * side * (width / 2 + 0.55),
      // Which street it lights, and which way the street is.
      name,
      (-(q[1] - p[1]) / l) * side,
      ((q[0] - p[0]) / l) * side,
    ]);
  }
}
export const cafeTables = [
  [-14.4, -4.6],
  [-7.6, -4.6],
  [-16, 16.2],
  [-7, 16.4],
];
// Prices are integer cents. A pass is valid through the end of the final day.
export const products = {
  bakery: { item: "Walnut loaf", price: 480, stock: 30 },
  grocer: { item: "Basket of apples", price: 575, stock: 25 },
  lunch: { item: "Lake trout supper", price: 1350, stock: 24 },
  gym: { item: "Seven-day pass", price: 1400, stock: 30, days: 7 },
  cinema: { item: "Evening ticket", price: 800, stock: 20, days: 1 },
  florist: { item: "Wildflower bunch", price: 850, stock: 15 },
  books: { item: "Trail guide", price: 650, stock: 18 },
  hut: { item: "Barley soup", price: 750, stock: 20 },
  market: { item: "Honey cake", price: 350, stock: 30 },
  // A full day from the moment you pay, rather than until midnight.
  stables: {
    item: "Horse for a day",
    price: 1800,
    stock: 8,
    days: 1,
    rolling: true,
  },
};

// Where the bears are usually to be found: off the trail, but in sight of it.
export const bearHomes = [
  [-44, -98],
  [-14, -119],
  [-56, -128],
];
// Warning boards: what for, x, z, and the way each one faces.
export const warnings = [
  ["bear", 4.4, -61.6, 0.2],
  ["deer", -15.2, -72.8, 0.92],
  ["bear", -43.7, -117.6, 0.24],
  ["bear", 14.9, -116.8, 0.3],
  ["edge", -58.5, -143.6, -2.6],
  ["bear", 16, -165.1, 0.69],
  ["deer", 84, -57, 0.4],
  ["rocks", 20.7, -203.6, 0.3],
  ["rocks", -82.2, -281.4, -1.86],
  ["edge", -64.2, -284.6, 1.18],
  ["deep", -81.5, 42, Math.PI],
  ["deep", -89.5, 42.5, Math.PI],
  ["ice", -31, 43.2, Math.PI],
];
