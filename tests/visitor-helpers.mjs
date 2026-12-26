import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { society } from "../server/society.mjs";
import { control } from "../server/control.mjs";
import { fresh, simulation } from "../server/simulation.mjs";
import { spots, visitorId, distance } from "../src/map.js";

// One resident on the square with a visitor, and a model that says our lines.
export async function meet(t, i, say, { time = 582, offline = false } = {}) {
  const db = new PGlite();
  t.after(() => db.close());
  const s = fresh(time, 7);
  s.wallets = s.people.map(() => 10000);
  s.sky = { weather: "clear" };
  const asked = [];
  const a = await society(
    s,
    db,
    {},
    false,
    offline
      ? { PHASE2_DAILY_USD: "0" }
      : { OPENAI_API_KEY: "mock", PHASE2_DAILY_USD: "5" },
    async (_, q) => {
      const [, user] = JSON.parse(q.body).messages,
        input = JSON.parse(user.content);
      let content = "PASS";
      if (input.side) content = "ALLOW";
      else if (input.choices) content = '{"place":"library","minutes":60}';
      else if (input.message) {
        asked.push(input);
        content = say(input, asked.length);
      }
      return {
        ok: true,
        json: async () => ({
          choices: [{ message: { content } }],
          usage: { prompt_tokens: 200, completion_tokens: 20 },
        }),
      };
    },
  );
  if (!offline)
    await control(
      db,
      {
        action: "configure",
        actor: i,
        provider: "openai",
        model: "gpt-6-luna",
        version: 0,
      },
      a,
    );
  const sim = simulation(s, {}, a),
    p = s.people[i],
    me = s.people[visitorId];
  sim.command({ action: "enter" });
  sim.command({ action: "speed", speed: 4 });
  const stand = () => {
    Object.assign(p, {
      room: null,
      pos: [1.5, 13.4],
      trip: null,
      pose: null,
      last: "plaza",
      wait: 4,
    });
    Object.assign(me, { room: null, pos: [2.5, 13.4], trip: null });
    s.chat = i;
  };
  stand();
  const run = async (until, each) => {
    for (let n = 0; n < 4000 && !until(); n++) {
      sim.tick(0.05);
      each?.();
      if (n % 25 === 0) await new Promise((r) => setTimeout(r, 0));
    }
    assert.ok(until(), "never happened");
  };
  const trip = () =>
    a
      .overview()
      .community.trips.find((x) => x.organizer === i && x.visitor === 0);
  return {
    s,
    a,
    sim,
    p,
    me,
    asked,
    run,
    trip,
    stand,
    at: (k) => distance(p.pos, spots[k]) < 5 && !p.room,
  };
}
