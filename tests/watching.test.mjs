import test from "node:test";
import assert from "node:assert/strict";
import { profiles, spots } from "../src/map.js";
import {
  circles,
  entries,
  feeling,
  folds,
  headline,
  lobes,
  pack,
  settle,
  skull,
  stories,
  thoughts,
  ties,
  when,
} from "../src/mind.js";
import { above, paint } from "../src/picture.js";
import { sheet } from "../src/valley-sheet.js";

const petra = 28,
  yasmin = 14,
  day = 1440;
const world = (more = {}) => ({
  time: 2 * day + 600,
  speed: 1,
  plans: [],
  dialogues: [],
  feed: [],
  people: profiles.map(() => ({
    pos: [0, 0],
    status: "At Market Square",
    links: {},
    bonds: {},
    memory: [],
  })),
  ...more,
});
const line = (id, at, channel, note, kind = "message") => ({
  id,
  at,
  channel,
  kind,
  note,
});
const mind = (...recent) => ({
  journal: { recent, evidence: [], summaries: {} },
});

test("a conversation is one memory of one person, and machine excuses are not remembered", () => {
  const w = world(),
    t = w.time;
  w.people[petra].links[yasmin] = 12;
  w.people[petra].bonds[yasmin] = { spoken: 2, impression: "Kinder than most" };
  const all = thoughts(
    petra,
    mind(
      line(1, t - 300, "pair-14", "Petra Novak: Morning."),
      line(2, t - 298, "pair-14", "Yasmin Haddad: You found the lynx, then?"),
      line(
        3,
        t - 297,
        "pair-14",
        "With Yasmin Haddad · Repeated line withheld.",
        "outcome",
      ),
      line(4, t - 20, "pair-14", "Petra Novak: Back again."),
    ),
    w,
  );
  const talks = all.filter((v) => v.kind === "talk");
  assert.equal(talks.length, 2);
  const first = talks.find((v) => v.entries.length === 2);
  assert.equal(first.who, yasmin);
  assert.deepEqual(
    first.entries.map((e) => e.speaker),
    [petra, yasmin],
  );
  assert.match(first.label, /lynx/);
  assert.doesNotMatch(JSON.stringify(all), /withheld/);
  assert.equal(
    all.find((v) => v.lobe === "people" && v.who === yasmin).link,
    12,
  );
  assert.match(all.find((v) => v.lobe === "private").label, /Kinder than most/);
});

test("arrivals become places, and choices that led to them are left out", () => {
  const w = world();
  const all = thoughts(
    petra,
    mind(
      line(1, 600, "life", "Arrived at Silver Falls", "activity"),
      line(
        2,
        700,
        "life",
        "Heading to Ranger Cabin. Logging tracks.",
        "decision",
      ),
      line(3, 720, "life", "Started work at Ranger Cabin", "activity"),
      line(4, 900, "life", "Arrived at Silver Falls", "activity"),
      line(5, 1200, "life", "Came home", "activity"),
    ),
    w,
  );
  const places = all.filter((v) => v.lobe === "places");
  assert.equal(places[0].label, "Silver Falls");
  assert.equal(places[0].count, 2);
  assert.ok(places.some((v) => v.label === spots[profiles[petra].home][2]));
  assert.ok(!all.some((v) => /Heading/.test(v.label)));
});

test("the same line in every part of a journal is told once", () => {
  const e = line(7, 500, "life", "Bought a latte", "activity");
  const list = entries({
    recent: [e],
    evidence: [e],
    summaries: { life: { highlights: [{ id: 7, at: 500, line: e.note }] } },
  });
  assert.equal(list.length, 1);
  assert.equal(list[0].kind, "activity");
  assert.deepEqual(entries(undefined), []);
});

