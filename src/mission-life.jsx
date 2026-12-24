import React, { useEffect, useMemo, useState } from "react";
import { profiles, first } from "./map.js";
import { awake } from "./rest.js";

const clock = (t) =>
  String(Math.floor(t / 60) % 24).padStart(2, "0") +
  ":" +
  String(Math.floor(t) % 60).padStart(2, "0");
export const faceOf = (i) =>
  "/assets/people/portrait-" + String(i).padStart(2, "0") + ".webp";
export const Head = ({ i, size = 34 }) => (
  <img
    className="head"
    src={faceOf(i)}
    alt=""
    width={size}
    height={size}
    loading="lazy"
  />
);

// ---------------------------------------------------------------- network
const W = 1000,
  H = 760,
  R = 29;
// Households and old ties pull people together, everyone else pushes apart.
// It always settles the same way, so faces stay where you learned them.
function arrange() {
  const n = profiles.length,
    at = profiles.map((_, i) => {
      const a = i * 2.399963,
        r = 48 * Math.sqrt(i + 1);
      return [W / 2 + Math.cos(a) * r * 1.25, H / 2 + Math.sin(a) * r];
    }),
    pulls = [];
  profiles.forEach((p, i) => {
    for (const j of p.family) if (i < j) pulls.push([i, j, 78, 0.12]);
    for (const { i: j } of p.ties) pulls.push([i, j, 135, 0.03]);
  });
  for (let step = 0; step < 420; step++) {
    const cool = 1 - step / 460;
    for (const [i, j, long, k] of pulls) {
      const dx = at[j][0] - at[i][0],
        dy = at[j][1] - at[i][1],
        d = Math.hypot(dx, dy) || 1,
        f = ((d - long) / d) * k * cool;
      at[i][0] += dx * f;
      at[i][1] += dy * f;
      at[j][0] -= dx * f;
      at[j][1] -= dy * f;
    }
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const dx = at[j][0] - at[i][0] || 0.1,
          dy = at[j][1] - at[i][1],
          d = Math.hypot(dx, dy) || 1;
        if (d > 190) continue;
        const f = (d < 84 ? (84 - d) * 0.5 : ((190 - d) / 190) * 1.6) / d;
        at[i][0] -= dx * f;
        at[i][1] -= dy * f;
        at[j][0] += dx * f;
        at[j][1] += dy * f;
      }
      at[i][0] = Math.max(R + 14, Math.min(W - R - 14, at[i][0]));
      at[i][1] = Math.max(R + 8, Math.min(H - R - 26, at[i][1]));
    }
  }
  return at;
}
const mix = (a, b, k) =>
  "rgb(" + a.map((v, n) => Math.round(v + (b[n] - v) * k)).join(",") + ")";
const shade = (n) =>
  mix(
    [168, 182, 184],
    n < 0 ? [38, 104, 176] : [206, 78, 34],
    Math.min(1, Math.abs(n) / 45),
  );
