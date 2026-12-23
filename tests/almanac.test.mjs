import test from "node:test";
import assert from "node:assert/strict";
import {
  seasonAt,
  weatherAt,
  weekday,
  events,
  upcoming,
  eventAt,
  racer,
  raceTime,
  course,
  crew,
  courseLength,
} from "../src/almanac.js";
import { afloat } from "../src/water.js";
import { distance } from "../src/map.js";
test("a year has four seasons that melt into each other", () => {
  const seen = new Set();
  for (let t = 0; t < 28 * 1440; t += 30) {
    const s = seasonAt(t),
      sum = s.spring + s.summer + s.autumn + s.winter;
    seen.add(s.name);
    assert.ok(Math.abs(sum - 1) < 1e-9);
    const n = seasonAt(t + 30);
    assert.ok(Math.abs(n[s.name] - s[s.name]) < 0.1, "a jump at " + t);
  }
  assert.equal(seen.size, 4);
  assert.equal(seasonAt(600).name, "summer");
});
test("weather comes and goes, and never jumps", () => {
  let wet = 0,
    storm = 0,
    mist = 0,
    old = weatherAt(0);
  const n = 60 * 288;
  for (let i = 1; i <= n; i++) {
    const w = weatherAt(i * 5);
    for (const k of ["rain", "storm", "mist", "cloud", "wet"]) {
      assert.ok(w[k] >= 0 && w[k] <= 1, k);
      if (i % 288) assert.ok(Math.abs(w[k] - old[k]) < 0.5, k + " jumps");
    }
    wet += w.rain > 0.1;
    storm += w.storm > 0.3;
    mist += w.mist > 0.3;
    old = w;
  }
  assert.ok(wet / n > 0.03 && wet / n < 0.15, "rain " + wet / n);
  assert.ok(storm / n > 0.002, "storm " + storm / n);
  assert.ok(mist / n > 0.03, "mist " + mist / n);
  assert.ok(weatherAt(600, { weather: "storm" }).storm);
  assert.ok(weatherAt(600, { weather: "rain", season: "winter" }).snowing);
});
test("events come around every week, or once a year", () => {
  for (const e of events) {
    let on = 0;
    for (let t = 0; t < 28 * 1440; t += 5) on += eventAt(t, e.key) != null;
    const times = e.date != null ? 1 : 4 * (e.days?.length || 1);
    assert.equal(on, (times * (e.until - e.from)) / 5, e.key);
  }
  for (let t = 0; t < 14 * 1440; t += 97)
    for (const e of upcoming(t)) {
      if (e.date == null)
        assert.ok((e.days || [e.day]).includes(weekday(e.at)), e.key);
      const within = (e.date != null ? 28 : 7) * 1440;
      assert.ok(e.now ? eventAt(t, e.key) : e.at > t && e.at < t + within);
    }
});
test("the race runs on open water and everyone finishes", () => {
  assert.ok(courseLength > 150);
  const race = events.find((e) => e.key === "race");
  const winners = new Set();
  for (let day = 2; day < 60; day += 7) {
    const times = [];
    for (let k = 0; k < crew; k++) {
      times.push(raceTime(day, k));
      assert.ok(raceTime(day, k) < race.until - race.from);
      let old = null;
      for (let m = 0; m <= raceTime(day, k); m += 0.25) {
        const p = racer(day, k, m);
        assert.ok(afloat(p), `paddler ${k} at ${p}`);
        if (old) assert.ok(distance(p, old) < 2.6);
        old = p;
      }
      assert.ok(distance(old, course.finish) < 10);
    }
    assert.equal(new Set(times).size, crew, "no ties");
    winners.add(times.indexOf(Math.min(...times)));
  }
  assert.ok(winners.size > 1);
});
