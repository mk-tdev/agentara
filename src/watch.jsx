// Mission Control's front door. The valley as a living picture, a brain for
// every face in it, and nothing to read until you ask.
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarHeart,
  Check,
  CloudRain,
  Heart,
  Home,
  Lightbulb,
  MessageCircle,
  Minus,
  Moon,
  Pause,
  Play,
  Plus,
  Search,
  Ship,
  ShoppingBag,
  Smile,
  Users,
  Wrench,
  X,
} from "lucide-react";
import "@fontsource-variable/shantell-sans/bnce.css";
import { profiles, first } from "./map.js";
import { blocks, cabins } from "./town.js";
import { dayName } from "./almanac.js";
import { portraitOf } from "./residents.js";
import { sheet } from "./valley-sheet.js";
import { valley } from "./session.js";
import { faceOf } from "./mission-life.jsx";
import { useBox } from "./box.js";
import { Mind } from "./brain.jsx";
import { Circle } from "./circle.jsx";
import {
  circles,
  clock,
  doing,
  headline,
  settle,
  soon,
  stories,
  warmth,
  when,
} from "./mind.js";

const Portrait = ({ i, size }) => (
  <img className="portrait" src={faceOf(i)} width={size} height={size} alt="" />
);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// The part of the valley where most of life happens.
const heart = { x: 2, y: -20, w: 262, h: 214 };
function frame(w, h) {
  const k = Math.max(
    Math.min(w / heart.w, h / heart.h),
    w / sheet.w,
    h / sheet.h,
    2.1,
  );
  return { x: heart.x, y: heart.y, k };
}
function hold(v, w, h) {
  const k = clamp(v.k, Math.max(w / sheet.w, h / sheet.h), 16),
    rx = w / k / 2,
    ry = h / k / 2;
  return {
    k,
    x: clamp(v.x, sheet.x + rx, sheet.x + sheet.w - rx),
    y: clamp(v.y, sheet.y + ry, sheet.y + sheet.h - ry),
  };
}
const ramp = (a, b, x) => clamp((x - a) / (b - a), 0, 1);
function light(t) {
  const h = (t % 1440) / 60;
  return {
    night: Math.max(ramp(19, 21.5, h), 1 - ramp(4.5, 7, h)),
    glow: Math.max(
      Math.min(ramp(17, 19, h), 1 - ramp(19.5, 21, h)),
      Math.min(ramp(4.5, 6, h), 1 - ramp(6.5, 8.5, h)),
    ),
  };
}

function Sky({ data, speed }) {
  const h = (data.time % 1440) / 60,
    day = h >= 6 && h < 20,
    along = day ? (h - 6) / 14 : ((h + 4) % 24) / 10,
    x = 10 + along * 80,
    y = 44 - Math.sin(along * Math.PI) * 32;
  return (
    <section className="sky">
      <svg viewBox="0 0 100 50" aria-hidden="true">
        <path d="M10 44Q50 -20 90 44" />
        <circle
          cx={x}
          cy={y}
          r={day ? 7 : 5.5}
          className={day ? "sun" : "moon"}
        />
      </svg>
      <div>
        <strong>{clock(data.time)}</strong>
        <span>
          {dayName(data.time)}, day {Math.floor(data.time / 1440) + 1}
        </span>
      </div>
      <button
        className="round"
        onClick={() => speed(data.speed ? 0 : 1)}
        aria-label={data.speed ? "Pause the valley" : "Let the valley run"}
        title={data.speed ? "Pause" : "Run"}
      >
        {data.speed ? <Pause /> : <Play />}
      </button>
      {data.speed > 0 && (
        <button
          className="round pace"
          onClick={() => speed(data.speed === 4 ? 1 : data.speed * 2)}
          title="Change pace"
          aria-label={"Pace, now " + data.speed + " times"}
        >
          {data.speed}×
        </button>
      )}
    </section>
  );
}

