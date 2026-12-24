// Isolated observation. Fresh world, no visitor or operator interventions.
// Only an explicit --openai can read a key. The other modes have no network.
import { PGlite } from "@electric-sql/pglite";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";
import { fresh, simulation } from "../server/simulation.mjs";
import { society } from "../server/society.mjs";
import { openStore } from "../server/store.mjs";
import { control } from "../server/control.mjs";
import { profiles } from "../src/map.js";
import { wetOut, upcoming } from "../src/almanac.js";

const mode = process.argv[2] ?? "--weeks";
assert.ok(["--weeks", "--openai", "--offline"].includes(mode));
const paid = mode === "--openai",
  mixed = mode === "--offline";
const providers = ["openai", "anthropic", "gemini", "ollama"];
// Adapter fixtures mirror the wire formats only. They leave the simulation
// free to choose its own destinations and supply no dialogue or plans.
function offline(url, q) {
  const body = JSON.parse(q.body);
  const input = JSON.parse(body.messages.at(-1).content);
  const text = input.choices ? "FREE 20" : "PASS";
  const usage = { prompt_tokens: 1200, completion_tokens: 4 };
  const response = url.includes("anthropic")
    ? {
        content: [{ type: "text", text }],
        usage: { input_tokens: 1200, output_tokens: 4 },
      }
    : url.includes("ollama")
      ? { message: { content: text }, prompt_eval_count: 1200, eval_count: 4 }
      : { choices: [{ message: { content: text } }], usage };
  return Promise.resolve({ ok: true, json: async () => response });
}
async function run(seed) {
  const db = new PGlite();
  let s = fresh(582, seed);
  const store = await openStore(
    null,
    (i) => ({ ...s.people[i], time: s.time }),
    db,
  );
  try {
    const services = Object.create(store),
      pending = new Set();
    for (const k of ["buy", "renew", "restock", "pay"])
      services[k] = (...args) => {
        const p = store[k](...args);
        pending.add(p);
        return p;
      };
    const settle = async () => {
      if (pending.size) {
        await Promise.all(pending);
        pending.clear();
      }
    };
    Object.assign(s, await store.balances());
    const env = paid
      ? {
          OPENAI_API_KEY: process.env.OPENAI_API_KEY,
          PHASE2_DAILY_USD: "0.50",
          PHASE2_DAILY_CALLS: "480",
        }
      : mixed
        ? {
            ...Object.fromEntries(
              providers.map((k) => [k.toUpperCase() + "_API_KEY", "offline"]),
            ),
            PHASE2_DAILY_USD: "0.50",
          }
        : {};
    if (paid) assert.ok(env.OPENAI_API_KEY);
    const open = () =>
      society(s, db, services, false, env, paid ? fetch : offline);
    let live = await open();
    if (paid || mixed) {
      let version = 0;
      for (const i of mixed ? profiles.keys() : ["town"]) {
        const provider = paid ? "openai" : providers[i % 4];
        const config = await control(
          db,
          {
            action: "configure",
            actor: i,
            version,
            provider,
            model: paid ? process.env.OPENAI_MODEL : "offline",
            ...(mixed ? { prices: [0.25, 0.1, 0.25, 1] } : {}),
          },
          live,
        );
        assert.ok(!config.error, config.error);
        version = config.version;
      }
    }
    const sim = simulation(s, services, live);
    s.speed = 4;
    const duration = paid || mixed ? 1440 : 14 * 1440;
    let rain = 0;
    for (let n = 1; n <= duration; n++) {
      sim.tick(0.5);
      await settle();
      if (wetOut(s.time, s.sky)) rain++;
      if (paid && n % 4 !== 0) {
        if (live.busy) await wait(100);
      } else while (live.busy) await wait(10);
      if (paid && n % 4 === 0 && (n % 60 === 0 || n <= 24)) {
        const {
          rows: [status],
        } = await db.query(
          "SELECT count(*)::int calls,count(*) FILTER(WHERE status='ok')::int ok, max(status) last FROM pilot_calls",
        );
        console.log(n, status, live.overview().money.committed);
        if (status.calls >= 4 && !status.ok)
          throw Error("Stopped after unsuccessful requests");
      }
      if (n % 1440 === 0) {
        await live.save();
        const {
          rows: [stats],
        } = await db.query(
          "SELECT count(*)::int AS calls,count(*) FILTER(WHERE status!='ok')::int AS failed FROM pilot_calls",
        );
        console.log({
          seed,
          day: n / 1440,
          ...stats,
          committed: live.overview().money.committed,
        });
        if (paid && stats.failed >= 5 && stats.failed >= stats.calls / 2)
          throw Error(
            "Provider did not return enough usable responses, stopping.",
          );
      }
    }
    const { rows } = await db.query(
      "SELECT detail->>'kind' kind,detail->>'progress' progress,count(*)::int n,count(distinct actor)::int residents FROM pilot_events GROUP BY 1,2 ORDER BY 1,2",
    );
    const ledger = await control(db, { action: "conversations" }, live);
    const { rows: routes } = await db.query(
      "SELECT provider,count(*)::int calls,count(distinct actor)::int residents, sum(cost)::float8 AS usd FROM pilot_calls GROUP BY provider",
    );
    const {
      rows: [bills],
    } = await db.query(
      "SELECT (SELECT count(*) FROM sales)+(SELECT count(*) FROM purchases) orders,week FROM allowance_cycle",
    );
    const transitions = (
      await db.query(
        "SELECT actor,minute,detail FROM pilot_events WHERE detail->>'kind'='relationship' ORDER BY id",
      )
    ).rows;
    const cooled = new Set(),
      recovered = new Set();
    for (const { actor, detail: d } of transitions) {
      const key = actor + "-" + d.other;
      if (d.after < d.before) cooled.add(key);
      if (d.after > d.before && cooled.has(key)) recovered.add(key);
    }
    const people = live.overview().people;
    const stalled = people.filter(
      (r) =>
        r.project?.status === "active" &&
        s.time - (r.project.lastProgress ?? r.project.started) >= 1440,
    ).length;
    console.log(
      JSON.stringify({
        seed,
        duration,
        rain,
        rows,
        bills,
        stalled,
        cooled: cooled.size,
        recovered: recovered.size,
        routes,
        totals: ledger.totals,
        peakShare: ledger.totals.usd
          ? ledger.distribution[0].usd / ledger.totals.usd
          : null,
        attention: live.overview().attention,
        committed: live.overview().money.committed,
      }),
    );
    assert.equal(rows.find((r) => r.kind === "decision").residents, 50);
    if (mixed) {
      assert.equal(routes.length, 4);
      assert.equal(ledger.calls.filter((c) => c.status !== "ok").length, 0);
      assert.equal(live.overview().attention.fallbacks, 0);
    }
    assert.ok(live.overview().money.committed <= 0.5);
    if (!paid && !mixed) {
      assert.equal(bills.week, 2);
      assert.ok(Number(bills.orders) > 0);
      assert.equal(ledger.totals.attempts, 0);
      live.stop();
      s = await store.load();
      live = await open();
      assert.deepEqual(
        live.overview().people.map((p) => p.project),
        people.map((p) => p.project),
      );
      const restored = simulation(s, services, live);
      const target = upcoming(s.time).find((e) => e.at - s.time > 1500);
      assert.ok(target);
      const skip = { action: "skip", key: target.key };
      if (await restored.command(skip)) await restored.command(skip);
      await settle();
      assert.equal(s.time, target.at - 20);
      assert.equal(live.overview().used, 0);
      assert.ok(live.overview().plans.every((p) => p.at >= s.time || p.ended));
      console.log("Restored checkpoint, long jump reconciled", seed);
    }
  } finally {
    await store.close();
  }
}
for (const seed of mode === "--weeks" ? [2601, 7793] : [4096]) await run(seed);
