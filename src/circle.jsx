// A handful of people around one table, and what runs between them.
import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, X } from "lucide-react";
import { profiles, first } from "./map.js";
import { faceOf } from "./mission-life.jsx";
import { Pair, Said } from "./pair.jsx";
import { useBox } from "./box.js";
import { feeling, placeName, ties, warmth, when } from "./mind.js";

export function Circle({ who, start, data, api, open, close }) {
  const field = useRef(null),
    back = useRef(null),
    [w, h] = useBox(field),
    [pair, pick] = useState(start ?? (who.length === 2 ? who : null)),
    [hover, point] = useState(null);
  useEffect(() => back.current.focus(), []);
  const list = ties(who, data.people),
    talks = data.dialogues.filter((c) => c.pair.every((i) => who.includes(i))),
    plans = data.plans.filter(
      (p) => p.ended == null && p.pair.every((i) => who.includes(i)),
    ),
    n = who.length,
    size = Math.max(46, Math.min(132, (Math.min(w, h) * 1.9) / (n + 1.6))),
    rx = Math.max(0, w / 2 - size / 2 - 40),
    ry = Math.max(0, h / 2 - size / 2 - 44),
    reach = n === 2 ? Math.min(rx, 230) : Math.min(rx, ry * 1.35),
    at = who.map((_, k) => {
      const a =
        n === 2 ? Math.PI * (1 - k) : -Math.PI / 2 + (k / n) * Math.PI * 2;
      return [
        w / 2 + Math.cos(a) * reach,
        h / 2 + Math.sin(a) * ry * (n === 2 ? 0 : 1),
      ];
    }),
    spot = Object.fromEntries(who.map((i, k) => [i, at[k]]));
  const talking = (a, b) =>
      talks.find((c) => c.pair.includes(a) && c.pair.includes(b)),
    same = (t, p) => p && p.includes(t.a) && p.includes(t.b),
    warm = list.filter((t) => t.n > 0).sort((a, b) => b.n - a.n)[0],
    cold = list.filter((t) => t.n < 0).sort((a, b) => a.n - b.n)[0],
    uneven = [...list].sort(
      (a, b) => Math.abs(b.there - b.back) - Math.abs(a.there - a.back),
    )[0];
  const lines = [
    warm && [
      warm,
      first(warm.a) + " and " + first(warm.b) + " are the closest.",
    ],
    cold && [
      cold,
      first(cold.a) + " and " + first(cold.b) + " are " + feeling(cold.n) + ".",
    ],
    uneven &&
      Math.abs(uneven.there - uneven.back) > 7 && [
        uneven,
        uneven.there > uneven.back
          ? first(uneven.a) +
            " likes " +
            first(uneven.b) +
            " more than it shows."
          : first(uneven.b) +
            " likes " +
            first(uneven.a) +
            " more than it shows.",
      ],
  ].filter(Boolean);
  return (
    <section
      className="mind circle"
      role="dialog"
      aria-label={who.map(first).join(", ") + " together"}
    >
      <header>
        <button
          className="round"
          ref={back}
          onClick={close}
          aria-label="Back to the valley"
        >
          <ArrowLeft />
        </button>
        <div>
          <h1>
            {n === 2
              ? who.map(first).join(" and ")
              : n < 6
                ? who.slice(0, -1).map(first).join(", ") +
                  " and " +
                  first(who.at(-1))
                : n + " people"}
          </h1>
          <p>
            {talks.length
              ? talks.length === 1
                ? talks[0].pair.map(first).join(" and ") + " are talking now."
                : talks.length + " conversations at this table."
              : "Nobody here is talking to each other right now."}
          </p>
        </div>
      </header>
      <div className="aloud">
        {n > 2 &&
          talks.map((c) => (
            <button
              className="listen"
              key={c.id}
              aria-label={"Listen to " + c.pair.map(first).join(" and ")}
              onClick={() => pick(c.pair)}
            >
              {c.said?.slice(-2).map((s, k) => (
                <Said
                  key={c.count + "-" + k}
                  i={s.speaker}
                  text={s.text}
                  mine={s.speaker === c.pair[0]}
                />
              ))}
            </button>
          ))}
        {n > 2 &&
          lines.map(([t, text], k) => (
            <button className="fact" key={k} onClick={() => pick([t.a, t.b])}>
              {text}
            </button>
          ))}
        {plans.slice(0, 4).map((p) => (
          <button className="date" key={p.id} onClick={() => pick(p.pair)}>
            {n > 2 && p.pair.map(first).join(" and ") + ": "}
            {placeName(p.where)}, {when(p.at, data.time)}
          </button>
        ))}
      </div>
      <div
        className="field"
        ref={field}
        onClick={(e) => e.target === e.currentTarget && n > 2 && pick(null)}
      >
        <svg width={w} height={h}>
          {[...list].reverse().map((t) => {
            const [x1, y1] = spot[t.a],
              [x2, y2] = spot[t.b],
              bend = n === 2 ? 0 : 0.18,
              mx = (x1 + x2) / 2 + (w / 2 - (x1 + x2) / 2) * bend,
              my = (y1 + y2) / 2 + (h / 2 - (y1 + y2) / 2) * bend,
              d = `M${x1} ${y1}Q${mx} ${my} ${x2} ${y2}`,
              dim =
                (hover != null && t.a !== hover && t.b !== hover) ||
                (hover == null && pair && n > 2 && !same(t, pair));
            return (
              <g
                key={t.a + "-" + t.b}
                className="tie-line"
                data-dim={dim || undefined}
                role="button"
                tabIndex="0"
                aria-label={
                  first(t.a) + " and " + first(t.b) + ", " + feeling(t.n)
                }
                onClick={() => pick([t.a, t.b])}
                onKeyDown={(e) => e.key === "Enter" && pick([t.a, t.b])}
              >
                <path d={d} stroke="transparent" strokeWidth="22" />
                <path
                  d={d}
                  stroke={warmth(t.n)}
                  strokeWidth={3 + Math.min(14, Math.abs(t.n) / 5)}
                />
                {talking(t.a, t.b) && <path className="talking" d={d} />}
              </g>
            );
          })}
        </svg>
        {who.map((i, k) => (
          <button
            key={i}
            className="seat"
            style={{
              width: size,
              left: at[k][0] - size / 2,
              top: at[k][1] - size / 2,
            }}
            data-talking={talks.some((c) => c.pair.includes(i)) || undefined}
            onPointerEnter={(e) => e.pointerType === "mouse" && point(i)}
            onPointerLeave={() => point(null)}
            onClick={() => open({ mind: i })}
            aria-label={"Open " + profiles[i].name + "’s mind"}
          >
            <img src={faceOf(i)} alt="" />
            <b>{first(i)}</b>
          </button>
        ))}
        {!list.length && w > 0 && (
          <p className="wait">These people hardly know each other yet.</p>
        )}
      </div>
      {pair && (
        <aside className="detail" key={pair.join("-")}>
          <header style={{ background: "#ffd666" }}>
            <h2>{pair.map(first).join(" and ")}</h2>
            <button
              className="round"
              onClick={() => pick(null)}
              aria-label="Close"
            >
              <X />
            </button>
          </header>
          <div>
            <Pair data={data} api={api} a={pair[0]} b={pair[1]} />
          </div>
        </aside>
      )}
    </section>
  );
}