// The last thing that happened to somebody, worn for a few minutes.
function moments(data) {
  const out = {};
  for (const { actor, minute, detail: d } of data.feed) {
    if (data.time - minute > 14 || out[actor]) continue;
    const Icon =
      d.kind === "plan"
        ? CalendarHeart
        : d.kind === "relationship" && d.after !== d.before
          ? d.after > d.before
            ? Heart
            : CloudRain
          : d.kind === "reflection"
            ? Lightbulb
            : /^Bought/.test(d.text)
              ? ShoppingBag
              : /^Caught up/.test(d.text)
                ? Smile
                : null;
    if (Icon) out[actor] = { Icon, text: d.text, kind: d.kind };
  }
  return out;
}
const near = (a, b) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
// Give each conversation the emptiest spot beside whoever spoke last.
function bubbles(data, at, size, w, h, taken) {
  const placed = [];
  return data.dialogues.flatMap((c) => {
    const last = c.said?.at(-1);
    if (!last) return [];
    const [x, y] = at[last.speaker],
      bw = Math.min(208, w * 0.52),
      text =
        last.text.length > 110
          ? last.text.slice(0, 106).trim() + "…"
          : last.text,
      bh = 24 + Math.ceil((text.length * 7.6) / (bw - 24)) * 19;
    let best;
    for (const up of [true, false])
      for (const lean of [0.5, 0.2, 0.8]) {
        const b = {
          x: clamp(x - bw * lean, 8, w - bw - 8),
          y: up ? y - size / 2 - bh - 12 : y + size / 2 + 12,
          w: bw,
          h: bh,
          up,
        };
        const cost =
          near(b, { x: 0, y: -999, w, h: 999 }) * 9 +
          near(b, { x: 0, y: h, w, h: 999 }) * 9 +
          [...placed, ...taken].reduce((n, p) => n + near(b, p) * 4, 0) +
          at.reduce(
            (n, [fx, fy]) =>
              n +
              near(b, {
                x: fx - size / 2,
                y: fy - size / 2,
                w: size,
                h: size,
              }),
            0,
          );
        if (!best || cost < best.cost) best = { ...b, cost };
      }
    placed.push(best);
    return [{ ...best, c, text, tail: clamp(x - best.x, 18, bw - 18) }];
  });
}

const lenses = {
  all: ["Everyone", Users],
  talking: ["Talking", MessageCircle],
  meeting: ["Getting together", CalendarHeart],
  asleep: ["Asleep", Moon],
};
function members(lens, data) {
  if (lens === "talking") return data.dialogues.flatMap((c) => c.pair);
  if (lens === "meeting") return soon(data).flatMap((p) => p.members ?? p.pair);
  if (lens === "asleep")
    return data.people.flatMap((p, i) => (doing(p) === "asleep" ? [i] : []));
  return data.people.map((_, i) => i);
}

function Finder({ data, chosen, toggle, open, close }) {
  const [q, type] = useState(""),
    field = useRef(null),
    want = q.trim().toLowerCase();
  useEffect(() => field.current.focus(), []);
  const list = profiles
      .map((p, i) => i)
      .filter((i) =>
        [profiles[i].name, profiles[i].job, data.people[i].status]
          .join(" ")
          .toLowerCase()
          .includes(want),
      ),
    groups = circles(data).filter((c) =>
      [c.name, ...c.who.map((i) => profiles[i].name)]
        .join(" ")
        .toLowerCase()
        .includes(want),
    );
  return (
    <aside className="finder" aria-label="Find people">
      <header>
        <h2>Find someone</h2>
        <button className="round" onClick={close} aria-label="Close">
          <X />
        </button>
      </header>
      <label>
        Name, job or what they are doing
        <input
          ref={field}
          type="search"
          value={q}
          onChange={(e) => type(e.target.value)}
        />
      </label>
      <div className="finds">
        {groups.length > 0 && <h3>Groups</h3>}
        <div className="groups">
          {groups.map((c, n) => (
            <button
              key={c.name + n}
              className={c.live ? "live" : ""}
              onClick={() => open({ group: c.who })}
            >
              <span className="stack">
                {c.who.slice(0, 4).map((i) => (
                  <Portrait key={i} i={i} size={34} />
                ))}
                {c.who.length > 4 && <b>+{c.who.length - 4}</b>}
              </span>
              {c.name}
            </button>
          ))}
        </div>
        <h3>People</h3>
        {list.map((i) => (
          <div className="find" key={i}>
            <button onClick={() => open({ mind: i })}>
              <Portrait i={i} size={42} />
              <span>
                <strong>{profiles[i].name}</strong>
                {data.people[i].status}
              </span>
            </button>
            <button
              className="round"
              aria-pressed={chosen.includes(i)}
              aria-label={
                (chosen.includes(i) ? "Take " : "Add ") +
                profiles[i].name +
                (chosen.includes(i) ? " out of the group" : " to a group")
              }
              onClick={() => toggle(i)}
            >
              {chosen.includes(i) ? <Check /> : <Plus />}
            </button>
          </div>
        ))}
        {!list.length && !groups.length && (
          <p>Nobody matches “{q}”. Try a first name or a job.</p>
        )}
      </div>
    </aside>
  );
}

