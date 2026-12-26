// One resident's mind, drawn as the brain it would be if every memory, friend
// and wish were a fold in it.
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  CalendarHeart,
  Hammer,
  Lightbulb,
  MapPin,
  MessageCircle,
  ShoppingBag,
  Target,
  X,
} from "lucide-react";
import { profiles, first } from "./map.js";
import { awake } from "./rest.js";
import { faceOf } from "./mission-life.jsx";
import { Pair, Said } from "./pair.jsx";
import { useBox } from "./box.js";
import {
  folds,
  lobes,
  pack,
  placeName,
  skull,
  thoughts,
  warmth,
  when,
} from "./mind.js";

const icons = {
  talk: MessageCircle,
  bought: ShoppingBag,
  plan: CalendarHeart,
  goal: Target,
  project: Hammer,
  reflection: Lightbulb,
};

function Detail({ v, i, data, api, open }) {
  const me = profiles[i];
  if (v.lobe === "people")
    return (
      <>
        <Pair data={data} api={api} a={i} b={v.who} />
        <button className="go" onClick={() => open({ mind: v.who })}>
          Open {first(v.who)}’s mind
        </button>
      </>
    );
  const list = [...v.entries].sort((a, b) =>
    v.kind === "talk" ? a.at - b.at : b.at - a.at,
  );
  return (
    <>
      {v.kind === "goal" && (
        <p>
          The one thing {first(i)} would tell you they want from life.{" "}
          {me.story}
        </p>
      )}
      {v.kind === "project" && (
        <div className="project">
          {v.project.motivation && <q>{v.project.motivation}</q>}
          <progress
            max={v.project.target || 1}
            value={v.project.minutes || 0}
          />
          <p>
            {Math.round(v.project.minutes || 0)} of {v.project.target} minutes
            in
            {v.project.place && ", mostly at " + placeName(v.project.place)}
          </p>
        </div>
      )}
      {v.kind === "plan" && (
        <>
          <p className="date">
            {placeName(v.plan.where)}, {when(v.plan.at, data.time)}
          </p>
          <p>
            {["invited", "inviting"].includes(v.plan.status)
              ? "Asked, and waiting for an answer."
              : "They both said yes."}
          </p>
        </>
      )}
      {v.lobe === "places" && (
        <p>
          {v.count === 1
            ? "Remembers one visit"
            : "Remembers " + v.count + " visits"}
        </p>
      )}
      {v.lobe === "private" && <p>{first(i)} has not said this to anyone.</p>}
      {v.kind === "talk" && <h3>{when(v.at, data.time)}</h3>}
      {list.map((e, k) =>
        e.speaker != null ? (
          <Said key={k} i={e.speaker} text={e.text} mine={e.speaker === i} />
        ) : v.kind === "talk" ? (
          <p className="aside" key={k}>
            {e.text}
          </p>
        ) : (
          <p className="echo" key={k}>
            {v.lobe === "places" || e.text === v.label ? "" : e.text}
            {e.at != null && <small>{when(e.at, data.time)}</small>}
          </p>
        ),
      )}
      {v.who != null && v.who !== i && (
        <button
          className="go"
          onClick={() => open({ group: [i, v.who], pair: [i, v.who] })}
        >
          See {first(i)} and {first(v.who)} together
        </button>
      )}
    </>
  );
}

