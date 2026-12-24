import test from "node:test";
import { screening, cleared } from "./helpers.mjs";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { randomBytes } from "node:crypto";
import { society, discussionFacts } from "../server/society.mjs";
import { gateway, normalizeUsage, estimate } from "../server/models.mjs";
import { control, initialize } from "../server/control.mjs";
import { credentials } from "../server/credentials.mjs";
import { pilot, routeFor } from "../src/pilot.js";
import { fresh } from "../server/simulation.mjs";
import { spots } from "../src/map.js";

test("reported tokens, cache prices, custom rates and unknown charges stay distinct", () => {
  const u = normalizeUsage("openai", {
    usage: { prompt_tokens: 3904, completion_tokens: 344 },
  });
  assert.equal(estimate("openai", "gpt-6-luna", u), 0.0005624);
  assert.equal(estimate("openai", "unknown", u), null);
  assert.equal(estimate("openai", "gpt-6-luna", null), null);
  const hit = normalizeUsage("openai", {
    usage: {
      prompt_tokens: 100,
      completion_tokens: 20,
      prompt_tokens_details: { cached_tokens: 60, cache_write_tokens: 10 },
    },
  });
  assert.ok(
    Math.abs(estimate("openai", "gpt-6-luna", hit) - 14.85 / 1e6) < 1e-12,
  );
  const a = normalizeUsage("anthropic", {
    usage: {
      input_tokens: 10,
      output_tokens: 3,
      cache_read_input_tokens: 2,
      cache_creation_input_tokens: 5,
    },
  });
  assert.equal(a.input, 17);
  assert.equal(estimate("anthropic", "other", a, [1, 2, 3, 4]), 41 / 1e6);
  assert.equal(
    normalizeUsage("ollama", { prompt_eval_count: 7, eval_count: 2 }).output,
    2,
  );
  assert.equal(normalizeUsage("gemini", {}), null);
});

test("owner-managed keys are encrypted, scoped by provider, replaceable and removable", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await initialize(db);
  const env = {
    PHASE2_VAULT_KEY: randomBytes(32).toString("base64"),
    OPENAI_API_KEY: "environment",
  };
  const value = randomBytes(24).toString("hex");
  const vault = await credentials(db, env);
  assert.equal(vault.status().openai, "environment");
  const reply = await vault.change("openai", value);
  assert.ok(!JSON.stringify(reply).includes(value));
  assert.ok(
    !JSON.stringify(
      (await db.query("SELECT * FROM pilot_credentials")).rows,
    ).includes(value),
  );
  const persisted = await credentials(db, env);
  assert.equal(persisted.get("openai"), value);
  assert.equal(persisted.get("gemini"), undefined);
  await persisted.change("openai", undefined, true);
  assert.equal((await credentials(db, env)).get("openai"), "environment");
  assert.ok((await vault.change("local", value)).error);
});

test("pilot checks proximity, gets actual school calendar, hears preceding turns and persists each charge once", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const s = fresh(1010);
  s.sky = { weather: "clear" };
  s.wallets = s.people.map(() => 0);
  const env = { PHASE2_DAILY_CALLS: "20", OPENAI_API_KEY: "mock" };
  const requests = [];
  const post = async (url, options) => {
    if (screening(options)) return cleared;
    const payload = JSON.parse(options.body);
    requests.push(JSON.parse(payload.messages.at(-1).content));
    return {
      ok: true,
      json: async () => ({
        choices: [{ message: { content: "Turn " + requests.length } }],
        usage: { prompt_tokens: 100, completion_tokens: 30 },
      }),
    };
  };
  const a = await society(s, db, { save: async () => {} }, true, env, post);
  const send = (action, data = {}) => control(db, { action, ...data }, a);
  assert.ok((await send("convene", { topic: "Walk?" })).error);
  const { settings } = await send("configure", {
    actor: "pilot",
    provider: "openai",
    model: "gpt-6-luna",
    version: 0,
  });
  assert.equal(
    s.people
      .slice(0, 50)
      .filter((_, i) => routeFor(settings, i).provider === "openai").length,
    5,
  );
  assert.equal(
    routeFor({ ...settings, 16: { provider: "local" } }, 16).provider,
    "local",
  );
  assert.equal(discussionFacts(32, 1010).tomorrow.duty, "school closed");
  await send("convene", { topic: "Walk?" });
  a.step();
  assert.equal(requests.length, 0);
  for (const [n, i] of pilot.entries()) {
    const [x, z] = spots.plaza;
    Object.assign(s.people[i], {
      pos: [x + Math.cos(n * 1.25), z + Math.sin(n * 1.25)],
      last: "plaza",
      room: null,
      trip: null,
    });
  }
  for (let i = 0; i < 10; i++) {
    s.time++;
    a.step();
    for (let j = 0; a.overview().circle.pending && j < 100; j++)
      await new Promise((r) => setTimeout(r, 10));
  }
  assert.equal(a.overview().circle.status, "completed");
  assert.equal(requests[9].said.length, 9);
  assert.equal(requests[1].facts.tomorrow.duty, "school closed");
  assert.equal(a.overview().people[0].memory.length, 0);
  assert.ok(!JSON.stringify(s).includes("Turn 1"));
  await a.save();
  const ledger = await send("conversations");
  assert.equal(ledger.calls.length, 20);
  assert.equal(ledger.messages.length, 10);
  assert.equal(ledger.totals.attempts, 20);
  assert.equal(ledger.totals.unpriced, 0);
  assert.ok(Math.abs(ledger.totals.usd - 0.00025) < 1e-10);
  assert.equal(
    (await gateway(db, settings, env, post).ask(16, "", {})).reason,
    "Daily limit",
  );
  assert.equal(requests.length, 10);
});
