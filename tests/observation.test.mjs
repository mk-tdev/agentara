import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { initialize, control, checkpoint } from "../server/control.mjs";
import { gateway, visitorRoute } from "../server/models.mjs";
import { routeFor } from "../src/pilot.js";

const models = {
  openai: "gpt-6-luna",
  gemini: "gemini-3.1-flash-lite",
  anthropic: "claude-haiku-4-5-20251001",
  ollama: "fixture",
};
const route = (provider) => ({
  provider,
  model: models[provider],
  ...(provider === "ollama" ? { prices: [1, 1, 1, 1] } : {}),
});
const env = {
  PHASE2_DAILY_CALLS: "20",
  ...Object.fromEntries(
    Object.keys(models).map((p) => [p.toUpperCase() + "_API_KEY", "fixture"]),
  ),
};
const answer = (provider) => ({
  ok: true,
  json: async () =>
    ({
      anthropic: {
        content: [{ type: "text", text: "hello" }],
        usage: { input_tokens: 25, output_tokens: 2 },
      },
      ollama: {
        message: { content: "hello" },
        prompt_eval_count: 25,
        eval_count: 2,
      },
    })[provider] ?? {
      choices: [{ message: { content: "hello" } }],
      usage: { prompt_tokens: 25, completion_tokens: 2 },
    },
});
async function database(t) {
  const db = new PGlite();
  t.after(() => db.close());
  await initialize(db);
  return db;
}

test("private timeline links, literal search, notes and aggregates are isolated from minds", async (t) => {
  const db = await database(t);
  const live = { generation: "now", overview: () => ({ time: 1500 }) };
  const run = (action, data) => control(db, { action, ...data }, live);
  const secret = "sensitive owner name";
  await checkpoint(
    db,
    {},
    {},
    Array.from({ length: 43 }, (_, i) => ({
      actor: i % 2,
      minute: i === 42 ? 1450 : 640,
      detail: {
        kind: i === 42 ? "relationship" : "message",
        conversation: i > 40 ? "shared" : "other",
        text: "private transcript",
        speaker: 1,
        alternatives: ["lake"],
      },
    })),
  );
  const r = await run("observe");
  assert.equal(r.events.length, 40);
  assert.ok(r.more);
  assert.equal(
    (await run("observe", { before: r.events.at(-1).ref })).events.length,
    3,
  );
  assert.equal(
    (await run("observe", { link: "conversation", value: "shared" })).events
      .length,
    2,
  );
  assert.ok((await run("observe", { link: "text", value: "oops" })).error);
  assert.ok(
    (await run("annotate", { event: "43", note: secret, generation: "old" }))
      .error,
  );
  await run("annotate", { event: "43", note: secret, generation: "now" });
  assert.equal(
    (await run("observe", { day: 2, query: "OWNER", actor: 0 })).events[0].note,
    secret,
  );
  assert.equal((await run("observe", { query: "%" })).events.length, 0);
  assert.equal(
    (await db.query("SELECT detail FROM pilot_events WHERE id=43")).rows[0]
      .detail.note,
    undefined,
  );
  await run("capture", { label: secret, from: 1, to: 1 });
  assert.equal((await run("compare")).runs[0].metrics.lines, 21);
  const report = await run("export");
  assert.equal(report.metrics.appraisals, 1);
  assert.ok(Object.values(report.metrics).every(Number.isInteger));
  assert.doesNotMatch(
    JSON.stringify(report),
    /sensitive|private|shared|lake|other/,
  );
  assert.ok((await run("export", { from: -1 })).error);
});