const signed = (n) => (n > 0 ? "+" + n : String(n));
export function Network({ data, i, focus, Bond }) {
  const at = useMemo(arrange, []),
    [near, hover] = useState(null);
  const edges = [];
  for (let a = 0; a < profiles.length; a++)
    for (let b = a + 1; b < profiles.length; b++) {
      const x = data.people[a].links[b],
        y = data.people[b].links[a],
        family = profiles[a].family.includes(b),
        tie =
          profiles[a].ties.some((t) => t.i === b) ||
          profiles[b].ties.some((t) => t.i === a);
      if (x == null && y == null && !family && !tie) continue;
      edges.push({ a, b, n: ((x ?? 0) + (y ?? 0)) / 2 });
    }
  const mine = edges.filter((e) => e.a === i || e.b === i),
    known = new Map(mine.map((e) => [e.a === i ? e.b : e.a, e.n]));
  const order = [...known].sort((x, y) => y[1] - x[1]);
  return (
    <>
      <div className="web">
        <svg viewBox={"0 0 " + W + " " + H} aria-label="Who is close to whom">
          {edges
            .slice()
            .sort((x, y) => mine.includes(x) - mine.includes(y))
            .map((e) => {
              const lit = e.a === i || e.b === i;
              return (
                <line
                  key={e.a + "-" + e.b}
                  x1={at[e.a][0]}
                  y1={at[e.a][1]}
                  x2={at[e.b][0]}
                  y2={at[e.b][1]}
                  stroke={shade(e.n)}
                  strokeWidth={1.4 + Math.min(6, Math.abs(e.n) / 11)}
                  opacity={lit ? 1 : 0.3}
                />
              );
            })}
          {profiles.map((p, k) => {
            const [x, y] = at[k],
              lit = k === i || known.has(k);
            return (
              <g
                key={k}
                transform={"translate(" + x + " " + y + ")"}
                className={"node" + (k === i ? " chosen" : lit ? "" : " far")}
                role="button"
                tabIndex="0"
                aria-label={p.name}
                onClick={() => focus(k)}
                onKeyDown={(e) => e.key === "Enter" && focus(k)}
                onPointerEnter={() => hover(k)}
                onPointerLeave={() => hover(null)}
              >
                <circle
                  r={R + 3}
                  fill={
                    k === i ? "#c92f34" : lit ? shade(known.get(k)) : "#fff"
                  }
                />
                <image
                  href={faceOf(k)}
                  x={-R}
                  y={-R}
                  width={R * 2}
                  height={R * 2}
                />
                <text y={R + 17}>{k === near ? p.name : first(k)}</text>
              </g>
            );
          })}
        </svg>
      </div>
      <p className="scale">
        <span>At odds</span>
        <i
          style={{
            background:
              "linear-gradient(90deg," +
              [-45, -20, 0, 20, 45].map(shade).join(",") +
              ")",
          }}
        />
        <span>Close</span>
        <span>A thicker line is a stronger feeling, either way.</span>
      </p>
      <h2>{profiles[i].name}</h2>
      {order.map(([k, n]) => {
        const seen = data.people[i].bonds?.[k]?.impression;
        return (
          <button className="row person" key={k} onClick={() => focus(k)}>
            <Head i={k} size={52} />
            <span>
              <strong>{profiles[k].name}</strong> · {signed(Math.round(n))}
              <br />
              {profiles[i].family.includes(k)
                ? "Household"
                : (profiles[i].ties.find((t) => t.i === k)?.note ??
                  profiles[k].ties.find((t) => t.i === i)?.note ??
                  "Neighbor")}
              {seen && (
                <em>
                  {first(i)} privately: “{seen}”
                </em>
              )}
              <Bond data={data} i={i} k={k} />
            </span>
          </button>
        );
      })}
      {!order.length && <p>No links yet. They have not met anyone.</p>}
    </>
  );
}

