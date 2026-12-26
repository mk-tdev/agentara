// The valley's calendar: seasons, weather and what is on this week. All of it
// follows from the town clock, so the server and every browser agree. `over`
// is what the visitor has asked for instead, as { season, weather }.
const clamp = (x) => Math.min(1, Math.max(0, x));
const ease = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
// A steady random number for a given day and question.
function chance(day, n) {
  let h = Math.imul(day + 71, 374761393) + Math.imul(n + 13, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export const dayOf = (t) => Math.floor(t / 1440);
export const week = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
// The town's first day was a Friday.
export const weekday = (t) => (((dayOf(t) + 5) % 7) + 7) % 7;
export const dayName = (t) => week[weekday(t)];

export const seasons = ["spring", "summer", "autumn", "winter"];
const long = 7;
// A year is four weeks, one to each season, and one melts into the next.
export function seasonAt(t, over) {
  const w = { spring: 0, summer: 0, autumn: 0, winter: 0 };
  if (seasons.includes(over?.season)) {
    w[over.season] = 1;
    return { ...w, name: over.season };
  }
  const at = (t / 1440 + long * 1 + 1) / long,
    n = Math.floor(at),
    late = ease(0.8, 1, at - n),
    name = seasons[n % 4];
  w[name] = 1 - late;
  w[seasons[(n + 1) % 4]] = late;
  return { ...w, name: late > 0.5 ? seasons[(n + 1) % 4] : name };
}

// Rain comes in spells, planned a day ahead: [from, until, strength, thunder].
function spells(day) {
  const list = [];
  if (chance(day, 1) < 0.44) {
    const from = 500 + chance(day, 2) * 640,
      strength = 0.35 + chance(day, 4) * 0.65;
    list.push([
      from,
      from + 80 + chance(day, 3) * 130,
      strength,
      strength > 0.6 && chance(day, 5) < 0.55 ? 1 : 0,
    ]);
  }
  // Now and then it rains in the small hours, and the morning is washed.
  if (chance(day, 6) < 0.25)
    list.push([90, 220 + chance(day, 7) * 100, 0.5, 0]);
  return list;
}
const rainAt = (t) => {
  const day = dayOf(t),
    m = t - day * 1440;
  let rain = 0,
    storm = 0,
    cloud = 0;
  for (const [a, b, k, thunder] of spells(day)) {
    const on = ease(a, a + 24, m) * (1 - ease(b - 24, b, m));
    rain = Math.max(rain, on * k);
    storm = Math.max(storm, on * thunder);
    // The sky closes in an hour ahead and clears slowly.
    cloud = Math.max(cloud, ease(a - 70, a, m) * (1 - ease(b, b + 60, m)));
  }
  return { rain, storm, cloud };
};
export const skies = ["clear", "mist", "rain", "storm"];
export function weatherAt(t, over) {
  const cold = seasonAt(t, over).winter > 0.5;
  let rain = 0,
    storm = 0,
    cloud = 0.12,
    mist = 0,
    wet = 0;
  if (skies.includes(over?.weather)) {
    const k = over.weather;
    if (k === "mist") [mist, cloud] = [1, 0.3];
    if (k === "rain") rain = 0.6;
    if (k === "storm") [rain, storm] = [0.85, 1];
    if (rain) [cloud, wet] = [1, 1];
  } else {
    const now = rainAt(t),
      day = dayOf(t),
      m = t - day * 1440;
    ({ rain, storm } = now);
    cloud = Math.max(0.08 + 0.35 * chance(day, 8), now.cloud);
    // Mist gathers on the lake before dawn and burns off by nine.
    if (chance(day, 9) < 0.62)
      mist =
        ease(240, 340, m) *
        (1 - ease(440, 560, m)) *
        (0.45 + 0.55 * chance(day, 10));
    for (let k = 0; k <= 27; k++)
      wet = Math.max(wet, clamp(rainAt(t - k * 3).rain * 1.5) * (1 - k / 27));
  }
  return {
    rain,
    storm,
    cloud,
    mist,
    wet: cold ? wet * 0.4 : wet,
    // The same clouds bring snow in winter, without the thunder.
    snowing: cold && rain > 0,
  };
}
// Enough to make people hurry, open umbrellas and stay off the mountain.
export const wetOut = (t, over) => weatherAt(t, over).rain > 0.18;
export function describe(t, over) {
  const w = weatherAt(t, over);
  if (w.snowing && w.rain > 0.1) return "Snowing";
  if (w.storm > 0.3) return "Thunderstorm";
  if (w.rain > 0.1) return w.rain > 0.6 ? "Rain" : "Light rain";
  if (w.mist > 0.3) return "Mist on the lake";
  if (w.cloud > 0.6) return "Overcast";
  return w.cloud > 0.3 ? "A few clouds" : "Clear";
}

// Which way the wind blows, as the direction it is heading, and how hard, 0–1.
// It backs and veers slowly, and freshens in the afternoon.
export function windAt(t) {
  const h = t / 60,
    noon = Math.max(0, Math.sin((((t % 1440) - 480) / 840) * Math.PI));
  return {
    a: 0.9 + Math.sin(h * 0.21) * 1.1 + Math.sin(h * 0.083 + 2) * 0.9,
    k: 0.42 + 0.3 * noon + 0.14 * Math.sin(h * 0.9) + 0.08 * Math.sin(h * 2.3),
  };
}

// Green light over the peak, on about half of the clear winter nights.
export function auroraAt(t, over) {
  // A night belongs to the evening it began.
  const night = dayOf(t - 720),
    m = (((t - 720) % 1440) + 1440) % 1440,
    asked = over?.season === "winter" && over?.weather === "clear";
  if (!asked && chance(night, 21) > 0.55) return 0;
  return (
    seasonAt(t, over).winter *
    ease(500, 580, m) *
    (1 - ease(870, 960, m)) *
    (asked ? 1 : 0.6 + 0.4 * chance(night, 22))
  );
}
// Cloud fills the valley below the summit on some mornings: after a clear,
// still night, and always when mist has been asked for.
export function cloudSeaAt(t, over) {
  const m = ((t % 1440) + 1440) % 1440,
    asked = over?.weather === "mist";
  if (!asked && (over?.weather || chance(dayOf(t), 23) > 0.45)) return 0;
  return (
    ease(255, 320, m) *
    (1 - ease(asked ? 620 : 540, asked ? 720 : 640, m)) *
    (1 - Math.min(1, weatherAt(t, over).rain * 4))
  );
}

// What is on, and when, every week.
export const events = [
  {
    key: "market",
    title: "Saturday market",
    day: 6,
    from: 540,
    until: 800,
    place: "plaza",
    about: "Stalls on the square, and most of the town with a basket.",
  },
  {
    key: "race",
    title: "The boat race",
    day: 0,
    from: 900,
    until: 965,
    place: "dock",
    about: "Four kayaks, three buoys, one cup. Take a boat out and join in.",
  },
  {
    key: "lanterns",
    title: "Lantern night",
    day: 3,
    from: 1230,
    until: 1385,
    place: "pier",
    about: "Paper lanterns on the dark lake. Set one of your own on the water.",
  },
  {
    key: "concert",
    title: "Concert on the lawn",
    day: 5,
    from: 1150,
    until: 1260,
    place: "concert",
    about: "Kwame, Lars and friends at the bandstand. Chairs are set out.",
  },
  {
    key: "film",
    title: "Film night",
    day: 1,
    from: 1160,
    until: 1280,
    place: "cinema",
    about: "A silent one, with a piano. Daniel makes the popcorn.",
  },
  {
    key: "birthday",
    title: "Birthday cake",
    days: [2, 4],
    from: 925,
    until: 1015,
    place: "supper",
    about: "Cake at the long table in the park, for whoever is a year older.",
  },
  // Once a year each, counted in days from the first of spring.
  {
    key: "bonfire",
    title: "Midsummer bonfire",
    date: 10,
    from: 1220,
    until: 1360,
    place: "bonfire",
    about: "The tallest fire of the year, and dancing around it.",
  },
  {
    key: "supper",
    title: "Harvest supper",
    date: 16,
    from: 1040,
    until: 1150,
    place: "supper",
    about: "Everything the valley grew, on one long table.",
  },
  {
    key: "lights",
    title: "Winter lights",
    date: 26,
    from: 1190,
    until: 1320,
    place: "linden",
    about: "The old linden is lit, and people sing under it.",
  },
];
const year = long * 4;
export const dateOf = (t) => (((dayOf(t) + 8) % year) + year) % year;
const falls = (e, t) =>
  e.date != null
    ? dateOf(t) === e.date
    : (e.days || [e.day]).includes(weekday(t));
// Everyone has a birthday. Some days have two.
export const birthdate = (i) => (i * 11 + 5) % year;
export const birthdays = (t) =>
  Array.from({ length: 50 }, (_, i) => i).filter(
    (i) => birthdate(i) === dateOf(t),
  );
export const eventAt = (t, key) => {
  const m = t - dayOf(t) * 1440;
  return (
    events.find(
      (e) =>
        (!key || e.key === key) && falls(e, t) && m >= e.from && m < e.until,
    ) || null
  );
};
// The next time each event comes around, soonest first.
export function upcoming(t) {
  return events
    .map((e) => {
      let day = dayOf(t);
      while (!falls(e, day * 1440) || day * 1440 + e.until <= t) day++;
      const at = day * 1440 + e.from;
      return { ...e, at, now: t >= at };
    })
    .sort((a, b) => a.at - b.at);
}

// Two laps of nothing would be dull: out, across, and home along the front.
export const course = {
  start: [36, 90],
  buoys: [
    [85.4, 101.3],
    [41.4, 116.9],
    [-3.5, 98],
  ],
  // The line people take around them.
  turns: [
    [94, 101],
    [42, 122],
    [-10, 98],
  ],
  finish: [16, 84],
};
const marks = [course.start, ...course.turns, course.finish];
const legs = marks
  .slice(1)
  .map((p, i) => Math.hypot(p[0] - marks[i][0], p[1] - marks[i][1]));
export const courseLength = legs.reduce((a, b) => a + b);
// The four who race every Sunday.
export const paddlers = [
  "Ruben Costa",
  "Samuel Okafor",
  "Mei Tanaka",
  "Kenji Tanaka",
];
export const crew = paddlers.length;
// Town minutes each paddler needs. A different one wins every week.
export const raceTime = (day, k) => 46 + ((k * 3 + day * 5) % 8) * 1.1;
// Where paddler `k` is, `m` minutes after the start: [x, z, angle, progress].
export function racer(day, k, m) {
  const total = raceTime(day, k),
    u = clamp(m / total),
    // Nobody keeps an even pace.
    along =
      (u + 0.012 * Math.sin(u * 19 + k * 2) * Math.sin(u * Math.PI)) *
      courseLength;
  const at = (d) => {
    let i = 0;
    while (i < legs.length - 1 && d > legs[i]) d -= legs[i++];
    const [a, b] = [marks[i], marks[i + 1]],
      f = Math.min(1, d / legs[i]);
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  };
  // Cut the corners a little, and hold separate lines.
  const p = [0, 0];
  for (const d of [-5, -2.5, 0, 2.5, 5]) {
    const q = at(Math.min(courseLength, Math.max(0, along + d)));
    p[0] += q[0] / 5;
    p[1] += q[1] / 5;
  }
  const a = at(Math.max(0, along - 9)),
    b = at(Math.min(courseLength, along + 9)),
    angle = Math.atan2(b[0] - a[0], b[1] - a[1]),
    // Everyone rounds the buoys on the outside.
    side = k * 1.4;
  return [
    p[0] + Math.cos(angle) * side,
    p[1] - Math.sin(angle) * side,
    angle,
    u,
  ];
}
