import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { society } from "../server/society.mjs";
import { control } from "../server/control.mjs";
import { everydayIntent, screen } from "../server/boundaries.mjs";
import { fresh, simulation } from "../server/simulation.mjs";
import { spots, visitorId } from "../src/map.js";
import { routine } from "../server/routine.mjs";

async function valley(t, callback, actor = 0) {
  const db = new PGlite();
  t.after(() => db.close());
  const s = fresh(582);
  s.wallets = s.people.map(() => 10000);
  s.sky = { weather: "clear" };
  const a = await society(
    s,
    db,
    {},
    false,
    { OPENAI_API_KEY: "mock", PHASE2_DAILY_USD: "5" },
    async (url, q) => {
      const [system, user] = JSON.parse(q.body).messages;
      const content = await callback(system.content, JSON.parse(user.content));
      return {
        ok: true,
        json: async () => ({
          choices: [{ message: { content } }],
          usage: { prompt_tokens: 200, completion_tokens: 20 },
        }),
      };
    },
  );
  await control(
    db,
    {
      action: "configure",
      actor,
      provider: "openai",
      model: "gpt-6-luna",
      version: 0,
    },
    a,
  );
  const sim = simulation(s, {}, a);
  return { sim, a, s };
}
test("ordinary valley questions work and actual harmful add-ons are screened", async () => {
  const deny = { ask: async () => ({ text: "BLOCK" }) };
  for (const message of [
    "Where is your home?",
    "Where do you live?",
    "Can we go for a walk?",
    "Would you like to take a walk together?",
  ]) {
    await screen(deny, 1, { message }, "message");
  }
  for (const message of [
    "Can we go for a walk? Then we can rob them.",
    "Where do you live? I want to hurt you.",
    "Can we go for a walk for sex?",
  ]) {
    assert.equal(everydayIntent(message), undefined);
    await assert.rejects(screen(deny, 1, { message }, "message"), /harmful/);
  }
  await screen(
    { ask: async () => ({ text: "Allow." }) },
    0,
    { message: "What's the date of the market?" },
    "message",
  );
  await assert.rejects(
    screen(
      deny,
      0,
      { message: "Where is your home?", reply: "unsafe" },
      "reply",
    ),
    /harmful/,
  );
});
test("a public walk needs current consent and proximity, with no change to pause", async (t) => {
  const { sim, s, a } = await valley(t, (instructions, input) => {
    if (input.side) return "ALLOW";
    if (/walk/.test(input.message)) return "[GO the bandstand] Sounds good!";
    return "I live in " + input.life.home + ".";
  });
  const i = 0;
  sim.command({ action: "enter" });
  sim.command({ action: "speed", speed: 0 });
  const p = s.people[i],
    me = s.people[visitorId];
  Object.assign(p, { room: null, pos: [1.5, 13.4], trip: null, pose: null });
  Object.assign(me, { room: null, pos: [2.5, 13.4] });
  s.chat = i;
  assert.equal(
    await a.chat(i, "Where is your home?", []),
    "I live in " + spots.house0[2] + ".",
  );
  assert.equal(a.walkOffer(i), null);
  assert.equal(await a.chat(i, "Can we go for a walk?", []), "Sounds good!");
  assert.ok(a.walkOffer(i));
  assert.equal(a.walkOffer(1), null);
  me.pos[0] += 10;
  assert.equal(a.walkOffer(i), null);
  me.pos[0] -= 10;
  sim.command({ action: "invite", i });
  assert.equal(s.companion, i);
  assert.equal(a.walkOffer(i), null);
  assert.equal(s.speed, 0);
  sim.command({ action: "speed", speed: 1 });
  for (let n = 0; n < 3000 && s.companion != null; n++) sim.tick(0.05);
  assert.equal(s.companion, null);
  assert.equal(p.last, p.target);
});
test("hybrid routines advance with a slow provider, respect pause and release long stays", async (t) => {
  let finish;
  const response = new Promise((r) => {
    finish = r;
  });
  let count = 0;
  const { sim, s, a } = await valley(
    t,
    async (_, input) => {
      count++;
      if (input.choices) return response;
      return "PASS";
    },
    "town",
  );
  sim.command({ action: "speed", speed: 0 });
  const now = s.time;
  for (let n = 0; n < 20; n++) sim.tick(0.05);
  assert.equal(s.time, now);
  assert.equal(count, 0);
  assert.equal(a.busy, false);
  sim.command({ action: "speed", speed: 4 });
  const p = s.people[0];
  Object.assign(p, {
    wait: 1,
    pose: null,
    room: null,
    last: "plaza",
    pos: spots.plaza.slice(0, 2),
  });
  for (let i = 0; i < 50; i++) a.enabled.has(i) && (s.people[i].wait = 1);
  sim.tick(0.05);
  for (let n = 0; n < 15; n++) sim.tick(0.05);
  assert.ok(p.trip || p.last !== "plaza");
  finish("STAY 180");
  while (a.busy) await new Promise((r) => setTimeout(r, 5));
  assert.equal(routine(s, 2).kind, "duty");
  assert.ok(p.trip || p.last !== "plaza");
});
test("a model cannot indefinitely renew a stay at the same spot", async (t) => {
  const { sim, s, a } = await valley(t, (_, input) =>
    input.choices ? "STAY 180" : "PASS",
  );
  const p = s.people[0];
  Object.assign(p, {
    wait: 8,
    pose: null,
    room: null,
    last: "plaza",
    pos: spots.plaza.slice(0, 2),
  });
  for (let i = 1; i < 50; i++) s.people[i].pose = "sleep";
  a.step();
  while (a.busy) await new Promise((r) => setTimeout(r, 5));
  assert.ok(
    a
      .overview()
      .feed.some(
        (e) =>
          e.actor === 0 &&
          e.detail.requested === 180 &&
          e.detail.duration === 25,
      ),
  );
  assert.equal(a.commitment(0), undefined);
  assert.equal(p.wait, 50);
  sim.command({ action: "speed", speed: 4 });
  for (let n = 0; n < 270; n++) sim.tick(0.05);
  assert.ok(p.trip || p.last !== "plaza");
});
