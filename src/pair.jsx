// Two people, seen from both sides, with everything they said to each other.
import React, { useEffect, useState } from "react";
import { profiles, first } from "./map.js";
import { awake } from "./rest.js";
import { faceOf } from "./mission-life.jsx";
import { feeling, placeName, warmth, when } from "./mind.js";

export const Said = ({ i, text, mine }) => (
  <span className={"said" + (mine ? " mine" : "")}>
    <img src={faceOf(i)} width="30" height="30" alt={first(i)} />
    <span>{text}</span>
  </span>
);
const Feels = ({ data, a, b }) => {
  const n = data.people[a].links?.[b] ?? 0,
    bond = data.people[a].bonds?.[b];
  return (
    <div className="feels">
      <p>
        <strong>{first(a)}</strong> feels <b>{feeling(n)}</b>
        {bond?.friend && ", and counts " + first(b) + " as a friend"}
      </p>
      <div
        className="gauge"
        role="img"
        aria-label={"Feeling " + Math.round(n) + " out of 100"}
      >
        <i
          style={{
            left: 50 + Math.max(-50, Math.min(50, n / 2)) + "%",
            background: warmth(n),
          }}
        />
      </div>
      {bond?.impression && <q>{bond.impression}</q>}
    </div>
  );
};
const quiet =
  /withheld|Model unavailable|commitment intervened|Safety check|provider/i;
export function Pair({ data, api, a, b }) {
  const [events, set] = useState(null),
    [error, say] = useState("");
  useEffect(() => {
    let on = true,
      timer;
    async function load() {
      await awake();
      if (!on) return;
      try {
        const r = await api("pair", { actor: a, other: b });
        if (on) (set(r.events), say(""));
      } catch (e) {
        if (on) say(e.message);
      }
      if (on) timer = setTimeout(load, 6000);
    }
    load();
    return () => {
      on = false;
      clearTimeout(timer);
    };
  }, [a, b]);
  const tie =
      profiles[a].ties.find((t) => t.i === b)?.note ??
      profiles[b].ties.find((t) => t.i === a)?.note,
    live = data.dialogues.find((c) => c.pair.includes(a) && c.pair.includes(b)),
    plans = data.plans.filter(
      (p) => p.ended == null && p.pair.includes(a) && p.pair.includes(b),
    );
  // Newest talk first, but each talk reads downward.
  const talks = [];
  for (const e of events ?? []) {
    const id = e.detail.conversation ?? "plan" + e.detail.plan;
    if (live && id === live.id) continue;
    let t = talks.find((x) => x.id === id);
    if (!t) talks.push((t = { id, at: e.minute, lines: [] }));
    if (
      e.detail.kind === "relationship"
        ? e.detail.impression
        : !quiet.test(e.detail.text)
    )
      t.lines.unshift(e);
  }
  const past = talks.filter((t) =>
    t.lines.some((e) => e.detail.kind !== "relationship"),
  );
  return (
    <div className="pair">
      {(tie || profiles[a].family.includes(b)) && (
        <p className="tie">
          {profiles[a].family.includes(b)
            ? "They live together"
            : "Between them: " + tie}
        </p>
      )}
      <Feels data={data} a={a} b={b} />
      <Feels data={data} a={b} b={a} />
      {plans.map((p) => (
        <p className="date" key={p.id}>
          {p.activity === "walk" ? "Walking from " : "Meeting at "}
          {placeName(p.where)}, {when(p.at, data.time)}
        </p>
      ))}
      {live && (
        <section>
          <h3 className="now">Talking right now</h3>
          {live.said?.map((s, k) => (
            <Said key={k} i={s.speaker} text={s.text} mine={s.speaker === a} />
          ))}
        </section>
      )}
      {error && <p role="alert">{error}</p>}
      {!events && !error && <p>Remembering…</p>}
      {events && !past.length && !live && (
        <p>They have not had a proper conversation yet.</p>
      )}
      {past.slice(0, 6).map((t) => (
        <section key={t.id}>
          <h3>{when(t.at, data.time)}</h3>
          {t.lines.map((e, k) =>
            e.detail.kind === "message" ? (
              <Said
                key={k}
                i={e.detail.speaker}
                text={e.detail.text}
                mine={e.detail.speaker === a}
              />
            ) : (
              <p className="aside" key={k}>
                {e.detail.kind === "relationship"
                  ? first(e.actor) + " thinks: “" + e.detail.impression + "”"
                  : e.detail.text}
              </p>
            ),
          )}
        </section>
      ))}
    </div>
  );
}