test("task scope is explicit, failover accounts for both calls, invoices never lower holds", async (t) => {
  const db = await database(t),
    live = { overview: () => ({ time: 1 }), applyRoutes() {} };
  const run = (action, data) => control(db, { action, ...data }, live);
  const config = {
    version: 0,
    actor: "town",
    task: "leisure",
    ...route("openai"),
    backup: route("gemini"),
  };
  assert.ok(
    (
      await run("configure", {
        ...config,
        backup: { ...route("ollama"), prices: [1] },
      })
    ).error,
  );
  const { settings } = await run("configure", config);
  assert.equal(routeFor(settings, 12, "conversation").provider, "local");
  assert.equal(
    routeFor({ ...settings, 12: { provider: "local" } }, 12, "leisure")
      .provider,
    "local",
  );
  assert.equal(
    visitorRoute({ "town:visitor": route("ollama") }, 12, env, "safety")
      .provider,
    "ollama",
  );
  let requests = 0;
  const g = gateway(db, settings, env, async () =>
    ++requests === 1 ? { ok: false, status: 503 } : answer("gemini"),
  );
  await g.loadUsage();
  const result = await g.ask(12, "prompt", {}, "leisure:1");
  assert.equal(result.via, "gemini");
  assert.equal(g.used, 2);
  const held = g.money.committed;
  const costs = () => run("observe", { costs: true });
  assert.equal(
    (await costs()).rows.find((x) => x.provider === "gemini").backups,
    1,
  );
  await run("reconcile", { provider: "openai", usd: 0 });
  await run("reconcile", { provider: "gemini", usd: 0.01 });
  const totals = (await costs()).totals;
  assert.equal(totals.find((x) => x.provider === "openai").variance, null);
  assert.equal(totals.find((x) => x.provider === "openai").unknown, 1);
  const b = totals.find((x) => x.provider === "gemini");
  assert.equal(b.variance, 0.01 - b.estimate);
  await g.loadUsage();
  assert.equal(g.money.committed, held);
  assert.ok((await run("configure", config)).error);
  assert.deepEqual(
    (
      await run("configure", {
        ...config,
        provider: "inherit",
        backup: null,
        version: 1,
      })
    ).settings,
    {},
  );
});

test("all four adapters return equivalent usage and hot switches discard stale output without retry", async (t) => {
  const db = await database(t);
  const routes = {};
  let send;
  const g = gateway(db, routes, env, (...args) => send(...args));
  await g.loadUsage();
  for (const p of Object.keys(models)) {
    routes.town = route(p);
    send = async () => answer(p);
    const result = await g.ask(0, "test", {}, "social:a");
    assert.equal(result.text, "hello");
    assert.equal(result.via, p);
  }
  for (const row of (await db.query("SELECT usage,task FROM pilot_calls"))
    .rows) {
    assert.deepEqual(row.usage, { input: 25, output: 2, cached: 0, writes: 0 });
    assert.equal(row.task, "conversation");
  }
  routes.town = { ...route("openai"), backup: route("gemini") };
  send = async () => {
    routes.town = { provider: "local" };
    return answer("openai");
  };
  const stale = await g.ask(1, "test", {}, "circle:1");
  assert.equal(stale.reason, "route changed");
  assert.equal(stale.text, undefined);
  assert.equal(g.used, 5);
  routes.town = { ...route("openai"), backup: route("gemini") };
  send = async () => ({ ok: false, status: 403 });
  assert.equal((await g.ask(1, "test", {}, "safety:reply")).reason, "HTTP 403");
  assert.equal(g.used, 6);
  const limited = gateway(
    db,
    routes,
    { ...env, PHASE2_DAILY_CALLS: "7" },
    async () => ({ ok: false, status: 503 }),
  );
  await limited.loadUsage();
  assert.equal((await limited.ask(1, "test", {})).reason, "Daily limit");
  assert.equal(limited.used, 7);
});

test("owner stop preserves personal and task settings and prevents any paid dispatch", async (t) => {
  const db = await database(t);
  const settings = {};
  const live = {
    applyRoutes(next) {
      Object.assign(settings, next.settings);
    },
    overview() {
      return {
        settings,
        credentials: { openai: "environment" },
        money: g.money,
      };
    },
  };
  const run = (action, data) => control(db, { action, ...data }, live);
  let posted = 0;
  const g = gateway(db, settings, env, async () => {
    posted++;
    return answer("openai");
  });
  await g.loadUsage();
  await run("configure", {
    actor: 16,
    task: "conversation",
    version: 0,
    ...route("openai"),
  });
  const turn = () => g.ask(16, "", {}, "social:thread");
  assert.equal((await turn()).via, "openai");
  await run("localOnly", { enabled: true, version: 1 });
  assert.equal(g.money.blocked, true);
  assert.equal((await turn()).via, "local");
  assert.equal(posted, 1);
  const task = (await run("routing", { actor: 16 })).tasks.find(
    (t) => t.task === "conversation",
  );
  assert.equal(task.status, "Local only");
  assert.equal(task.source, "Personal task");
  assert.equal(task.last.provider, "openai");
  assert.ok((await run("localOnly", { enabled: false, version: 1 })).error);
  await run("localOnly", { enabled: false, version: 2 });
  assert.equal((await turn()).via, "openai");
  assert.equal(posted, 2);
});
