// Offline experiments only. Record the inputs and provider results, never
// credentials, prompts or live visitor sessions. Abort on divergent requests.
import { PGlite } from "@electric-sql/pglite";
import { createHash } from "node:crypto";
import { setImmediate as turn } from "node:timers/promises";
import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { fresh, simulation } from "../server/simulation.mjs";
import { society } from "../server/society.mjs";
import { openStore } from "../server/store.mjs";
import { control } from "../server/control.mjs";

const canonical = (value) =>
  JSON.stringify(value, (_, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
        )
      : v,
  );
const digest = (value) =>
  createHash("sha256").update(canonical(value)).digest("hex");

export async function experiment(
  { seed, commands = [], ticks, answers, hybrid = false },
  restartAt = -1,
  respond = () => "FREE",
) {
  if (
    !Number.isInteger(seed) ||
    !Number.isInteger(ticks) ||
    ticks < 1 ||
    ticks > 1728000
  )
    throw Error("Invalid experiment");
  const db = new PGlite();
  let s = fresh(582, seed),
    count = 0,
    sim,
    live,
    step = 0,
    failure;
  const store = await openStore(
    null,
    (i) => ({ ...s.people[i], time: s.time }),
    db,
  );
  const tape = {
    seed,
    ticks,
    hybrid,
    commands: structuredClone(commands),
    answers: [],
  };
  const pending = new Set();
  const services = Object.create(store);
  for (const key of ["buy", "renew", "restock", "pay"]) {
    services[key] = (...args) => {
      const p = store[key](...args);
      pending.add(p);
      p.then(
        () => pending.delete(p),
        (e) => {
          failure = e;
          pending.delete(p);
        },
      );
      return p;
    };
  }
  const post = async (url, q) => {
    const body = JSON.parse(q.body);
    const key = digest([step, url, body]);
    const previous = answers?.[count++];
    if (answers && previous?.key !== key) {
      failure = Error("Provider request diverged at tick " + step);
      throw failure;
    }
    const text = answers ? previous.text : await respond(body);
    tape.answers.push({ key, text });
    return {
      ok: true,
      json: async () => ({
        choices: [{ message: { content: text } }],
        usage: { prompt_tokens: 100, completion_tokens: 10 },
      }),
    };
  };
  async function start() {
    Object.assign(s, await store.balances());
    live = await society(
      s,
      db,
      services,
      false,
      hybrid ? { PHASE2_DAILY_USD: "5", OPENAI_API_KEY: "fixture-only" } : {},
      post,
    );
    sim = simulation(s, services, live);
  }
  try {
    await start();
    if (hybrid)
      await control(
        db,
        {
          action: "configure",
          provider: "openai",
          actor: "town",
          model: "gpt-5.4-nano",
          version: 0,
        },
        live,
      );
    let index = 0;
    for (; step < ticks; step++) {
      if (step === restartAt) {
        await live.save();
        live.stop();
        s = await store.load();
        await start();
      }
      const previousEvents = s.events;
      while (commands[index]?.at === step)
        await sim.command(structuredClone(commands[index++].input));
      sim.tick(0.05);
      // No CPU timing or network jitter enters the next tick.
      while (live.busy || pending.size) await turn();
      if (failure) throw failure;
      // A checkpoint flushes private activity to the journal. Flush every
      // event-producing tick in both runs, so a restart in the middle of a
      // simulated minute cannot reorder an arrival and a later decision.
      if (s.events !== previousEvents) await live.save();
    }
    if (index !== commands.length || (answers && answers.length !== count))
      throw Error("Unconsumed inputs");
    await live.save();
    const history = (
      await db.query("SELECT actor,minute,detail FROM pilot_events ORDER BY id")
    ).rows;
    const state = (await db.query("SELECT minds FROM pilot_state")).rows[0]
      .minds;
    return {
      tape,
      world: digest(await store.load()),
      minds: digest(state),
      history: digest(history),
      draws: s.randomState.draws,
    };
  } finally {
    await store.close();
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const [mode, path] = process.argv.slice(2);
  if (!path || !["record", "verify"].includes(mode))
    throw Error("Expected record or verify and a private file path");
  if (mode === "record") {
    const run = await experiment({
      seed: 2601,
      ticks: 14400,
      commands: [{ at: 0, input: { action: "speed", speed: 4 } }],
    });
    await writeFile(path, JSON.stringify(run), { mode: 0o600, flag: "wx" });
    console.log("Saved isolated run with", run.draws, "draws.");
  } else {
    const saved = JSON.parse(await readFile(path, "utf8"));
    const result = await experiment(
      saved.tape,
      Math.floor(saved.tape.ticks / 2),
    );
    if (digest(result) !== digest(saved)) throw Error("Replay mismatch");
    console.log("Matched world, minds and history after restart.");
  }
}
