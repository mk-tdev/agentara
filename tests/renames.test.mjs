import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { settleNames, renamer } from "../server/renames.mjs";
import { society } from "../server/society.mjs";
import { checkpoint } from "../server/control.mjs";
import { archivedSpeech } from "../server/recall.mjs";
import { reviews } from "../server/reviews.mjs";
import { openStore } from "../server/store.mjs";
import { fresh } from "../server/simulation.mjs";
import { profiles } from "../src/map.js";

const vet = profiles.findIndex((p) => p.id === "Arjun Singh"),
  emil = profiles.findIndex((p) => p.name === "Emil Huber");
const digest = (s) => createHash("sha256").update(s).digest("hex");

test("a new name reaches full names, first names and surnames, not parts of words", () => {
  const { text } = renamer([["Arjun Singh", "Muthu"]]);
  assert.equal(
    text(
      "Arjun Singh met Emil.\nArjun's calf likes Dr. Singh. Arjuna, Singhal.",
    ),
    "Muthu met Emil.\nMuthu's calf likes Dr. Muthu. Arjuna, Singhal.",
  );
  // Two residents share a surname, so one leaving it does not take it along.
  assert.equal(
    renamer([["Emil Huber", "Max"]]).text("Rosa Huber"),
    "Rosa Huber",
  );
});

test("a saved valley opens after a resident takes a new name", async (t) => {
  const db = new PGlite();
  const store = await openStore(null, () => ({}), db);
  t.after(() => store.close());
  assert.equal(await settleNames(db), 0, "a new valley has nothing to settle");
  const s = fresh();
  Object.assign(s, await store.balances(), { sky: { weather: "clear" } });
  await society(s, db, store, true, {});

  // The valley as the previous version saved it.
  const secret = "I promise the calf will live";
  const note = "Arjun Singh: " + secret;
  const minds = {
    names: profiles.map((p) => p.id),
    people: profiles.map(() => ({ links: {}, memory: [], next: 0 })),
    plans: [],
    next: 0,
    sequence: 0,
    feed: [],
  };
  minds.people[emil].memory.push({ text: "Told Arjun about leaving" });
  minds.people[emil].links[vet] = 7;
  await checkpoint(db, minds, { feed: ["Arjun Singh went home"] }, [
    {
      actor: emil,
      minute: 600,
      detail: { kind: "message", speaker: vet, other: vet, text: secret },
    },
    {
      actor: emil,
      minute: 601,
      detail: {
        kind: "message",
        speaker: emil,
        other: vet,
        text: "Thanks, Arjun",
      },
    },
  ]);
  s.people[emil].log = ["Ran into Arjun"];
  await store.save(s);
  await db.query(
    "INSERT INTO chats(resident,message,reply,at_minute) VALUES($1,'Where is Arjun?','With a calf',600)",
    [emil],
  );
  await db.query(
    `INSERT INTO pilot_reviews(actor,experience,revision,channel,minute,mode,note,fingerprint,highlight)
     VALUES($1,1,1,$2,600,'exclude',NULL,$3,$3)`,
    [emil, "pair-" + vet, digest(note)],
  );

  assert.equal(await settleNames(db), 1);
  assert.equal(await settleNames(db), 0, "only once");
  for (const [table, column] of [
    ["town", "data"],
    ["pilot_events", "detail"],
    ["chats", "message"],
    ["pilot_state", "overview"],
  ]) {
    const { rows } = await db.query(
      `SELECT ${column}::text AS v FROM ${table}`,
    );
    const all = rows.map((r) => r.v).join();
    assert.doesNotMatch(all, /Arjun/, table);
    assert.match(all, /Muthu/, table);
  }
  const saved = (await db.query("SELECT minds FROM pilot_state")).rows[0].minds;
  assert.equal(
    saved.names[vet],
    "Arjun Singh",
    "the previous version still opens it",
  );
  assert.equal(saved.called[vet], "Muthu");
  assert.equal(saved.people[emil].memory[0].text, "Told Muthu about leaving");
  assert.equal(saved.people[emil].links[vet], 7);

  // What the owner struck from memory stays out of it.
  const archive = await archivedSpeech(db, emil, "pair-" + vet, "calf");
  assert.match(archive[0].note, /^Muthu: /);
  const view = (await reviews(db)).context(
    emil,
    { summaries: {}, recent: [], evidence: [] },
    archive,
    {},
    null,
  );
  assert.ok(view.archive.every((e) => !e.note.includes("calf")));
  await society(await store.load(), db, store, true, {});
});
