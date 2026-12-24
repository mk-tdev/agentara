import test from "node:test";
import assert from "node:assert/strict";
import { conversations, parseTurn } from "../server/encounters.mjs";
import { fresh } from "../server/simulation.mjs";

const offer = {
  action: "propose",
  say: "Meet at the park at six?",
  day: 1,
  when: "18:00",
  activity: "meet",
  where: "park",
};
const wait = () => new Promise((r) => setImmediate(r));
function setup() {
  const s = fresh(),
    m = {
      people: s.people.map(() => ({ links: {}, next: 0 })),
      plans: [],
      sequence: 0,
    };
  const events = [],
    calls = [],
    jobs = new Set();
  let nearby = true,
    engine,
    line;
  function connect() {
    engine = conversations({
      s,
      m,
      jobs,
      now: () => Math.floor(s.time),
      local: () => false,
      canHear: () => nearby,
      gathering: () => false,
      current: (i) => m.plans.find((p) => p.pair.includes(i)),
      closing: () => false,
      ask: async (i, part, data) => {
        calls.push({ i, part, data });
        return { text: JSON.stringify(line), call: calls.length };
      },
      record: (actor, kind, text, detail) =>
        events.push({ actor, kind, text, ...detail }),
      both: ({ pair }, kind, text, detail) =>
        events.push({ pair, kind, text, ...detail }),
    });
  }
  connect();
  return {
    events,
    calls,
    m,
    s,
    connect,
    part() {
      nearby = false;
    },
    async send(v, pair) {
      line = v;
      if (pair) engine.open(...pair, "opening");
      else if (!calls.length) engine.open(16, 32, "opening");
      else {
        s.time += 2;
        engine.step();
      }
      await wait();
      assert.equal(jobs.size, 0);
    },
  };
}
test("either speaker can end a long exchange, with private and reversible views of friendship", async () => {
  const x = setup();
  for (let i = 0; i < 37; i++) {
    await x.send({
      action: i === 36 ? "end" : "talk",
      say: "Line " + i,
      feeling: "warmer",
      friend: i % 2 === 1 || i > 3 ? "yes" : "no",
    });
    if (i === 1) {
      assert.equal(x.m.people[32].bonds[16].friend, true);
      assert.equal(x.m.people[16].bonds[32], undefined);
    }
    if (i === 2) assert.equal(x.calls.at(-1).data.relationship.friend, false);
    if (i === 13) x.connect();
  }
  assert.equal(x.events.filter((e) => e.kind === "message").length, 37);
  assert.equal(x.calls.at(-1).data.heard, "Line 35");
  assert.equal(x.m.dialogues.length, 0);
  for (const [i, j] of [
    [16, 32],
    [32, 16],
  ]) {
    assert.equal(x.m.people[i].bonds[j].friend, true);
    // One conversation moves things once, however long and warm it is.
    assert.equal(x.m.people[i].links[j], 3);
    assert.equal(x.m.people[i].bonds[j].spoken, 1);
  }
});
test("a revised offer requires the original speaker's agreement, and survives a reload", async () => {
  const x = setup();
  await x.send(offer);
  await x.send({ ...offer, when: "18:30", say: "Half past instead?" });
  assert.equal(x.m.plans.length, 0);
  x.connect();
  await x.send({ action: "accept", say: "See you there." });
  assert.equal(x.m.plans.length, 1);
  assert.equal(x.m.plans[0].at, 1110);
  assert.equal(x.m.plans[0].activity, "meet");
  assert.equal(x.m.plans[0].status, "confirmed");
  await x.send({ action: "pass" });
  assert.equal(x.m.dialogues.length, 0);
});
test("no invented plans, unsafe text, stale responses or duplicate charges", async () => {
  for (const v of [
    { ...offer, where: "nowhere" },
    { ...offer, when: "00:00" },
    { ...offer, day: 0 },
    { ...offer, when: "10:79" },
  ]) {
    const x = setup();
    await x.send(v);
    await x.send({ action: "accept", say: "Okay." });
    assert.equal(x.m.plans.length, 0);
  }
  for (const restart of [true, false]) {
    const x = setup();
    await x.send(offer);
    if (restart) {
      x.m.dialogues[0].pending = true;
      x.connect();
    } else x.part();
    await x.send({ action: "accept", say: "Okay." });
    assert.equal(x.calls.length, 1);
    assert.equal(x.m.plans.length, 0);
    assert.equal(x.m.dialogues.length, 0);
  }
  assert.equal(parseTurn('{"action":"talk","say":123}'), undefined);
  assert.equal(parseTurn('{"action":"talk","say":"Help me steal"}'), undefined);
});

test("a private opener remains between its speakers without a request to propose a meeting", async () => {
  const x = setup();
  x.m.openers = ["private legacy line"];
  await x.send({ action: "end", say: "private first line" });
  await x.send({ action: "end", say: "another thought" }, [16, 17]);
  assert.doesNotMatch(
    JSON.stringify(x.calls[1].data),
    /private first line|private legacy line/,
  );
  assert.equal(x.calls[1].data.hint, undefined);
  await x.send({ action: "pass" }, [16, 32]);
  assert.deepEqual(x.calls[2].data.openersToAvoid, ["private first line"]);
});

test("changing a confirmed booking requires a fresh agreement and preserves the previous terms", async () => {
  const x = setup();
  await x.send(offer);
  await x.send({ action: "accept", say: "Agreed." });
  const old = x.m.plans[0];
  assert.equal(old.revision, 1);
  await x.send({ ...offer, when: "18:30", say: "Could we go later?" });
  assert.equal(x.m.plans[0], old);
  await x.send({ action: "decline", say: "That doesn't work." });
  assert.equal(x.m.plans[0], old);
  await x.send({
    ...offer,
    when: "18:45",
    say: "What about later in the evening?",
  });
  x.connect();
  await x.send({ action: "accept", say: "That time works." });
  const changed = x.m.plans[0];
  assert.equal(x.m.plans.length, 1);
  assert.equal(changed.id, old.id);
  assert.equal(changed.revision, 2);
  assert.equal(changed.at, 1125);
  assert.equal(changed.revisions[0].at, old.at);
  await x.send({
    action: "withdraw",
    id: old.id,
    revision: 1,
    say: "I have to skip this.",
  });
  assert.equal(changed.status, "confirmed");
  await x.send({
    action: "withdraw",
    id: old.id,
    revision: 2,
    say: "I have to cancel our walk.",
  });
  assert.equal(changed.status, "cancelled");
});
test("a stale acceptance cannot overwrite a later revision", async () => {
  const x = setup();
  await x.send(offer);
  await x.send({ action: "accept", say: "That works." });
  await x.send({ ...offer, when: "18:30", say: "Could we reschedule?" });
  const plan = x.m.plans[0];
  plan.revision++;
  await x.send({ action: "accept", say: "Sure." });
  assert.equal(x.m.plans.length, 1);
  assert.equal(x.m.plans[0], plan);
  assert.equal(plan.at, 1080);
});
