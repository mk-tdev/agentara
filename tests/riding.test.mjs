import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { openStore } from "../server/store.mjs";
import { fresh, simulation } from "../server/simulation.mjs";
import { riders, outings, mountOf } from "../server/riders.mjs";
import { steer } from "../server/movement.mjs";
import {
  balk,
  bridle,
  rideway,
  route,
  spots,
  distance,
  segment,
  visitorId,
  profiles,
  ice,
} from "../src/map.js";
import { roads, rink, products, pitch } from "../src/town.js";
import { roadAt, height } from "../src/terrain.js";
import { stable, hired } from "../src/delights.js";

async function valley(t, time = 700) {
  let s;
  const store = await openStore(
    null,
    (buyer) => {
      const p = s.people[buyer];
      return { pos: p.pos, room: p.room, time: s.time };
    },
    new PGlite(),
  );
  t.after(() => store.close());
  s = fresh(time);
  Object.assign(s, await store.balances(), { sky: { weather: "clear" } });
  const sim = simulation(s, store),
    me = s.people[visitorId];
  sim.command({ action: "enter" });
  const buy = (i = visitorId) => sim.order(i, crypto.randomUUID(), "stables");
  return { s, sim, me, buy };
}

test("the trails can be ridden from town to the hut, and no farther", () => {
  const start = spots.stables;
  for (const k of ["clearing", "lookout", "falls", "eagle", "hut", "spring"]) {
    const way = rideway(start, spots[k]);
    assert.ok(way.length, k);
    let from = start;
    for (const p of way) {
      assert.ok(segment(bridle, from, p), k);
      from = p;
    }
    assert.ok(distance(from, spots[k]) < 0.1, k);
  }
  assert.ok(route(start, spots.summit).length, "on foot it is still there");
  assert.deepEqual(rideway(start, spots.summit), []);
  assert.equal(balk(roads.trail.line.at(-40)), "steps");
});
test("no horse on the lake, a pier, the ice or an open mountainside", () => {
  for (const k of ["pier", "dock", "jetty"]) {
    assert.equal(balk(spots[k]), "water", k);
    assert.deepEqual(rideway(spots.stables, spots[k]), [], k);
  }
  for (let z = 60; z < 400; z += 20) assert.ok(!bridle([0, z]), "lake " + z);
  ice.on = true;
  assert.ok(!bridle([rink.x, rink.z]));
  ice.on = false;
  // High ground is for the trail alone, give or take a stride.
  for (let x = -150; x < 150; x += 3)
    for (let z = -370; z < -120; z += 3)
      if (height(x, z) > 40 && roadAt(x, z).d > 9)
        assert.ok(!bridle([x, z]), [x, z].join());
});
test("steering cannot take a horse up the slope or into the water", () => {
  const s = { people: [], riding: true };
  const me = { pos: [0, 0], room: null };
  s.people[visitorId] = me;
  const ride = (from, keys) => {
    me.pos = from.slice(0, 2);
    for (let i = 0; i < 1200; i++) steer(s, me, keys, 0.05, true);
    return me.pos;
  };
  for (let n = 0; n < visitorId; n++)
    s.people[n] = { pos: [900, 900 + n], room: null };
  const up = ride([-23, -99], [0, -1]);
  assert.ok(height(...up) < 45, "stopped at " + height(...up));
  const shore = ride([pitch.x, pitch.z], [0, 1]);
  assert.ok(bridle(shore) && height(...shore) > 0);
});
test("a day's rental is paid for once and lasts a full day", async (t) => {
  const { s, sim, me, buy } = await valley(t, 1100);
  me.pos = [stable.x, stable.z];
  assert.match(sim.command({ action: "mount" }), /Rent the horse/);
  me.pos = spots.plaza.slice(0, 2);
  assert.ok((await buy()).error, "not from across town");
  me.pos = spots.stables.slice(0, 2);
  const before = s.wallets[visitorId];
  assert.ok(!(await buy()).error);
  assert.equal(before - s.wallets[visitorId], products.stables.price);
  assert.equal(s.vendors.stables.expires, 1100 + 1440);
  assert.ok((await buy()).admitted);
  assert.equal(before - s.wallets[visitorId], products.stables.price);
  assert.equal(sim.command({ action: "mount" }), undefined);
  assert.ok(s.riding);
  // The server holds the same line, whatever a browser reports.
  me.pos = [-23, -99];
  const wild = [];
  for (let a = 0; a < 6.3; a += 0.2)
    for (const base of [spots.lookout, spots.eagle]) {
      const q = [base[0] + Math.sin(a) * 3.3, base[1] + Math.cos(a) * 3.3];
      if (!bridle(q)) wild.push([base, q]);
    }
  assert.ok(wild.length);
  for (const [base, q] of wild) {
    me.pos = base.slice(0, 2);
    sim.command({ action: "move", pos: q, angle: 0, room: null });
    assert.deepEqual(me.pos, base.slice(0, 2));
  }
  me.pos = spots.stables.slice(0, 2);
  assert.match(sim.command({ action: "visit", i: "summit" }), /can’t get/);
  assert.ok(s.riding);
  sim.command({ action: "visit", i: "clearing" });
  for (let n = 0; me.trip && n < 9000; n++) sim.tick(0.05);
  assert.ok(distance(me.pos, spots.clearing) < 2, "rode to the clearing");
  assert.ok(s.riding && distance([s.horse.x, s.horse.z], me.pos) < 0.2);
  // Tomorrow at the same hour it is over.
  s.time = 1100 + 1441;
  assert.ok(!hired(s));
  sim.tick(0.05);
  assert.equal(s.riding, false);
  assert.equal(s.horse.x, stable.x);
  assert.match(sim.command({ action: "mount" }) ?? "", /^$|Rent/);
});
test("residents rent, ride out and bring the horse back", async (t) => {
  const { s, sim, buy } = await valley(t, 600);
  const i = profiles.findIndex((p) => !p.work && p.age > 20 && p.age < 60);
  const who = i >= 0 ? i : profiles.findIndex((p) => p.age > 20 && p.age < 60);
  const p = s.people[who];
  const logs = [],
    horses = riders(s, {
      log: (_, n, text) => logs.push([n, text]),
      engaged: () => false,
    });
  Object.assign(p, {
    room: null,
    pos: spots.stables.slice(0, 2),
    last: "stables",
    trip: null,
    pose: null,
  });
  const before = s.wallets[who];
  assert.ok(!(await buy(who)).error);
  assert.equal(before - s.wallets[who], products.stables.price);
  assert.ok(bridle([p.hire.x, p.hire.z]));
  assert.equal(mountOf(p).riding, undefined);
  const out = horses.next(who, () => true);
  assert.ok(outings.includes(out));
  assert.equal(
    horses.next(who, () => true),
    "stables",
  );
  p.trip = { room: null, pos: spots.lookout.slice(0, 2) };
  p.path = [];
  horses.saddle(who);
  assert.ok(p.mounted && p.path.length);
  assert.ok(mountOf(p).riding);
  assert.ok(horses.pace(p, 1.2) > 3);
  p.pos = p.path[0].slice();
  horses.tick();
  assert.deepEqual([p.hire.x, p.hire.z], p.pos);
  p.trip = null;
  horses.tick();
  assert.ok(!p.mounted && p.hire);
  assert.ok(horses.returned(who));
  assert.ok(!p.hire);
  assert.match(logs.at(-1)[1], /Brought the horse back/);
  // Children do not, and visitors always find a horse left.
  assert.ok(!horses.may(profiles.findIndex((q) => q.age < 14)));
  s.vendors.stables.remaining = 2;
  assert.ok(!horses.may(who));
  assert.ok(sim);
});
test("over ordinary days some residents go riding of their own accord", async (t) => {
  const { s, sim } = await valley(t, 420);
  const rented = new Set(),
    rode = new Set(),
    back = new Set();
  s.speed = 4;
  for (let n = 0; n < 28800; n++) {
    sim.tick(0.05);
    if (n % 40 === 0) await new Promise(setImmediate);
    if (n % 10) continue;
    s.people.forEach((p, i) => {
      if (i === visitorId) return;
      if (p.hire) rented.add(i);
      else if (rented.has(i)) back.add(i);
      if (p.mounted) {
        rode.add(i);
        assert.ok(!p.room, profiles[i].name);
        assert.ok(
          bridle(p.pos) || distance(p.pos, [p.hire.x, p.hire.z]) < 1,
          profiles[i].name + " at " + p.pos,
        );
      }
    });
  }
  assert.ok(rented.size, "nobody rented a horse");
  assert.ok(rode.size, "nobody rode");
  assert.ok(back.size, "nobody came back");
});
