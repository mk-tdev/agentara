import test from "node:test";
import { screening, cleared } from "./helpers.mjs";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { openStore } from "../server/store.mjs";
import { fresh } from "../server/simulation.mjs";
import { society } from "../server/society.mjs";
import { control } from "../server/control.mjs";
import { resetWorld } from "../server/rebirth.mjs";
import { profiles } from "../src/map.js";
import {
  emptyJournal,
  remember,
  recentLimit,
  assemble,
  budget,
  recallVisitor,
} from "../server/mind.mjs";

test("compaction bounds working memory and isolates visitor, pair and group speech", () => {
  const j = emptyJournal();
  for (let i = 0; i < 100; i++) {
    remember(j, i, {
      kind: "message",
      thread: "group",
      speaker: 28,
      text: "group-secret " + i,
    });
    remember(j, i, {
      kind: "message",
      other: 16,
      speaker: 16,
      text: "pair-secret " + i,
    });
    remember(j, i, {
      kind: "visitor",
      question: "visitor-secret " + i,
      text: "yes",
    });
    remember(j, i, { kind: "activity", text: "outside " + i });
  }
  assert.ok(j.compactions > 5);
  assert.equal(j.count, 400);
  assert.equal(
    j.recent.length +
      Object.values(j.summaries).reduce((n, a) => n + a.count, 0),
    400,
  );
  const book = { instruction: () => "Your own identity" };
  const turn = {
    message: "current",
    history: Array(20).fill("花".repeat(600)),
  };
  const preview = (task, other) =>
    assemble(book, 28, task, { contacts: [] }, j, turn, other);
  const pair = JSON.stringify(preview("reply", 16));
  assert.match(pair, /pair-secret/);
  assert.doesNotMatch(pair, /group-secret|visitor-secret/);
  assert.doesNotMatch(JSON.stringify(preview("reply", 17)), /pair-secret/);
  const visitor = preview("visitor");
  assert.match(JSON.stringify(visitor), /visitor-secret/);
  assert.doesNotMatch(JSON.stringify(visitor), /pair-secret|group-secret/);
  assert.ok(visitor.bytes <= budget);
  assert.equal(visitor.input.message, "current");
  assert.equal(turn.history.length, 20);
  remember(j, 500, {
    kind: "visitor",
    question: "花".repeat(2000),
    text: "hi",
  });
  assert.ok(j.size <= recentLimit);
});

test("personal prompts, exact requests, backfill, restart and both reset scopes in a fresh memory-only world", async (t) => {
  const db = new PGlite();
  const store = await openStore(null, () => ({}), db);
  t.after(() => store.close());
  const s = fresh();
  Object.assign(s, await store.balances());
  const actor = 28;
  let sent;
  const fake = async (url, opts) => {
    sent = JSON.parse(opts.body).messages;
    return {
      ok: true,
      json: async () => ({
        choices: [{ message: { content: "test reply" } }],
        usage: { prompt_tokens: 100, completion_tokens: 8 },
      }),
    };
  };
  const a = await society(
    s,
    db,
    store,
    false,
    { OPENAI_API_KEY: "private-test-key", PHASE2_DAILY_CALLS: "2" },
    fake,
  );
  const run = (data) => control(db, { actor, ...data }, a);
  for (let i = 0; i < 50; i++) {
    const { fields, life } = a.inspect(i);
    assert.ok(fields.identity.body.includes(profiles[i].name));
    assert.ok(life.home && life.role);
    assert.doesNotMatch(fields.identity.body, /undefined|null/);
  }
  const save = {
    action: "savePrompt",
    part: "identity",
    body: "Test identity",
    revision: 0,
  };
  assert.equal((await run(save)).revision, 1);
  assert.ok((await run(save)).error);
  assert.ok(
    (await run({ ...save, revision: 1, body: "花".repeat(1001) })).error,
  );
  assert.ok((await run({ ...save, actor: -1 })).error);
  await run({ ...save, actor: -1, part: "visitor", body: "Shared test" });
  assert.equal(a.inspect(17).fields.visitor.body, "Shared test");
  assert.notEqual(a.inspect(17).fields.identity.body, save.body);
  await run({
    action: "configure",
    version: 0,
    provider: "openai",
    model: "gpt-6-luna",
  });
  for (let i = 0; i < 60; i++)
    await a.chat(
      17,
      "other private chat " + i,
      [],
      async () => "local fixture",
    );
  s.time += 1439;
  assert.equal(a.inspect(actor).life.daysCompleted, 0);
  assert.equal(a.inspect(actor).life.day, 2);
  s.time++;
  assert.equal(await a.chat(actor, "Hello", [], () => null), "test reply");
  const { calls } = await run({ action: "requests" });
  assert.equal(calls[0].request.instructions, sent[0].content);
  assert.deepEqual(calls[0].request.input, JSON.parse(sent[1].content));
  assert.match(sent[0].content, /Test identity[\s\S]*Shared test/);
  assert.doesNotMatch(
    JSON.stringify(calls),
    /private-test-key|other private chat/,
  );
  assert.equal(calls[0].request.input.life.daysCompleted, 1);
  const journal = a.inspect(17).journal;
  assert.ok(journal.compactions > 0);
  await a.save();
  assert.equal((await recallVisitor(db, 17, "private chat")).length, 2);
  assert.deepEqual(await recallVisitor(db, actor, "private chat"), []);
  await db.exec("UPDATE pilot_state SET minds=minds #- '{people,17,journal}'");
  const b = await society(await store.load(), db, store, false, {});
  assert.deepEqual(b.inspect(17).journal, journal);
  assert.equal(b.inspect(actor).fields.identity.body, save.body);
  assert.equal(
    (
      await db.query(
        "select count(*)::int AS n from pilot_events where actor=17 and detail->>'kind'='visitor'",
      )
    ).rows[0].n,
    60,
  );
  const cmd = {
    confirm: "RESET VALLEY",
    scope: "lives",
    generation: b.generation,
  };
  await assert.rejects(resetWorld(db, store, b, { ...cmd, confirm: "yes" }));
  await assert.rejects(
    resetWorld(db, store, b, { ...cmd, generation: a.generation }),
  );
  await assert.rejects(
    resetWorld(
      db,
      {
        ...store,
        seed: async () => {
          throw Error("seed failure");
        },
      },
      b,
      cmd,
    ),
    /seed failure/,
  );
  assert.equal((await store.load()).time, s.time);
  assert.ok((await run({ action: "requests" })).calls[0].request);
  const next = await resetWorld(db, store, b, cmd);
  const c = await society(next, db, store, false, {});
  assert.equal(next.time, 582);
  assert.equal(c.inspect(actor).fields.identity.body, save.body);
  assert.equal((await run({ action: "requests" })).calls[0].request, null);
  assert.equal(c.overview().used, 1);
  assert.equal((await run({ action: "history" })).events.length, 0);
  const clear = await resetWorld(db, store, c, {
    ...cmd,
    generation: c.generation,
    scope: "all",
  });
  const d = await society(clear, db, store, false, {});
  assert.equal(d.inspect(actor).fields.identity.revision, 0);
  assert.equal(d.overview().used, 0);
  assert.deepEqual(d.overview().settings, {});
  assert.deepEqual((await run({ action: "requests" })).calls, []);
  assert.deepEqual(clear.wallets, next.wallets);
});

