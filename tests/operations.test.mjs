import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { initialize, control } from "../server/control.mjs";
import { gateway } from "../server/models.mjs";
import { society } from "../server/society.mjs";
import { fresh } from "../server/simulation.mjs";
import { openStore } from "../server/store.mjs";
import { remember } from "../server/mind.mjs";
import { reviews } from "../server/reviews.mjs";
const openai = { provider: "openai", model: "gpt-6-luna" },
  gemini = { provider: "gemini", model: "gemini-3.1-flash-lite" };
const env = {
  OPENAI_API_KEY: "test-only",
  GEMINI_API_KEY: "test-alternate",
  PHASE2_DAILY_USD: "0.02",
};
function reply() {
  return {
    ok: true,
    json: async () => ({
      choices: [{ message: { content: "ok" } }],
      usage: { prompt_tokens: 12, completion_tokens: 2 },
    }),
  };
}
async function fixture(t) {
  const db = new PGlite(),
    s = fresh(582, 8021);
  const store = await openStore(
    null,
    (i) => ({ ...s.people[i], time: s.time }),
    db,
  );
  t.after(() => store.close());
  Object.assign(s, await store.balances(), { speed: 0 });
  const requests = [];
  const open = (world) =>
    society(world, db, store, false, env, async (url, options) => {
      requests.push(JSON.parse(options.body));
      return reply();
    });
  const a = await open(s);
  const send = (action, data = {}) =>
    control(db, { action, generation: a.generation, ...data }, a);
  return { s, db, store, open, a, requests, send };
}
test("policy snapshots are atomic, preserve inference stop and support revision-safe prompt restoration", async (t) => {
  const { a, send, requests } = await fixture(t);
  const set = { actor: "town", version: 0, ...openai };
  const [one, two] = await Promise.all([
    send("configure", set),
    send("configure", set),
  ]);
  assert.equal([one, two].filter((v) => v.error).length, 1);
  assert.equal(
    (
      await send("configure", {
        actor: 49,
        version: 1,
        task: "conversation",
        ...gemini,
      })
    ).version,
    2,
  );
  assert.equal(
    (await send("localOnly", { version: 2, enabled: true })).version,
    3,
  );
  assert.deepEqual(
    (await send("versions")).versions.map((x) => x.version),
    [3, 2, 1, 0],
  );
  assert.ok((await send("restorePolicy", { target: 1, version: 2 })).error);
  const next = await send("restorePolicy", { target: 1, version: 3 });
  assert.equal(next.version, 4);
  assert.equal(next.settings.localOnly, true);
  assert.equal(next.settings["49:conversation"], undefined);
  const part = "identity",
    actor = 49;
  for (const [revision, body] of [
    "first revision",
    "second revision",
  ].entries())
    assert.equal(
      (await send("savePrompt", { actor, part, revision, body })).revision,
      revision + 1,
    );
  const data = { actor, part, revision: 2, target: 1 };
  assert.equal((await send("restorePrompt", data)).revision, 3);
  assert.ok((await send("restorePrompt", data)).error);
  assert.equal(a.inspect(49).fields.identity.body, "first revision");
  assert.equal(
    (await send("promptHistory", { part, actor })).revisions.length,
    3,
  );
  assert.equal(requests.length, 0);
});
test("a probe is explicit, charged once, uses only the active primary and shares the scoped limits", async (t) => {
  const { send, requests, a, s } = await fixture(t);
  const actor = 49,
    task = "conversation";
  await send("configure", { actor, version: 0, ...openai, backup: gemini });
  assert.ok(
    (
      await send("setLimit", {
        version: 1,
        target: "resident/51",
        calls: 1,
        usd: null,
      })
    ).error,
  );
  assert.equal(
    (
      await send("setLimit", {
        version: 1,
        target: "resident/49/conversation",
        calls: 1,
        usd: null,
      })
    ).version,
    2,
  );
  const d = { actor, task, version: 2 };
  assert.ok((await send("probe", d)).error);
  assert.ok((await send("probe", { ...d, confirm: true, version: 1 })).error);
  const old = JSON.stringify(a.inspect(actor).journal);
  const result = await send("probe", { ...d, confirm: true });
  assert.equal(result.status, "ok");
  assert.ok(result.usd > 0 && result.held >= result.usd);
  assert.ok((await send("probe", { ...d, confirm: true })).error);
  assert.equal(requests.length, 1);
  assert.equal(JSON.stringify(a.inspect(actor).journal), old);
  assert.equal(s.speed, 0);
  assert.doesNotMatch(
    JSON.stringify(requests),
    /test-only|journal|memory|valley|actor|resident/,
  );
  assert.equal((await send("operations")).usage["resident/49"].calls, 1);
  assert.ok(
    !(await send("routing", { actor })).tasks.find((x) => x.task === task).last,
  );
  assert.equal(
    (await send("probe", { ...d, task: "leisure", confirm: true })).status,
    "ok",
  );
});
test("operator corrections are versioned and cannot leak into another audience or alter original history", async (t) => {
  const { db, a, store, open, send } = await fixture(t);
  const j = a.inspect(49).journal;
  remember(j, 610, {
    kind: "visitor",
    text: "received",
    question: "lake color",
    guest: 22,
  });
  const original = structuredClone(j.evidence[0]);
  const d = {
    actor: 49,
    experience: original.id,
    mode: "correct",
    revision: 0,
    note: "reviewed detail",
  };
  assert.ok((await send("reviewMemory", { ...d, generation: "old" })).error);
  assert.equal((await send("reviewMemory", d)).revision, 1);
  assert.ok((await send("reviewMemory", d)).error);
  assert.equal((await send("reviewHistory", d)).reviews.length, 1);
  assert.deepEqual(j.evidence[0], original);
  assert.doesNotMatch(JSON.stringify(a.inspect(49).preview), /reviewed detail/);
  const review = await reviews(db);
  const ctx = review.context(
    49,
    j,
    [{ ...original, id: "event-5" }],
    { history: ["lake color"] },
    "visitor-22",
  );
  assert.match(JSON.stringify(ctx), /reviewed detail/);
  assert.doesNotMatch(JSON.stringify(ctx), /lake color/);
  assert.deepEqual(
    (await send("reviewHistory", { ...d, actor: 0 })).reviews,
    [],
  );
  await a.save();
  a.stop();
  const b = await open(await store.load());
  assert.equal(b.inspect(49).reviews[0].revision, 1);
  const edit = (mode, revision) =>
    control(
      db,
      {
        action: "reviewMemory",
        ...d,
        mode,
        revision,
        generation: b.generation,
      },
      b,
    );
  assert.equal((await edit("exclude", 1)).revision, 2);
  assert.equal(
    (await reviews(db))
      .context(49, j, [], {})
      .j.evidence.some((x) => x.id === original.id),
    false,
  );
  assert.equal((await edit("restore", 2)).revision, 3);
  assert.deepEqual(
    b.inspect(49).journal.evidence.find((x) => x.id === original.id),
    original,
  );
  await b.forget(49, 22);
  assert.equal(
    (await db.query("select * from pilot_reviews where actor=49")).rows.length,
    0,
  );
});
test("50 simultaneous triggers keep a visitor slot and a second provider free while slow requests settle outside transactions", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await initialize(db);
  let release,
    started = 0;
  const slow = new Promise((r) => (release = r));
  const model = gateway(
    db,
    { town: openai, 48: gemini },
    { ...env, PHASE2_DAILY_CALLS: "6" },
    async (url, init) => {
      if (JSON.parse(init.body).model === gemini.model) return reply();
      if (JSON.parse(init.body).messages[0].content === "interactive")
        return reply();
      started++;
      await slow;
      throw Error("fixture");
    },
  );
  await model.loadUsage();
  const jobs = Array.from({ length: 50 }, (_, i) =>
    model.ask(i, "background", {}, "leisure:load"),
  );
  for (let n = 0; n < 100 && started < 4; n++)
    await new Promise((r) => setTimeout(r, 10));
  assert.equal(started, 4);
  assert.equal(
    (await db.query("select count(*)::int n from pilot_calls")).rows[0].n,
    5,
  );
  assert.equal((await model.ask(49, "interactive", {})).via, "openai");
  release();
  const answers = await Promise.all(jobs);
  assert.equal(answers[48].via, "gemini");
  assert.equal(model.used, 6);
  assert.ok(model.money.blocked);
  assert.ok(model.money.committed <= model.money.budget);
});
test("granular limits enforce reservations atomically and retain unknown charges across restart", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await initialize(db);
  let calls = 0;
  const routes = {
    town: openai,
    limits: {
      "provider/openai": { calls: 2 },
      "task/conversation": { usd: 0.001 },
    },
  };
  const open = () =>
    gateway(db, routes, env, async () => {
      calls++;
      throw Error("unavailable");
    });
  const g = open();
  await Promise.all([0, 1, 2, 3].map((i) => g.ask(i, "", {}, "dialogue")));
  assert.equal(calls, 2);
  const h = open();
  await h.loadUsage();
  assert.equal((await h.ask(7, "", {})).reason, "Scoped daily limit");
  assert.equal(calls, 2);
  assert.ok(h.money.committed > 0);
  assert.equal(h.money.blocked, false);
});