const read = () => {
  const [, kind, ids] = /^#(mind|group)-([\d-]+)$/.exec(location.hash) ?? [],
    who = [...new Set((ids ?? "").split("-").map(Number))].filter(
      (i) => profiles[i],
    );
  return kind === "mind" && who.length
    ? { mind: who[0] }
    : kind === "group" && who.length > 1
      ? { group: who }
      : {};
};
const write = (v) =>
  v.mind != null
    ? "#mind-" + v.mind
    : v.group
      ? "#group-" + v.group.join("-")
      : "#";

export function Watch({ data, api, speed, workshop, record, notice }) {
  const stage = useRef(null),
    [w, h] = useBox(stage),
    [view, look] = useState(null),
    [open, set] = useState(read),
    [lens, focus] = useState("all"),
    [chosen, choose] = useState([]),
    [finding, find] = useState(false),
    [hover, point] = useState(null),
    drag = useRef(null),
    // When the owner last moved the picture. Faces follow at once, not in a glide.
    moved = useRef(0),
    from = useRef(null);
  const go = (next) => {
    if (!open.group && open.mind == null) from.current = document.activeElement;
    find(false);
    window.history.pushState(null, "", write(next));
    set(next);
    if (next.mind == null && !next.group)
      requestAnimationFrame(() => from.current?.focus?.());
  };
  const deep = open.mind != null || !!open.group;
  useEffect(() => {
    const turn = () => set(read());
    window.addEventListener("popstate", turn);
    return () => window.removeEventListener("popstate", turn);
  }, []);
  useEffect(() => {
    function key(e) {
      if (e.target.matches("input,select,textarea") && e.key !== "Escape")
        return;
      if (e.key === "Escape") {
        if (finding) find(false);
        else if (deep) go({});
        else if (chosen.length) choose([]);
      } else if (e.key === "/" && !deep) {
        e.preventDefault();
        find(true);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  const v = hold(view ?? frame(w || 1, h || 1), w || 1, h || 1);
  const move = (next) => {
    moved.current = Date.now();
    look(hold(next, w, h));
  };
  const zoom = (by, x = w / 2, y = h / 2) => {
    const k = hold({ ...v, k: v.k * by }, w, h).k,
      grow = 1 / v.k - 1 / k;
    move({ k, x: v.x + (x - w / 2) * grow, y: v.y + (y - h / 2) * grow });
  };
  // React listens to the wheel passively, and this one has to hold the page.
  const spin = useRef();
  spin.current = (e) => {
    e.preventDefault();
    const r = stage.current.getBoundingClientRect();
    zoom(Math.exp(-e.deltaY * 0.0014), e.clientX - r.left, e.clientY - r.top);
  };
  useEffect(() => {
    const el = stage.current,
      turn = (e) => spin.current(e);
    el.addEventListener("wheel", turn, { passive: false });
    return () => el.removeEventListener("wheel", turn);
  }, []);

  const size = w < 700 ? 34 : v.k > 7 ? 54 : 42,
    screen = ([x, y]) => [w / 2 + (x - v.x) * v.k, h / 2 + (y - v.y) * v.k],
    raw = data.people.map((p) => screen(p.pos)),
    away = raw.map(([x, y]) => x < -8 || y < -8 || x > w + 8 || y > h + 8),
    crowd = away.filter(Boolean).length > 12,
    at = useMemo(
      () =>
        w
          ? settle(raw, size + (v.k > 7 ? 26 : 4), w, h, w < 700 ? 186 : 72)
          : raw,
      [data, v.x, v.y, v.k, w, h],
    );
  const shown = new Set(members(lens, data)),
    marks = moments(data),
    { night, glow } = light(data.time),
    lit = hover ?? null,
    friends =
      lit == null
        ? []
        : Object.entries(data.people[lit].links ?? {})
            .map(([k, n]) => [Number(k), n])
            .filter(([k, n]) => n && !(crowd && away[k]))
            .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
            .slice(0, 6);
  const talks = w
    ? bubbles(data, at, size, w, h, [
        { x: 0, y: 0, w: Math.min(330, w), h: 130 },
        { x: w - 330, y: 0, w: 330, h: 74 },
        { x: w / 2 - 300, y: h - 74, w: 600, h: 74 },
        ...(w > 700 ? [{ x: 0, y: h - 200, w: 350, h: 200 }] : []),
      ])
    : [];
  const toggle = (i) =>
    choose((c) => (c.includes(i) ? c.filter((k) => k !== i) : [...c, i]));
  const land = {
    width: sheet.w * v.k,
    height: sheet.h * v.k,
    transform: `translate(${w / 2 + (sheet.x - v.x) * v.k}px, ${h / 2 + (sheet.y - v.y) * v.k}px)`,
  };
  const tales = stories(data, w < 700 ? 1 : 3);
  return (
    <div role="main" className="watch" data-night={night > 0.5 || undefined}>
      <div
        className="stage"
        ref={stage}
        inert={deep}
        data-still={Date.now() - moved.current < 300 || undefined}
        onPointerDown={(e) => {
          if (e.button) return;
          drag.current = { x: e.clientX, y: e.clientY, v, id: e.pointerId };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || !e.buttons) return;
          const dx = e.clientX - d.x,
            dy = e.clientY - d.y;
          if (!d.on && Math.hypot(dx, dy) < 5) return;
          if (!d.on) stage.current.setPointerCapture(d.id);
          d.on = true;
          move({ ...d.v, x: d.v.x - dx / v.k, y: d.v.y - dy / v.k });
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        <img
          className="land"
          src="/valley.svg"
          alt=""
          draggable="false"
          style={land}
        />
        <div className="glow" style={{ opacity: glow * 0.42 }} />
        <div className="night" style={{ opacity: night * 0.8 }} />
        <svg
          className="windows"
          style={{ ...land, opacity: night }}
          viewBox={`${sheet.x} ${sheet.y} ${sheet.w} ${sheet.h}`}
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="lamp">
              <stop offset="0" stopColor="#ffdf80" stopOpacity=".85" />
              <stop offset="1" stopColor="#ffb84d" stopOpacity="0" />
            </radialGradient>
          </defs>
          {[...blocks, ...cabins].map((b) => (
            <circle key={b.key} cx={b.x} cy={b.z} r="11" fill="url(#lamp)" />
          ))}
        </svg>
        <svg className="threads" width={w} height={h} aria-hidden="true">
          {friends.map(([k, n]) => (
            <line
              key={k}
              x1={at[lit][0]}
              y1={at[lit][1]}
              x2={at[k][0]}
              y2={at[k][1]}
              stroke={warmth(n)}
              strokeWidth={2 + Math.min(7, Math.abs(n) / 8)}
            />
          ))}
          {data.dialogues.map(({ id, pair: [a, b] }) => (
            <line
              key={id}
              className="talking"
              x1={at[a][0]}
              y1={at[a][1]}
              x2={at[b][0]}
              y2={at[b][1]}
            />
          ))}
        </svg>
        {data.people.map((p, i) => {
          if (!w || (crowd && away[i])) return null;
          const state = doing(p),
            mark = marks[i],
            talking = data.dialogues.some((c) => c.pair.includes(i));
          return (
            <button
              key={i}
              className="folk"
              style={{
                width: size,
                height: size,
                transform: `translate(${at[i][0] - size / 2}px, ${at[i][1] - size / 2}px)`,
              }}
              data-state={state}
              data-talking={talking || undefined}
              data-away={away[i] || undefined}
              data-far={
                !shown.has(i) ||
                (lit != null && lit !== i && !friends.some(([k]) => k === i)) ||
                undefined
              }
              data-picked={chosen.includes(i) || undefined}
              aria-label={profiles[i].name + ". " + p.status}
              onPointerEnter={(e) => e.pointerType === "mouse" && point(i)}
              onPointerLeave={() => point(null)}
              onFocus={(e) => e.target.matches(":focus-visible") && point(i)}
              onBlur={() => point(null)}
              onClick={(e) =>
                e.shiftKey || chosen.length ? toggle(i) : go({ mind: i })
              }
            >
              <img src={faceOf(i)} alt="" draggable="false" />
              {state === "asleep" ? (
                <i className="mark">
                  <Moon />
                </i>
              ) : state === "afloat" ? (
                <i className="mark">
                  <Ship />
                </i>
              ) : (
                mark && (
                  <i className="mark" data-kind={mark.kind} title={mark.text}>
                    <mark.Icon />
                  </i>
                )
              )}
              {(v.k > 7 || lit === i || friends.some(([k]) => k === i)) && (
                <span className="name">
                  {lit === i ? profiles[i].name : first(i)}
                  {lit === i && <small>{p.status}</small>}
                </span>
              )}
            </button>
          );
        })}
        {(data.guests ?? [])
          .filter((g) => g.inside)
          .map((g) => {
            const [x, y] = screen(g.pos);
            return (
              <div
                key={g.id}
                className="folk guest"
                style={{
                  width: size,
                  height: size,
                  transform: `translate(${x - size / 2}px, ${y - size / 2}px)`,
                }}
              >
                <img src={portraitOf(g.look)} alt="" />
                <span className="name">
                  {g.name}
                  <small>visiting</small>
                </span>
              </div>
            );
          })}
        {lit == null &&
          talks.map((b) => (
            <button
              key={b.c.id}
              className={"say" + (b.up ? " up" : "")}
              style={{
                left: b.x,
                top: b.up ? undefined : b.y,
                bottom: b.up ? h - b.y - b.h : undefined,
                width: b.w,
                "--tail": b.tail + "px",
              }}
              onClick={() => go({ group: b.c.pair, pair: b.c.pair })}
              aria-label={
                "Listen to " + b.c.pair.map(first).join(" and ") + ": " + b.text
              }
            >
              {b.text}
            </button>
          ))}
      </div>
      <div className="over" inert={deep}>
        <div className="top">
          <div>
            <Sky data={data} speed={speed} />
            <p className="headline" role="status">
              {notice || headline(data)}
            </p>
          </div>
          <nav aria-label="Tools">
            <button onClick={() => find(!finding)} aria-expanded={finding}>
              <Search /> Find
            </button>
            <a href={valley} target="_blank" rel="noopener noreferrer">
              <Home /> Walk in
            </a>
            <button onClick={() => workshop()}>
              <Wrench /> Workshop
            </button>
          </nav>
        </div>
        <div className="bottom">
          <section className="tales" aria-label="Just now">
            {tales.map((t) => (
              <button
                key={t.key}
                onClick={() =>
                  go(t.who.length > 1 ? { group: t.who } : { mind: t.who[0] })
                }
              >
                <span className="stack">
                  {t.who.map((i) => (
                    <Portrait key={i} i={i} size={30} />
                  ))}
                </span>
                <span>
                  {t.text} <small>{when(t.minute, data.time)}</small>
                </span>
              </button>
            ))}
          </section>
          {chosen.length ? (
            <section className="gather">
              <span className="stack">
                {chosen.slice(0, 6).map((i) => (
                  <Portrait key={i} i={i} size={34} />
                ))}
              </span>
              <button
                className="go"
                disabled={chosen.length < 2}
                onClick={() => go({ group: chosen })}
              >
                {chosen.length < 2 ? "Add one more" : "See them together"}
              </button>
              <button
                className="round"
                aria-label="Clear the group"
                onClick={() => choose([])}
              >
                <X />
              </button>
            </section>
          ) : (
            <section className="lenses" aria-label="Show">
              {Object.entries(lenses).map(([k, [label, Icon]]) => {
                const n = new Set(members(k, data)).size;
                return (
                  <button
                    key={k}
                    aria-pressed={lens === k}
                    disabled={!n && lens !== k}
                    onClick={() => focus(lens === k ? "all" : k)}
                  >
                    <Icon /> <span>{label}</span>
                    {k !== "all" && <b>{n}</b>}
                  </button>
                );
              })}
            </section>
          )}
          <section className="zooms" aria-label="Zoom">
            <button onClick={() => zoom(1.5)} aria-label="Closer">
              <Plus />
            </button>
            <button onClick={() => zoom(1 / 1.5)} aria-label="Further away">
              <Minus />
            </button>
            {view && (
              <button
                onClick={() => {
                  moved.current = Date.now();
                  look(null);
                }}
                aria-label="Back to town"
                title="Back to town"
              >
                <Home />
              </button>
            )}
          </section>
        </div>
      </div>
      {finding && !deep && (
        <Finder
          {...{ data, chosen, toggle }}
          open={go}
          close={() => find(false)}
        />
      )}
      {open.mind != null && (
        <Mind
          key={open.mind}
          i={open.mind}
          {...{ data, api, open: go, record, workshop }}
          close={() => go({})}
        />
      )}
      {open.group && (
        <Circle
          key={open.group.join("-")}
          who={open.group}
          start={open.pair}
          {...{ data, api, open: go }}
          close={() => go({})}
        />
      )}
    </div>
  );
}