test("every thought fits inside the brain, clear of the face and of the others", () => {
  const list = Array.from({ length: 58 }, (_, k) => ({
    key: "k" + k,
    lobe: Object.keys(lobes)[k % 5],
    label: "x",
    weight: 0.3 + ((k * 7) % 10) / 14,
  }));
  for (const [w, h, hole, count] of [
    [1120, 900, 80, 58],
    [760, 800, 80, 58],
    [390, 480, 46, 30],
  ]) {
    const s = skull(w, h),
      few = list.slice(0, count),
      nodes = pack(few, s, hole);
    assert.equal(nodes.length, count);
    for (const a of nodes) {
      assert.ok(
        a.x - a.r > 0 && a.x + a.r < w && a.y - a.r > 0 && a.y + a.r < h,
      );
      assert.ok(Math.hypot(a.x - s.x, a.y - s.y) > hole);
      for (const b of nodes)
        if (a !== b)
          assert.ok(
            Math.hypot(a.x - b.x, a.y - b.y) > (a.r + b.r) * 0.8,
            `${w}: ${a.key} covers ${b.key}`,
          );
    }
    // Nothing new to think about, so nothing moves.
    const at = Object.fromEntries(nodes.map((v) => [v.key, v])),
      again = pack(few, s, hole, at);
    again.forEach((v) =>
      assert.ok(Math.hypot(v.x - at[v.key].x, v.y - at[v.key].y) < v.r),
    );
    assert.ok(folds(nodes, s).length > 150);
  }
});

test("faces make room for each other and stay on the picture", () => {
  const crowd = settle(
    Array.from({ length: 6 }, () => [300, 300]).concat([[-400, 90]]),
    40,
    800,
    600,
    70,
  );
  crowd.forEach(([x, y], i) => {
    assert.ok(x > 0 && x < 800 && y > 70 && y < 600);
    crowd.forEach(([p, q], j) => {
      if (i < j) assert.ok(Math.hypot(x - p, y - q) > 25);
    });
  });
});

test("the town is summed up in a sentence and only news is told", () => {
  const w = world({
    dialogues: [
      { id: "a", pair: [petra, yasmin], count: 1, start: 0, said: [] },
    ],
    feed: [
      {
        actor: 1,
        minute: 9,
        detail: { kind: "activity", text: "Arrived at the pier" },
      },
      {
        actor: 1,
        minute: 9,
        detail: { kind: "plan", plan: 4, other: 2, text: "Agreed to meet." },
      },
      {
        actor: 2,
        minute: 9,
        detail: { kind: "plan", plan: 4, other: 1, text: "Agreed to meet." },
      },
      {
        actor: 3,
        minute: 8,
        detail: {
          kind: "relationship",
          other: 4,
          before: 0,
          after: -2,
          text: "x",
        },
      },
    ],
  });
  assert.equal(headline(w), "Petra and Yasmin are talking.");
  const told = stories(w);
  assert.equal(told.length, 2);
  assert.deepEqual(told[0].who, [1, 2]);
  assert.match(told[1].text, /cooled toward/);
  assert.equal(circles(w)[0].live, true);
  assert.ok(circles(w).every((c) => c.who.length > 1 && c.name));
  for (const p of w.people) p.status = "Asleep";
  w.dialogues = [];
  assert.equal(headline(w), "Nearly everyone is asleep.");
});

test("a group shows a feeling that only one of them has", () => {
  const w = world();
  w.people[1].links[2] = 40;
  const list = ties([1, 2, 3], w.people);
  assert.equal(list.length, 1);
  assert.deepEqual([list[0].there, list[0].back], [40, 0]);
  assert.equal(feeling(40), "close");
  assert.equal(feeling(-30), "at odds");
});

test("times read the way people say them", () => {
  const now = day + 600;
  assert.equal(when(now, now), "just now");
  assert.equal(when(now - 20, now), "20 min ago");
  assert.equal(when(500, now), "yesterday 08:20");
  assert.equal(when(now + day, now), "tomorrow 10:00");
});

test("the picture is drawn from closed shapes within its own sheet", () => {
  const d = above(140);
  assert.equal(d.match(/M/g).length, d.match(/Z/g).length);
  const svg = paint();
  assert.ok(svg.startsWith("<svg") && svg.endsWith("</svg>"));
  assert.doesNotMatch(svg, /NaN|undefined/);
  assert.ok(svg.length < 6e5);
  for (const [x, z] of Object.values(spots).filter((s) => Math.abs(s[0]) < 300))
    assert.ok(z > sheet.y && z < sheet.y + sheet.h, x + " " + z);
});