test("exclusion survives compaction and also removes matching highlights in older saves", async (t) => {
  const { a, db, send } = await fixture(t);
  const actor = 8,
    j = a.inspect(actor).journal;
  remember(j, 605, {
    kind: "message",
    text: "A distinct personal recollection",
    speaker: 7,
    other: 7,
  });
  const first = { ...j.evidence[0] };
  const reviewed = await send("reviewMemory", {
    actor,
    experience: first.id,
    revision: 0,
    mode: "exclude",
  });
  assert.equal(reviewed.revision, 1);
  for (let n = 0; n < 200; n++)
    remember(j, 610 + n, { kind: "decision", text: "x".repeat(300) });
  const h = j.summaries[first.channel].highlights[0];
  assert.equal(h.id, first.id);
  const view = await reviews(db);
  const inspect = () =>
    JSON.stringify(view.context(actor, j, [{ ...first, id: "event-4" }], {}));
  assert.doesNotMatch(inspect(), /distinct personal/);
  delete h.id;
  assert.doesNotMatch(inspect(), /distinct personal/);
  assert.match(h.line, /distinct personal/);
  assert.equal(
    (
      await send("reviewMemory", {
        actor,
        experience: first.id,
        revision: 1,
        mode: "restore",
      })
    ).revision,
    2,
  );
  assert.match(
    JSON.stringify((await reviews(db)).context(actor, j, [], {})),
    /distinct personal/,
  );
});