test("two nearby speakers use separate prompts and only their actual words are shared", async (t) => {
  const db = new PGlite();
  const store = await openStore(null, () => ({}), db);
  t.after(() => store.close());
  const s = fresh();
  Object.assign(s, await store.balances());
  for (const i of [16, 32]) {
    Object.assign(s.people[i], {
      pos: [i === 16 ? 10 : 11, 10],
      room: null,
      last: "pitch",
      target: "pitch",
      trip: null,
      path: [],
      pose: null,
      wait: 20,
    });
  }
  const sent = [];
  const fake = async (url, opts) => {
    if (screening(opts)) return cleared;
    sent.push(JSON.parse(opts.body).messages);
    const content =
      sent.length === 1
        ? JSON.stringify({
            action: "propose",
            say: "Walk after practice?",
            where: "park",
            when: "18:00",
            day: 1,
            activity: "walk",
          })
        : "DECLINE I need a quiet evening.";
    return {
      ok: true,
      json: async () => ({ choices: [{ message: { content } }] }),
    };
  };
  const a = await society(
    s,
    db,
    store,
    true,
    { OPENAI_API_KEY: "mock", PHASE2_DAILY_CALLS: "4" },
    fake,
  );
  await control(
    db,
    {
      action: "configure",
      actor: "pilot",
      version: 0,
      provider: "openai",
      model: "gpt-6-luna",
    },
    a,
  );
  for (const [actor, part] of [
    [16, "voice"],
    [16, "opening"],
    [32, "reply"],
  ]) {
    await a.editPrompt({ actor, part, revision: 0, body: "personal-" + part });
  }
  const wait = async () => {
    for (let n = 0; n < 200 && a.busy; n++)
      await new Promise((resolve) => setTimeout(resolve, 10));
    assert.ok(!a.busy);
  };
  a.step();
  await wait();
  s.time += 2;
  a.step();
  await wait();
  assert.equal(sent.length, 2);
  assert.match(sent[0][0].content, /personal-voice/);
  assert.doesNotMatch(sent[1][0].content, /personal-voice/);
  assert.match(sent[0][0].content, /personal-opening/);
  assert.match(sent[1][0].content, /personal-reply/);
  assert.doesNotMatch(JSON.stringify(sent[1]), /personal-opening/);
  assert.equal(JSON.parse(sent[1][1].content).heard, "Walk after practice?");
  assert.equal(a.overview().plans.length, 0);
  assert.ok(
    a
      .overview()
      .feed.some((e) => e.detail.text.includes("declined the invitation")),
  );
  await a.save();
  const { messages, notes } = await control(db, { action: "conversations" }, a);
  assert.equal(messages.length, 2);
  assert.equal(notes.length, 2);
  assert.deepEqual(
    notes.map((e) => e.detail.kind),
    ["proposal", "outcome"],
  );
  assert.ok(
    notes.every(
      (n) => n.detail.conversation === messages[0].detail.conversation,
    ),
  );
  // The same talk read as one friendship, from either end, each line once.
  const pair = messages[0].detail.speaker,
    other = messages[0].detail.other;
  const seen = await control(db, { action: "pair", actor: pair, other }, a),
    back = await control(db, { action: "pair", actor: other, other: pair }, a);
  assert.deepEqual(seen, back);
  assert.equal(
    seen.events.filter((e) => e.detail.kind === "message").length,
    2,
  );
  for (const bad of [other, 50, -1, "1", undefined])
    assert.ok(
      (await control(db, { action: "pair", actor: other, other: bad }, a))
        .error,
    );
  await assert.rejects(
    a.chat(16, "Can you talk?", []),
    /Safety checks unavailable/,
  );
});
