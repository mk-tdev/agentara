// All footprints, entrances, roads and public spaces share the same X/Z coordinates.
export const bounds = { west: -70, north: -63, south: 36 };
export const coast = (z) => 8.85 - 0.65 * z;
export const bridges = [-47, -16, 14];
export const canal = -34;
export const blocks = [];
export const roads = [
  ...bridges.map((z) => [-69, z, Math.floor(coast(z) - 4), z]),
  [-53, -62, -53, -19],
  [-53, 11, -53, 35],
  [-15, -62, -15, -20],
  [-17.9, -16, -17.9, 13],
  [-15, 14, -15, 30],
  [7, -62, 7, -22],
  [-15, -33, 19, -33],
];
export const districts = [
  ["Olive Heights", "olive", -54, -42],
  ["Civic Quarter", "hall", -11, -53],
  ["Sunrise Beach", "beach", 29, -39],
  ["Willow Park", "park", -53, -2],
  ["Market Lane", "bazaar", -23, -19],
  ["Fountain Square", "plaza", 0, 9],
  ["West End", "gym", -53, 24],
  ["Old Port", "port", -25, 25],
];
export const lots = {};
function plot(key, name, x, z, kind = "shop", w = 8, d = 6, h = 6) {
  const b = { key, name, x, z, w, d, h, kind };
  blocks.push(b);
  lots[key] = [x, z + d / 2 + 1.65, name];
}
const homeNames = [
  "Cedar",
  "Poppy",
  "Rose",
  "Palm",
  "Lemon",
  "Ivy",
  "Fig",
  "Sage",
  "Pear",
  "Apricot",
  "Jasmine",
  "Myrtle",
  "Dune",
  "Coral",
  "Shell",
  "Bay",
  "Sail",
  "Fern",
  "Birch",
  "Sunset",
  "Lilac",
  "Peach",
  "Pearl",
  "Ember",
  "Tide",
  "Lotus",
  "Pine",
  "Azure",
  "Hazel",
  "Cypress",
];
const streets = [
  [-65.5, -57],
  [-58.9, -57],
  [-47.5, -57],
  [-40.8, -57],
  [-65.5, -40],
  [-58.9, -40],
  [-47.5, -40],
  [-40.8, -40],
  [-65.5, -28],
  [-58.9, -28],
  [-47.5, -28],
  [-40.8, -28],
  [13, -57],
  [21, -57],
  [30, -57],
  [39, -57],
  [-25, -57],
  [-8, -57],
  [1, -57],
  [-24, -40],
  [-65.2, 20],
  [-58.5, 20],
  [-65.2, 29],
  [-58.5, 29],
  [-25, 2],
  [-24, 21],
  [-8, 9.5],
  [22, -28],
  [1, -20.4],
  [-66, -3],
];
streets.forEach(([x, z], i) =>
  plot(
    "house" + i,
    homeNames[i] + " House",
    x,
    z,
    "home",
    i === 26 ? 5.6 : 5.8,
    5,
    3.7 + (i % 3 === 0 ? 2.7 : 0),
  ),
);
plot("hall", "Town Hall", -5, -40, "hall", 13, 7, 7);
plot("library", "Public Library", -8, -20, "library", 9, 3, 5);
plot("clinic", "Bay Clinic", 14, -41, "clinic", 8, 6, 6);
plot("school", "Primary School", -24, -31, "school", 10, 7, 5);
plot("museum", "Maritime Museum", 14, -26, "library", 8, 5, 5);
plot("bakery", "Sunrise Bakery", -25, -22, "shop", 8, 4, 5);
plot("jeweler", "Goldleaf", 1, -28, "shop", 6, 4, 6);
plot("grocer", "Fresh Market", -9, -28, "shop", 6, 4, 5);
plot("studio", "Clay Studio", -25, 9, "shop", 7, 4, 4);
plot("gym", "West End Gym", -45, 20, "gym", 10, 6, 5);
plot("garage", "Cycle Works", -45, 29, "shop", 9, 4, 4);
plot("florist", "Petal & Stem", -64, 6, "shop", 8, 5, 5);
plot("books", "Open Books", -42, -10, "shop", 7, 5, 6);
plot("hotel", "Marina Hotel", 24, -41, "hotel", 8, 6, 9);
plot("fish", "Fish Market", -24, 29, "shed", 9, 5, 4);
plot("sail", "Sailing Club", -10, 20, "shed", 6, 5, 4);
plot("fire", "Fire Station", -25, -5.6, "fire", 7, 4, 5);
export const publicSpots = {
  olive: [-53, -45, "Olive Heights"],
  park: [-53, -2, "Willow Park"],
  court: [-45.5, 5, "Basketball Court"],
  pond: [-60, -3, "Lily Pond"],
  port: [-19, 25, "Old Port"],
  pier: [-43, 43, "Fisherman’s Pier"],
  quay: [-28, 38, "South Wharf"],
  garden: [-63, -11, "Community Garden"],
  canal: [-34, -16, "Canal Bridge"],
  beach: [36, -40, "Sunrise Beach"],
  light: [-16, 32, "Harbor Light"],
  bazaar: [-21, -18.6, "Market Lane"],
  stage: [-1, -52, "Music Pavilion"],
  sand: [27, -24, "Palm Beach"],
  surf: [32, -32, "Surf Club"],
  dock: [-34, 14, "Willow Bridge"],
};
export const beach = [8.85, 0, -Math.atan(0.65)];
export const dunes = [
  [-39, 11, 9],
  [-23, 9, 8],
  [-54, 9, 8],
];
export const piers = [
  [-43, 3.6, 11],
  [-28, 3.8, 8],
  [-62, 3, 7],
];
export const grove = [];
for (const x of [-68, -37.8, -30])
  for (const z of [-52, -34, -21, -12, 1, 9, 25, 32]) grove.push([x, z]);
