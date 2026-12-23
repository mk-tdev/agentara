// Outdoor spots where people settle down together: the campfire on the shore
// and the railless end of the fishing pier. Shared by the server and browser.
import {
  campfire,
  logs,
  piers,
  trestles,
  local,
  rows,
  longTable,
  bonfire,
  bandstand,
  rink,
  shore,
} from "./town.js";
import { pierAt } from "./map.js";
import { afloat } from "./water.js";
// The fire is lit at half past six and left to die down at half past eleven.
export const lit = (minute) => minute >= 1110 && minute < 1410;
const jetty = piers.find((p) => p.key === "jetty");
const ring = logs.flatMap(([x, z, a]) =>
  [-0.38, 0.38].map((u) => {
    const at = [x + u * Math.cos(a), z - u * Math.sin(a)],
      l = Math.hypot(at[0] - campfire.x, at[1] - campfire.z),
      // Step in from behind the log, clear of the flames.
      k = (l + 0.66) / l;
    return {
      at,
      pos: [
        campfire.x + (at[0] - campfire.x) * k,
        campfire.z + (at[1] - campfire.z) * k,
      ],
      angle: a,
      pose: "sit",
      status: "Sitting by the campfire",
    };
  }),
);
// Who sells what on Saturdays, in the order the stalls stand.
export const vendors = ["Karim Haddad", "Rosa Huber", "Henrik Lund"];
const stalls = trestles.flatMap((t, n) => [
  {
    pos: local(t, 0, -1.05),
    angle: t[2],
    pose: null,
    who: vendors[n],
    status: "Minding a market stall",
  },
  ...[
    [-0.8, 1.25],
    [0, 1.25],
    [0.8, 1.25],
    [0.5, 2.3],
  ].map(([u, v]) => ({
    pos: local(t, u, v),
    angle: t[2] + Math.PI,
    pose: null,
    status: "Browsing the market stalls",
  })),
]);
// Friday's players, and the chairs set out in front of them.
export const band = ["Kwame Mensah", "Lars Berg", "Samuel Okafor"];
const stage = [
    [-0.9, 0.5],
    [0.9, 0.3],
    [0, 1.5],
  ].map(([u, v], n) => ({
    pos: [bandstand.x + u, bandstand.z + v],
    angle: 0,
    pose: null,
    who: band[n],
    status: "Playing at the bandstand",
  })),
  chairs = [0, 1, 2].flatMap((j) =>
    [-3, -2, -1, 1, 2, 3].map((k) => {
      const at = [rows.x + k * 0.95, rows.z + j * 1.5];
      return {
        at,
        pos: [at[0], at[1] + 0.62],
        angle: Math.PI + Math.atan2(rows.x - at[0], 26) * -1,
        pose: "sit",
        status: "Listening to the concert",
      };
    }),
  );
export const chairSpots = chairs;
const table = [-1, 1].flatMap((s) =>
    [-3, -2, -1, 0, 1, 2, 3].map((k) => ({
      at: [longTable.x + k * 1.02, longTable.z + s * 0.78],
      pos: [longTable.x + k * 1.02, longTable.z + s * 1.72],
      angle: s > 0 ? Math.PI : 0,
      pose: "table",
      status: "At the long table",
    })),
  ),
  around = Array.from({ length: 16 }, (_, k) => {
    const a = (k / 16) * 2 * Math.PI,
      r = k % 2 ? 4.3 : 5.4;
    return {
      pos: [bonfire.x + Math.sin(a) * r, bonfire.z + Math.cos(a) * r],
      angle: a + Math.PI,
      pose: k % 2 ? "dance" : null,
      status: k % 2 ? "Dancing around the bonfire" : "Watching the bonfire",
    };
  });
export const gatherings = {
  concert: { stations: [...stage, ...chairs], room: 19 },
  supper: { stations: table, room: 12 },
  bonfire: { stations: around, room: 16 },
  rink: {
    stations: [-6, -3, 0, 3, 6].map((u) => ({
      pos: [rink.x + u, shore(rink.x + u) - 0.9],
      angle: 0,
      pose: "skate",
      status: "Skating on the cove",
    })),
    room: 5,
  },
  market: { stations: stalls, room: stalls.length },
  campfire: { stations: ring, room: 6 },
  jetty: {
    stations: [-2.9, -1.5].map((u) => ({
      pos: [jetty.x + u, jetty.to - 0.75],
      angle: 0,
      pose: "fish",
      status: "Fishing off the pier",
    })),
    room: 2,
  },
};
// Where a line would land, as [x, z, angle], if there is water within reach.
export function castFrom(p) {
  if (p.room) return null;
  const pier = pierAt(...p.pos);
  if (!pier || (pier.key !== "jetty" && !p.at)) return null;
  const from = p.at || p.pos,
    turns = p.at
      ? [0]
      : [0, 0.3, -0.3, 0.6, -0.6, 1, -1, 1.4, -1.4, 1.9, -1.9, 2.5, -2.5, 3.1];
  for (const t of turns) {
    const a = p.angle + t,
      out = (d) => [from[0] + Math.sin(a) * d, from[1] + Math.cos(a) * d];
    if (afloat(out(5.4)) && !pierAt(...out(2.3)) && !pierAt(...out(3.8)))
      return [...out(5.4), a];
  }
  return null;
}
// What lives in the lake: name, usual length in cm, and how often it bites.
export const species = [
  { kind: "perch", from: 14, to: 38, odds: 34 },
  { kind: "roach", from: 12, to: 30, odds: 24 },
  { kind: "whitefish", from: 25, to: 48, odds: 16 },
  { kind: "lake trout", from: 32, to: 78, odds: 15 },
  { kind: "Arctic char", from: 24, to: 52, odds: 9 },
  { kind: "pike", from: 48, to: 96, odds: 5 },
  // Finn and Ruben were right all along.
  { kind: "Gustav", from: 131, to: 131, odds: 1 },
];
export function bite(random = Math.random) {
  let n = random() * species.reduce((sum, f) => sum + f.odds, 0);
  const f = species.find((q) => (n -= q.odds) < 0) || species[0];
  return {
    kind: f.kind,
    cm: Math.round(f.from + (f.to - f.from) * random() ** 1.7),
  };
}