test("a visitor clearing history during a review wins over the pending edit", async (t) => {
  const { a, db } = await fixture(t);
  const actor = 4,
    j = a.inspect(actor).journal;
  remember(j, 617, {
    kind: "visitor",
    guest: 22,
    question: "Private question",
    text: "Reply",
  });
  const view = await reviews(db);
  const result = await view.edit(
    {
      actor,
      experience: j.evidence[0].id,
      revision: 0,
      mode: "correct",
      note: "Private note",
    },
    j,
    () => a.forget(actor, 22),
  );
  assert.ok(result.error);
  assert.deepEqual((await reviews(db)).inspect(actor), []);
});

test("all 50 personal task limits are independent and a policy change releases only the selected route", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await initialize(db);
  const routes = {
    town: openai,
    limits: Object.fromEntries(
      Array.from({ length: 50 }, (_, i) => [
        "resident/" + i + "/leisure",
        { calls: 0 },
      ]),
    ),
  };
  const model = gateway(db, routes, env, async () => reply());
  for (let i = 0; i < 50; i++) {
    assert.equal(
      (await model.ask(i, "", {}, "leisure:check")).reason,
      "Scoped daily limit",
    );
    assert.equal(model.hasRoute(i, "leisure"), false);
    assert.equal(model.hasRoute(i, "conversation"), true);
  }
  assert.equal(model.used, 0);
  routes.limits = { ...routes.limits, "resident/49/leisure": { calls: 1 } };
  assert.equal(model.hasRoute(49, "leisure"), true);
  assert.equal((await model.ask(49, "", {}, "leisure:check")).via, "openai");
  assert.equal(
    (await model.ask(0, "", {}, "leisure:check")).reason,
    "Scoped daily limit",
  );
  assert.equal(
    (await model.ask(49, "", {}, "leisure:check")).reason,
    "Scoped daily limit",
  );
  assert.equal(model.used, 1);
});