export function Mind({ i, data, api, open, close, record, workshop }) {
  const [mind, set] = useState(null),
    [error, say] = useState(""),
    [picked, pick] = useState(null),
    [hover, point] = useState(null),
    field = useRef(null),
    back = useRef(null),
    before = useRef({}),
    [w, h] = useBox(field),
    me = profiles[i],
    p = data.people[i],
    talk = data.dialogues.find((c) => c.pair.includes(i)),
    partner = talk?.pair.find((k) => k !== i);
  useEffect(() => back.current.focus(), []);
  useEffect(() => {
    let on = true,
      timer;
    async function load() {
      await awake();
      if (!on) return;
      try {
        const r = await api("mind", { actor: i });
        if (on) (set(r), say(""));
      } catch (e) {
        if (on) say(e.message);
      }
      if (on) timer = setTimeout(load, 5000);
    }
    load();
    return () => {
      on = false;
      clearTimeout(timer);
    };
  }, [i]);
  const small = w < 560,
    hole = small ? 46 : Math.min(80, Math.min(w, h) * 0.105),
    s = skull(w, h);
  const nodes = useMemo(() => {
    if (!mind || !w) return [];
    const list = thoughts(i, mind, data),
      // A phone keeps the loudest thoughts and drops the murmurs.
      room = small ? list.filter((v) => v.weight > 0.4) : list;
    const old = before.current,
      last = Object.fromEntries(
        Object.entries(old.at ?? {}).map(([k, v]) => [
          k,
          { x: (v.x * w) / old.w, y: (v.y * h) / old.h },
        ]),
      ),
      out = pack(room, s, hole, last, old.w === w && old.h === h);
    before.current = {
      w,
      h,
      at: Object.fromEntries(out.map((v) => [v.key, v])),
    };
    return out;
  }, [mind, w, h]);
  const under = useMemo(() => (w ? folds(nodes, s) : []), [nodes, w, h]);
  const active = nodes.find((v) => v.key === (hover ?? picked)),
    chosen = nodes.find((v) => v.key === picked),
    kin = (v) =>
      !active || v === active || (active.who != null && v.who === active.who),
    cx = s.x,
    cy = s.y;
  // Names sit just outside, where a label on a drawing would.
  const used = new Set(under.map((v) => v.lobe));
  const labels = Object.entries(lobes)
    .filter(([k]) => used.has(k) && nodes.length)
    .map(([k, l]) => {
      const [hx, hy] = l.home,
        side = Math.sign(hx),
        a = Math.atan2(hy * 1.15, hx);
      if (small)
        return {
          k,
          ...l,
          x: side ? cx + side * (cx - 10) : cx + 16,
          y: hy < 0 ? cy - s.ry - 30 : cy + s.ry + (side ? 18 : 40),
          side: -side || -1,
        };
      return {
        k,
        ...l,
        // The stem hangs just right of the middle.
        x: cx + Math.cos(a) * (s.rx + 26) - (side ? 0 : s.rx * 0.08),
        y: cy + Math.sin(a) * (s.ry + (side ? 26 : 34)),
        side,
      };
    });
  return (
    <section className="mind" role="dialog" aria-label={me.name + "’s mind"}>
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
          <h1>{me.name}</h1>
          <p>
            {me.job}, {me.age}. {p.status}.
          </p>
        </div>
      </header>
      <div className="aloud">
        {talk ? (
          <>
            <h2 className="now">Talking to {first(partner)}</h2>
            {talk.said?.slice(-5).map((s, k) => (
              <Said
                key={talk.count + "-" + k}
                i={s.speaker}
                text={s.text}
                mine={s.speaker === i}
              />
            ))}
          </>
        ) : (
          <p className="hush">
            {p.routine?.reason
              ? p.routine.reason.replace(/\.$/, "") + "."
              : "Not talking to anyone just now."}
          </p>
        )}
      </div>
      <div
        className="field"
        ref={field}
        onClick={(e) => e.target === e.currentTarget && pick(null)}
      >
        <svg width={w} height={h} aria-hidden="true">
          {["stem rim", "stem"].map((k) => (
            <path
              key={k}
              className={k}
              d={`M${cx + s.rx * 0.2} ${cy + s.ry * 0.7}q${s.rx * 0.02} ${s.ry * 0.3} ${s.rx * 0.13} ${s.ry * 0.48}`}
              strokeWidth={s.rx * 0.17 + (k === "stem" ? 0 : 8)}
            />
          ))}
          {["rim", "flesh"].map((layer) => (
            <g key={layer} className={layer}>
              {under.map((v) => (
                <circle
                  key={Math.round(v.x) + "-" + Math.round(v.y)}
                  cx={v.x}
                  cy={v.y}
                  r={v.r + (layer === "rim" ? 4 : 0)}
                  fill={lobes[v.lobe].color}
                />
              ))}
            </g>
          ))}
          <path
            className="creases"
            d={under
              .filter((v) => v.bare)
              .map((v) => {
                const a = v.r * 0.62,
                  [dx, dy] = [
                    [a, 0],
                    [a * 0.7, a * 0.7],
                    [0, a],
                    [-a * 0.7, a * 0.7],
                  ][v.turn];
                return `M${v.x - dx} ${v.y - dy}q${dx * 0.5 - dy * 0.8} ${dy * 0.5 + dx * 0.8} ${dx} ${dy}t${dx} ${dy}`;
              })
              .join("")}
          />
          {active?.who != null &&
            nodes
              .filter((v) => v !== active && v.who === active.who)
              .map((v) => (
                <path
                  key={v.key}
                  className="nerve"
                  d={`M${active.x} ${active.y}Q${(active.x + v.x) / 2 + (cy - active.y) * 0.18} ${(active.y + v.y) / 2 + (active.x - cx) * 0.18} ${v.x} ${v.y}`}
                />
              ))}
        </svg>
        {nodes.map((v) => {
          const Icon =
              icons[v.kind] ?? (v.lobe === "private" ? Lightbulb : BookOpen),
            font = Math.max(11, Math.min(17, v.r * 0.27)),
            words = v.r > 29 && !(v.kind === "met" && v.who != null);
          return (
            <button
              key={v.key}
              className={"thought " + v.lobe}
              data-dim={!kin(v) || undefined}
              data-on={v.key === picked || undefined}
              data-live={
                (talk && v.lobe === "people" && v.who === partner) || undefined
              }
              style={{
                width: v.r * 2,
                height: v.r * 2,
                transform: `translate(${v.x - v.r}px, ${v.y - v.r}px)`,
                fontSize: font,
                "--lobe": lobes[v.lobe].color,
                "--warm": v.lobe === "people" ? warmth(v.link) : undefined,
              }}
              title={v.label}
              aria-label={lobes[v.lobe].name + ": " + v.label}
              onPointerEnter={(e) => e.pointerType === "mouse" && point(v.key)}
              onPointerLeave={() => point(null)}
              onClick={() => pick(v.key === picked ? null : v.key)}
            >
              {v.face != null ? (
                <img src={faceOf(v.face)} alt="" />
              ) : words ? (
                <span
                  style={{
                    WebkitLineClamp: Math.floor((v.r * 1.4) / font / 1.18),
                  }}
                >
                  {v.label}
                </span>
              ) : v.who != null && v.r > 11 ? (
                <img src={faceOf(v.who)} alt="" />
              ) : v.lobe === "places" ? (
                <MapPin />
              ) : (
                <Icon />
              )}
              {v.lobe === "people" && v.r > 26 && <b>{v.label}</b>}
            </button>
          );
        })}
        {labels.map((l) => (
          <h2
            key={l.k}
            style={{
              left: l.x,
              top: l.y,
              translate: (l.side - 1) * 50 + "% -50%",
            }}
          >
            {l.name}
          </h2>
        ))}
        <img
          className="self"
          src={faceOf(i)}
          alt=""
          style={{
            width: hole * 2,
            height: hole * 2,
            left: cx - hole,
            top: cy - hole,
          }}
        />
        {!mind && (
          <p className="wait" role="status">
            {error || "Reading " + first(i) + "’s mind…"}
          </p>
        )}
      </div>
      {chosen ? (
        <aside className="detail" key={chosen.key}>
          <header style={{ background: lobes[chosen.lobe].color }}>
            {chosen.who != null && (
              <img src={faceOf(chosen.who)} width="52" height="52" alt="" />
            )}
            <h2>
              {chosen.lobe === "people"
                ? profiles[chosen.who].name
                : chosen.label}
            </h2>
            <button
              className="round"
              onClick={() => pick(null)}
              aria-label="Close"
            >
              <X />
            </button>
          </header>
          <div>
            <Detail v={chosen} {...{ i, data, api, open }} />
          </div>
        </aside>
      ) : (
        <footer>
          <button onClick={() => record(i)}>Whole life record</button>
          <button onClick={() => workshop("Agent control", i)}>
            Prompts and context
          </button>
        </footer>
      )}
    </section>
  );
}
