import { profiles, spots } from "../src/map.js";
import { rooms, location } from "../src/rooms.js";
import { feasible, minutes } from "../src/hikes.js";
import { wetOut, weekday } from "../src/almanac.js";
import { products } from "../src/town.js";
import { asleep, dayOff } from "./simulation.mjs";

export function affordable(s, i, k) {
  const price = k === "coffee" ? 450 : products[k]?.price;
  return !price || s.wallets?.[i] >= price;
}

// These are flexible needs, not appointments. Only an arrival counts as
// visiting a place. A missed suggestion doesn't advance a script.
export function routine(s, i, visits = {}, project) {
  const t = Math.floor(s.time),
    day = Math.floor(t / 1440),
    minute = t % 1440,
    a = profiles[i],
    p = s.people[i],
    here = location(p);
  const duty =
    a.work &&
    !dayOff(a, i, t) &&
    !(a.work === "school" && [0, 6].includes(weekday(t)));
  const fromShift = duty ? minute - a.shift : null;
  const trip = (k) => Math.ceil(minutes(here, spots[k], a.pace));
  const awake = !asleep(a, minute);
  const workSoon =
    duty && fromShift < 0 && -fromShift <= Math.min(70, trip(a.work) + 8);
  const working = duty && fromShift >= 0 && fromShift < a.hours;
  const result = (kind, reason, place) => ({ kind, reason, place });
  if (!awake) return result("sleep", "Rest at home", a.home);
  if (workSoon)
    return result(
      "commute",
      "Get to " + spots[a.work][2] + " before " + (a.minor ? "class" : "work"),
      a.work,
    );
  if (working && !(fromShift > 220 && fromShift < 280 && p.last === a.work))
    return result("duty", a.task || a.job, a.work);
  if (a.child && minute > 1140)
    return result("home", "Spend the evening at home", a.home);
  const rain = wetOut(t, s.sky);
  const can = (k) =>
    spots[k] &&
    k !== p.last &&
    k !== a.work &&
    (!rain || rooms[k]) &&
    feasible(a, here, k, minute) &&
    affordable(s, i, k) &&
    (!duty ||
      fromShift >= 0 ||
      trip(k) + minutes(spots[k], spots[a.work], a.pace) + 25 < -fromShift);
  const last = (k) => visits[k] ?? -10000;
  const leastRecent = (keys) =>
    keys.filter(can).sort((a, b) => last(a) - last(b))[0];
  const meal =
    minute < 620 ? ["bakery", "coffee"] : ["lunch", "grocer", "bakery"];
  const since = day * 1440 + (minute < 620 ? 0 : minute < 980 ? 650 : 980);
  const mealTime =
    (minute >= 400 && minute < 575) ||
    (minute >= 680 && minute < 845) ||
    (minute >= 1040 && minute < 1190);
  if (
    (mealTime || working) &&
    !a.child &&
    !meal.some((k) => last(k) >= since || k === p.last)
  ) {
    const spot = leastRecent([...meal].sort((a, b) => trip(a) - trip(b)));
    if (spot)
      return result(
        "break",
        working
          ? "Take a break before returning to work"
          : "Stop for food or a drink",
        spot,
      );
  }
  if (minute > 1140 && p.last !== a.home && last(a.home) < day * 1440 + 1050)
    return result("home", "Wind down at home", a.home);
  if (
    project?.status === "active" &&
    t - last(project.place) > 120 &&
    (!a.child || a.likes.includes(project.place)) &&
    can(project.place)
  )
    return result("project", "Continue a personal project", project.place);
  const favorite = leastRecent(a.likes.filter((k) => t - last(k) > 120));
  if (favorite)
    return result("interest", "Make time for a personal interest", favorite);
  return result(
    "free",
    "Find a change of scene",
    leastRecent(["library", "park", "plaza", "coffee", a.home]),
  );
}

// A cafe stop, a hike and a film need different amounts of time. A model
// suggests a duration. The simulation owns movement and the actual wait.
export function visitMinutes(key, requested, staying) {
  const limit = staying
    ? 25
    : key === "cinema"
      ? 150
      : key.startsWith("house")
        ? 65
        : ["coffee", "grocer", "bakery", "florist", "books"].includes(key)
          ? 25
          : rooms[key]
            ? 60
            : 45;
  return Math.max(10, Math.min(limit, requested));
}