for (const z of [-60, -51, -35, -26, 18, 29]) grove.push([-17.3, z]);
for (const x of [-67, -60, -55.7, -45, -39])
  for (const z of [-61, -33, -23]) grove.push([x, z]);
for (const x of [-66, -60, -55, -50, -44]) grove.push([x, 10]);
for (const x of [-66, -56, -50, -46]) grove.push([x, -13]);
grove.push(
  [-58, 1],
  [-53, 7],
  [-68, -8],
  [-52, -8],
  [-41, 0],
  [-49, -5],
  [-4, -51],
  [5, -50],
  [12, -50],
  [21, -51],
  [29, -51],
  [35, -51],
  [10, -36],
  [25, -35],
  [16, -20],
  [2, -35],
  [-13, 24],
  [-26, 16],
  [-6, 9],
);
export const umbrellas = [
  [36, -43],
  [33, -38],
  [30, -33],
  [28, -29],
  [24, -23],
  [39, -47],
  [41, -51],
];
export const parked = [
  [-61, -48.7, 0],
  [-44, -45.4, 0],
  [-13, -48.6, 0],
  [19, -45.5, 0],
  [-62, -17.6, 0],
  [-24, -14.4, 0],
  [-59, 15.6, 0],
  [-50, 12.4, 0],
  [-16.55, -39, 1],
  [-13.45, -25, 1],
  [8.6, -55, 1],
  [-16.35, 2, 1],
  [-13.45, 18, 1],
];

// Prices are integer cents. A pass is valid through the end of the final day.
export const products = {
  bakery: { item: "Almond croissant", price: 325, stock: 36 },
  grocer: { item: "Fruit basket", price: 575, stock: 25 },
  lunch: { item: "Harbor lunch", price: 1150, stock: 24 },
  gym: { item: "Seven-day membership", price: 1400, stock: 30, days: 7 },
  cinema: { item: "Cinema day ticket", price: 800, stock: 20, days: 1 },
  museum: { item: "Museum day pass", price: 550, stock: 25, days: 1 },
  florist: { item: "Dahlia bouquet", price: 850, stock: 15 },
  books: { item: "Local guidebook", price: 650, stock: 18 },
  jeweler: { item: "Silver pendant", price: 2200, stock: 8 },
  studio: { item: "Stoneware cup", price: 975, stock: 12 },
  fish: { item: "Catch of the day", price: 625, stock: 18 },
};