// ------------------------------------------------------------------ today
const Pair = ({ who, pick, children, minute }) => (
  <button className="row person" onClick={() => pick(who[0], true)}>
    <span className="heads">
      {who.slice(0, 3).map((k) => (
        <Head key={k} i={k} size={46} />
      ))}
    </span>
    <span>{children}</span>
    {minute != null && <time>{clock(minute)}</time>}
  </button>
);
export function Today({ data, api, pick }) {
  const last = Math.floor(data.time / 1440),
    [day, turn] = useState(last),
    [d, set] = useState(null),
    [error, say] = useState("");
  useEffect(() => {
    let on = true,
      timer;
    async function load() {
      await awake();
      if (!on) return;
      try {
        const v = await api("today", { day });
        if (on) (set(v), say(""));
      } catch (e) {
        if (on) say(e.message);
      }
      if (on && day === last) timer = setTimeout(load, 8000);
    }
    load();
    return () => {
      on = false;
      clearTimeout(timer);
    };
  }, [day, last]);
  const v = d?.day === day ? d : null;
  const part = (title, list, none) =>
    (list.length > 0 || none) && (
      <section className="chapter">
        <h2>{title}</h2>
        {list.length ? list : <p>{none}</p>}
      </section>
    );
  return (
    <main className="today">
      <article>
        <div className="line">
          <h1>{day === last ? "Today" : "Day " + (day + 1)}</h1>
          <div className="turn">
            <button disabled={!day} onClick={() => turn(day - 1)}>
              ‹ Day before
            </button>
            <button disabled={day >= last} onClick={() => turn(day + 1)}>
              Day after ›
            </button>
          </div>
        </div>
        {error && <p role="alert">{error}</p>}
        {!v && !error && <p>Reading the day’s records…</p>}
        {v && (
          <>
            <p className="headline">{v.headline}</p>
            <div className="chapters">
              <div>
                {part(
                  "Overheard",
                  v.overheard.map((t) => (
                    <Pair
                      key={t.id}
                      who={[t.line.i, ...t.who.filter((k) => k !== t.line.i)]}
                      minute={t.minute}
                      pick={pick}
                    >
                      “{t.line.text}”
                      <small>
                        {t.who.length > 2
                          ? t.who.map(first).join(", ")
                          : t.who.map(first).join(" and ")}{" "}
                        · {t.turns} lines
                      </small>
                    </Pair>
                  )),
                  "Nothing yet.",
                )}
              </div>
              <div>
                {part(
                  "Plans made",
                  v.plans.map((p, k) => (
                    <Pair
                      key={k}
                      who={[p.i, p.j].filter((n) => n != null)}
                      minute={p.minute}
                      pick={pick}
                    >
                      {p.text}
                    </Pair>
                  )),
                  "Nobody has made plans on this day.",
                )}
                {part(
                  "Meetings that happened",
                  v.kept.map((p, k) => (
                    <Pair
                      key={k}
                      who={[p.i, p.j].filter((n) => n != null)}
                      minute={p.minute}
                      pick={pick}
                    >
                      {p.text}
                    </Pair>
                  )),
                )}
                {part(
                  "Meetings missed",
                  v.missed.map((p, k) => (
                    <Pair
                      key={k}
                      who={[p.i, p.j].filter((n) => n != null)}
                      minute={p.minute}
                      pick={pick}
                    >
                      {p.text}
                    </Pair>
                  )),
                )}
                {part(
                  "New friends",
                  v.friends.map((f, k) => (
                    <Pair key={k} who={[f.i, f.j]} pick={pick}>
                      {first(f.i)} now counts {first(f.j)} as a friend.
                    </Pair>
                  )),
                )}
                {[
                  ["Growing closer", v.warmer],
                  ["Cooling off", v.cooler],
                ].map(([title, list]) => (
                  <React.Fragment key={title}>
                    {part(
                      title,
                      list.map((c, k) => (
                        <Pair key={k} who={[c.i, c.j]} pick={pick}>
                          {first(c.i)} about {first(c.j)}, {signed(c.by)}
                          {c.impression && <small>“{c.impression}”</small>}
                        </Pair>
                      )),
                    )}
                  </React.Fragment>
                ))}
                {part(
                  "Most talkative",
                  v.talkative.map(({ i, n }) => (
                    <Pair key={i} who={[i]} pick={pick}>
                      {profiles[i].name}, {n}{" "}
                      {n === 1 ? "conversation" : "conversations"}
                    </Pair>
                  )),
                )}
                {v.guests.talks > 0 &&
                  part("Visitors", [
                    <p key="v">
                      {v.guests.names.length
                        ? v.guests.names.join(", ")
                        : "Visitors"}{" "}
                      talked with {v.guests.residents.map(first).join(", ")}.
                    </p>,
                  ])}
              </div>
            </div>
          </>
        )}
      </article>
    </main>
  );
}
