import {
  scope,
  valley,
  sessionExpired,
  signalActivity,
  endValley,
} from "./session.js";
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { profiles, spots, first, money } from "./map.js";
import { portraitOf } from "./residents.js";
import { Operations } from "./operations.jsx";
import { Observation } from "./observation.jsx";
import { providers, routeFor, pilot, tasks, routeKey } from "./pilot.js";
import { Network, Today, Head, faceOf } from "./mission-life.jsx";
import { awake, onRest } from "./rest.js";
import { AgentControl } from "./agent-control.jsx";
import { Conversations, Credentials, OwnerLogin } from "./mission-talk.jsx";
import "@fontsource-variable/overpass";
import "./mission.css";

const pad = (n, w = 2) => String(n).padStart(w, "0"),
  day = (t) => pad(Math.floor(t / 1440) + 1, 3),
  time = (t) => pad(Math.floor(t / 60) % 24) + ":" + pad(Math.floor(t) % 60),
  name = (i) => profiles[i].name,
  place = (k) => spots[k]?.[2] ?? "In transit";
const format = (e) =>
  e.kind === "visitor"
    ? "Visitor · " + e.question + " / Reply · " + e.text
    : (e.speaker !== undefined ? first(e.speaker) + " · " : "") + e.text;
async function api(action, data = {}) {
  const r = await fetch(scope + "/control", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...data }),
    signal: AbortSignal.timeout(
      ["reset", "probe"].includes(action) ? 30000 : 6000,
    ),
  });
  if (r.headers.get("x-valley-asleep")) location.reload();
  const value = await r.json();
  if (scope && r.status === 410) sessionExpired();
  if (r.status === 401) window.dispatchEvent(new Event("locked"));
  if (!r.ok) throw Error(value.error || "Control unavailable");
  return value;
}
function Calendar({ data, pick }) {
  const [filter, set] = useState("All");
  const plans = [...data.plans, ...(data.community?.trips ?? [])].sort(
    (a, b) =>
      a.ended == null
        ? b.ended == null
          ? a.at - b.at
          : -1
        : b.ended == null
          ? 1
          : b.ended - a.ended,
  );
  const match = (p, k) =>
    k === "All" ||
    (k === "Open"
      ? p.ended == null
      : k === "Met"
        ? p.metAt != null || p.status === "met"
        : k === "Disrupted"
          ? ["partial", "interrupted", "cancelled"].includes(p.status)
          : p.status === "missed");
  const stamp = (t) => "D" + day(t) + " / " + time(t);
  return (
    <section className="bookings">
      <nav aria-label="Calendar filter">
        {["All", "Open", "Met", "Missed", "Disrupted"].map((k) => (
          <button key={k} onClick={() => set(k)} aria-pressed={k === filter}>
            {k} <b>{plans.filter((p) => match(p, k)).length}</b>
          </button>
        ))}
      </nav>
      <p>
        Recent commitments · Met counts verified arrivals together, even when a
        walk ends early.
      </p>
      {!plans.some((p) => match(p, filter)) && <p>No matching plans yet.</p>}
      {plans
        .filter((p) => match(p, filter))
        .map((p) => (
          <details key={p.id}>
            <summary>
              <span>
                <small>
                  #{pad(p.id, 3)} · {stamp(p.at)} · {place(p.where)}
                </small>
                <strong>
                  {(p.members ?? p.pair).map(name).join(" + ")}
                  {p.visitor != null ? " + visitor" : ""}
                </strong>
              </span>
              <span className="heads">
                {p.pair.map((k) => (
                  <Head key={k} i={k} size={36} />
                ))}
              </span>
              <b data-state={p.status}>{p.status}</b>
            </summary>
            <div className="logbook">
              <p>
                <strong>
                  {p.route
                    ? p.route.map(place).join(" → ")
                    : p.finish
                      ? place(p.where) + " → " + place(p.finish)
                      : p.activity === "meet"
                        ? "Meeting"
                        : "Shared walk"}
                </strong>
                {p.until != null &&
                  " · " +
                    (p.route ? "home by " : "until ") +
                    time(p.until)}{" "}
                · Revision {p.revision ?? 1}
              </p>
              {p.metAt != null && (
                <p className="arrival">Together at {time(p.metAt)}</p>
              )}
              {p.reason && <p>{p.reason}</p>}
              {p.revisions?.map((x) => (
                <p key={x.revision}>
                  R{x.revision} · {place(x.where)} · {stamp(x.at)} · revised{" "}
                  {stamp(x.changed)}
                </p>
              ))}
              {p.pair.map((i) => {
                const r = p.progress?.[i],
                  left = p.departed?.[i];
                return (
                  <div className="journey" key={i}>
                    <button onClick={() => pick(i, true)}>{name(i)} ›</button>
                    {p.answers && (
                      <small>
                        {p.optional.includes(i) ? "Optional" : "Required"} ·{" "}
                        {p.answers[i] ?? "pending"}
                      </small>
                    )}
                    <span>
                      {left == null
                        ? ""
                        : r?.arrived === left
                          ? "Already there"
                          : "Set out " + time(left)}
                      {r?.redirect &&
                        " · Changed course from " + place(r.redirect)}
                    </span>
                    <span>
                      {r?.arrived != null
                        ? "Arrived " + time(r.arrived)
                        : r?.eta != null
                          ? "Initial ETA " + time(r.eta)
                          : ""}
                      {r?.waited > 0 && " · Waited " + r.waited + " min"}
                    </span>
                    <span>
                      {r?.outcome ??
                        r?.delay ??
                        (p.ended == null
                          ? data.people[i].status
                          : "No arrival record")}
                    </span>
                  </div>
                );
              })}
              {p.history?.map((e, k) => (
                <p key={k}>
                  <small>
                    {stamp(e.minute)} · R{e.revision}
                  </small>{" "}
                  {e.by != null && name(e.by) + " · "}
                  {e.text}
                </p>
              ))}
            </div>
          </details>
        ))}
    </section>
  );
}
function SocietyLog({ community: c, pick }) {
  if (!c) return null;
  return (
    <section className="society-log">
      <h2>Community</h2>
      <details>
        <summary>Letters, messages and notices · {c.messages.length}</summary>
        {c.messages.map((x) => (
          <p key={x.id}>
            <b>
              #{x.id} · {x.medium} · {name(x.author)}
            </b>{" "}
            {x.to != null ? "→ " + name(x.to) : " · square"}{" "}
            {x.via != null && " via " + name(x.via)} ·{" "}
            {x.status ??
              (x.delivered != null
                ? "posted"
                : x.carrier != null
                  ? "in transit"
                  : "awaiting courier")}
            <br />
            {x.correction != null && "Correction to #" + x.correction + " · "}
            {x.text}
            {x.retelling && (
              <>
                <br />
                Passed on as “{x.retelling}”
              </>
            )}
            <br />
            Read by {Object.keys(x.read).map(name).join(", ") || "nobody yet"}
          </p>
        ))}
      </details>
      <details>
        <summary>Hand-offs · {c.favors.length}</summary>
        {c.favors.map((f) => (
          <p key={f.id}>
            {name(f.from)} → {name(f.to)} · {f.item} · {f.status}
          </p>
        ))}
      </details>
      <details>
        <summary>
          Returning ferry parties · {Object.keys(c.visits).length}
        </summary>
        {Object.entries(c.visits).map(([id, v]) => (
          <p key={id}>
            Party {Number(id) + 1} · {v.visits} visits · {v.history.length}{" "}
            recent recommendations{" "}
            {v.choice &&
              " · chose " +
                place(v.choice.place) +
                " from visit " +
                v.choice.fromVisit}
          </p>
        ))}
      </details>
    </section>
  );
}
function Bond({ data, i, k }) {
  const a = data.people[i],
    b = data.people[k],
    forward = a.bonds?.[k]?.friend,
    back = b.bonds?.[i]?.friend;
  const label =
    forward && back
      ? "Mutual friends"
      : forward
        ? name(i) + " considers " + name(k) + " a friend"
        : back
          ? name(k) + " considers " + name(i) + " a friend"
          : null;
  const score = (n) => (n > 0 ? "+" + n : String(n ?? 0));
  return (
    <p>
      {label && (
        <>
          <strong>{label}</strong>
          <br />
        </>
      )}
      Affinity {score(a.links[k])} · reciprocal {score(b.links[i])}
    </p>
  );
}
const Face = ({ i }) => (
  <div className="face">
    <img
      src={faceOf(i)}
      width="320"
      height="320"
      alt={"Portrait of " + name(i)}
    />
  </div>
);
function Roster({ i, data, pick }) {
  const [query, search] = useState("");
  // On a phone the index is a strip. Keep the chosen face in it.
  const strip = useRef(null);
  useEffect(() => {
    const el = strip.current?.querySelector(".chosen");
    if (el && strip.current.scrollWidth > strip.current.clientWidth + 9)
      strip.current.scrollLeft = el.offsetLeft - innerWidth / 2 + 34;
  }, [i]);
  const list = profiles
    .map((p, k) => k)
    .filter((k) =>
      [name(k), profiles[k].job, place(profiles[k].home), pad(k + 1)]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    );
  return (
    <aside className="roster">
      <div className="line">
        <h2>Resident index</h2>
        <small>{list.length} / 50</small>
      </div>
      <input
        type="search"
        aria-label="Find resident"
        placeholder="/   Name, occupation, house"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      <div className="names" ref={strip}>
        {list.map((k) => (
          <button
            key={k}
            className={k === i ? "chosen" : ""}
            onClick={() => pick(k)}
          >
            <Head i={k} size={24} />
            {name(k)}
            {data.ids.includes(k) && <b>•</b>}
          </button>
        ))}
      </div>
      {!list.length && <p>No matches</p>}
      <small className="count">● {data.ids.length} active agents</small>
    </aside>
  );
}
const project = ([x, z]) => [
  Math.max(18, Math.min(870, 442 + 3.16 * x)),
  Math.max(22, Math.min(658, 456 + 3.16 * z)),
];
function Atlas({ i, data, pick }) {
  const [zoom, set] = useState(1);
  const [x, y] = project(data.people[i].pos);
  const w = 889 / zoom,
    h = 682 / zoom;
  const view = [
    Math.min(889 - w, Math.max(0, x - w / 2)),
    Math.min(682 - h, Math.max(0, y - h / 2)),
    w,
    h,
  ];
  const stack = {};
  const points = data.people.map(({ pos, place }, k) => {
    const [x, y] = project(pos),
      n = place ? (stack[place] = (stack[place] ?? -1) + 1) : 0;
    return {
      x: x + Math.cos(n * 2.4) * Math.sqrt(n) * 19,
      y: y + Math.sin(n * 2.4) * Math.sqrt(n) * 19,
      k,
    };
  });
  const selected = points[i],
    target = spots[data.people[i].target];
  const [tx, ty] = target ? project(target) : [0, 0];
  return (
    <section className="atlas">
      <svg viewBox={view.join(" ")} aria-label="Live valley locations">
        <image href="/atlas.svg" width="889" height="682" />
        {target && (
          <path
            d={"M" + selected.x + " " + selected.y + "L" + tx + " " + ty}
            stroke="#c43432"
            strokeDasharray="6 6"
            strokeWidth="2"
          />
        )}
        {points
          .sort(
            (a, b) =>
              Number(a.k === i) - Number(b.k === i) ||
              Number(pilot.includes(a.k)) - Number(pilot.includes(b.k)),
          )
          .map(({ k, x, y }) => {
            const active = k === i,
              label = active,
              big = active ? 24 : 13;
            const dx = x > 680 || k === 16 ? -62 : 56,
              dy = k === 32 || k === 17 ? 42 : -39;
            return (
              <g
                key={k}
                transform={"translate(" + x + " " + y + ")"}
                onClick={() => pick(k)}
                className={active ? "focus" : "pin"}
              >
                <title>{name(k) + " · " + data.people[k].status}</title>
                {active && (
                  <>
                    <circle r="36" fill="none" stroke="#c22f30" />
                    <path
                      d="M-30 -20v-10h10M20 -30h10v10M30 20v10h-10M-20 30h-10v-10"
                      stroke="#c22f30"
                      strokeWidth="2"
                      fill="none"
                    />
                  </>
                )}
                {label && (
                  <g>
                    <path
                      d={"M0 0L" + dx + " " + dy}
                      stroke={active ? "#c22f30" : "#142630"}
                      strokeWidth="1.8"
                    />
                    <g transform={"translate(" + dx + " " + dy + ")"}>
                      <rect
                        x={dx < 0 ? -95 : 0}
                        y="-13"
                        width="95"
                        height="26"
                      />
                      <text
                        fill="white"
                        textAnchor="middle"
                        x={dx < 0 ? -47 : 47}
                        y="4"
                      >
                        {pad(k + 1)} {first(k).toUpperCase()}
                      </text>
                    </g>
                  </g>
                )}
                <circle r={big + 2} stroke="white" strokeWidth="2" />
                <image
                  href={faceOf(k)}
                  x={-big}
                  y={-big}
                  width={big * 2}
                  height={big * 2}
                />
              </g>
            );
          })}
        {(data.guests ?? [])
          .filter((g) => g.inside)
          .map((g) => {
            const [x, y] = project(g.pos);
            return (
              <g key={"g" + g.id} transform={"translate(" + x + " " + y + ")"}>
                <title>{g.name + " · visitor"}</title>
                <clipPath id={"v" + g.id}>
                  <circle r="14" />
                </clipPath>
                <image
                  href={portraitOf(g.look)}
                  x="-14"
                  y="-14"
                  width="28"
                  height="28"
                  clipPath={"url(#v" + g.id + ")"}
                />
                <circle r="14" fill="none" stroke="#ffc917" strokeWidth="3" />
                <text y="30" textAnchor="middle" fontWeight="700">
                  {g.name}
                </text>
              </g>
            );
          })}
      </svg>
      <div className="maptitle">
        <small>A / 04 &nbsp; NORTH VALLEY</small>
        <h2>Heron Basin</h2>
      </div>
      <div className="zoom">
        <button
          aria-label="Zoom out"
          onClick={() => set(Math.max(1, zoom - 1))}
        >
          −
        </button>
        {zoom}×
        <button aria-label="Zoom in" onClick={() => set(Math.min(4, zoom + 1))}>
          +
        </button>
      </div>
    </section>
  );
}
function Feed({ data, pick }) {
  const visible = data.feed.filter(
    (e, k, a) =>
      !e.detail.plan ||
      !a
        .slice(0, k)
        .some(
          (v) =>
            v.minute === e.minute &&
            v.detail.plan === e.detail.plan &&
            v.detail.text === e.detail.text,
        ),
  );
  return (
    <section className="feed">
      <small>Event log / latest</small>
      {visible.slice(0, 15).map(({ actor, minute, detail }, index) => (
        <button key={index} onClick={() => pick(actor)}>
          <time>{time(minute)}</time>
          <Head i={detail.speaker ?? actor} size={24} />
          <small>{detail.kind}</small>
          <span>
            {first(detail.speaker ?? actor)} · {detail.text}
          </span>
          ›
        </button>
      ))}
    </section>
  );
}
function Identity({ i, data, pick, open }) {
  const person = profiles[i],
    p = data.people[i],
    plan = data.plans.find((v) => v.pair.includes(i) && !v.ended),
    route = routeFor(data.settings, i);
  return (
    <aside className="identity">
      <small>Focus / R-{pad(i + 1, 3)}</small>
      <div className="profile">
        <Face i={i} />
        <div>
          <h1>{name(i)}</h1>
          {person.job}
          <p>
            {person.age} yr / {place(person.home)}
          </p>
        </div>
      </div>
      <section>
        <small>Last observation</small>
        <h2>{place(p.place)}</h2>
        {p.status}
      </section>
      <section>
        <small>Current goal</small>
        <h3>{person.goal}</h3>
        {p.routine && (
          <p>
            Daily priorities · {p.routine.reason}
            {p.routine.place ? " · " + place(p.routine.place) : ""}
          </p>
        )}
      </section>
      {open ? (
        <>
          <section>
            <small>Personality / {person.mood}</small>
            <p>{person.voice}</p>
            {person.story}
          </section>
          <section>
            <small>Wallet</small>
            <h2>{money(p.wallet)}</h2>
          </section>
        </>
      ) : (
        <>
          <section>
            <small>
              {plan ? "Plan / " + pad(plan.id, 3) : "Relationships"}
            </small>
            {plan ? (
              <>
                <h2>{place(plan.where)}</h2>
                <p>
                  {plan.activity === "meet" ? "Meet" : "Walk"} · {time(plan.at)}{" "}
                  · {plan.status}
                </p>
                {plan.pair.map((k) => (
                  <button key={k} onClick={() => pick(k)}>
                    <Head i={k} size={30} /> {name(k)} ↗
                  </button>
                ))}
              </>
            ) : (
              <>
                {[
                  ...new Set([
                    ...person.ties.map((t) => t.i),
                    ...person.family,
                    ...Object.keys(p.links).map(Number),
                  ]),
                ]
                  .slice(0, 3)
                  .map((k) => (
                    <button key={k} onClick={() => pick(k)}>
                      <Head i={k} size={30} /> {name(k)} ↗
                    </button>
                  ))}
                {!person.ties.length &&
                  !person.family.length &&
                  !Object.keys(p.links).length && <p>No links recorded yet.</p>}
              </>
            )}
          </section>
          <section>
            <small>
              Model /{" "}
              {data.settings[i]
                ? "Personal"
                : pilot.includes(i) && data.settings.pilot
                  ? "First five"
                  : "Town"}
            </small>
            <h3>
              {providers[route.provider]} {route.model}
            </h3>
          </section>
          <button className="primary" onClick={() => pick(i, true)}>
            Open life record &nbsp; ›
          </button>
        </>
      )}
    </aside>
  );
}
function Routing({ data, i }) {
  const [rows, set] = useState([]);
  useEffect(() => {
    let alive = true;
    api("routing", { actor: i })
      .then((r) => alive && set(r.tasks))
      .catch(() => alive && set([]));
    return () => {
      alive = false;
    };
  }, [i, data.version, data.money.blocked, JSON.stringify(data.credentials)]);
  return (
    <details className="routes">
      <summary>Effective routes · {name(i)}</summary>
      {rows.map(({ task, route, source, status, backup, last }) => (
        <p key={task}>
          <b>
            {tasks[task]} · {source}
          </b>
          <br />
          {providers[route.provider]} {route.model} · {status}
          {backup && (
            <>
              <br />
              Backup · {providers[route.backup.provider]} {route.backup.model} ·{" "}
              {backup}
            </>
          )}
          <br />
          {last
            ? "Last success · " +
              last.model +
              " · " +
              new Date(last.started).toLocaleString()
            : "No successful call recorded for this task"}
        </p>
      ))}
      <p>
        Negotiation happens in conversation. Reflection and movement use local
        rules.
      </p>
    </details>
  );
}
function Policy({ data, i, update, initial = i }) {
  const [scope, setScope] = useState(initial),
    [task, setTask] = useState(""),
    current = data.settings[routeKey(scope, task)] ?? {
      provider: scope === "town" ? "local" : "inherit",
      model: "",
    };
  const [provider, set] = useState(current.provider),
    [model, type] = useState(current.model),
    [msg, say] = useState("");
  const [backup, setBackup] = useState(current.backup ?? null);
  const [version, rev] = useState(data.version);
  const [prices, rate] = useState(current.prices?.map(String));
  const remote = !["local", "inherit"].includes(provider);
  function change(target, next = task) {
    setScope(target);
    setTask(next);
    const chosen = data.settings[routeKey(target, next)];
    set(chosen?.provider ?? (target === "town" && !next ? "local" : "inherit"));
    type(chosen?.model ?? "");
    rate(chosen?.prices?.map(String));
    setBackup(chosen?.backup ?? null);
    say("");
  }
  async function save(e) {
    e.preventDefault();
    say("Saving…");
    try {
      const r = await api("configure", {
        actor: scope,
        task,
        backup:
          remote && backup
            ? { ...backup, prices: backup.prices?.map(Number) }
            : undefined,
        version,
        provider,
        model: model.trim(),
        prices: remote && prices ? prices.map(Number) : undefined,
      });
      update(r);
      rev(r.version);
      say("Saved · revision " + r.version);
    } catch (error) {
      say(error.message);
    }
  }
  return (
    <form onSubmit={save}>
      <small>Configure / revision {version}</small>
      <label>
        Applies to
        <select
          value={scope}
          onChange={(e) =>
            change(
              ["town", "pilot"].includes(e.target.value) ? e.target.value : i,
            )
          }
        >
          <option value={i}>{name(i)} only</option>
          <option value="pilot">First five residents</option>
          <option value="town">Town default</option>
        </select>
      </label>
      <label>
        Task
        <select value={task} onChange={(e) => change(scope, e.target.value)}>
          <option value="">All tasks</option>
          {Object.entries(tasks).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <label>
        Provider
        <select
          value={provider}
          onChange={(e) => {
            set(e.target.value);
            rate(undefined);
            type(
              {
                openai: data.suggestedModel,
                anthropic: "claude-haiku-4-5-20251001",
                gemini: "gemini-3.1-flash-lite",
              }[e.target.value] ?? "",
            );
            say("");
          }}
        >
          {(scope !== "town" || task) && (
            <option value="inherit">Inherit default</option>
          )}
          {Object.entries(providers)
            .filter(([k]) => !data.guestWorld || k !== "ollama")
            .map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
        </select>
      </label>
      {remote && (
        <label>
          Model ID
          <input
            required
            maxLength="100"
            value={model}
            autoComplete="off"
            onChange={(e) => {
              type(e.target.value);
              rate(undefined);
            }}
          />
        </label>
      )}
      <p>
        {remote && (
          <button
            type="button"
            className="row"
            onClick={() => rate(prices ? undefined : ["", "", "", ""])}
          >
            {prices ? "Remove custom pricing" : "Set custom pricing"}
          </button>
        )}
        {remote && prices && (
          <span className="rates">
            USD per million tokens{" "}
            {["Input", "Cached", "Cache write", "Output"].map((label, k) => (
              <label key={label}>
                {label}
                <input
                  type="number"
                  min="0"
                  max="10000"
                  step="any"
                  required
                  value={prices[k]}
                  onChange={(e) =>
                    rate(prices.map((v, i) => (i === k ? e.target.value : v)))
                  }
                />
              </label>
            ))}
          </span>
        )}
        {remote && (
          <>
            <label>
              On provider outage
              <select
                value={backup?.provider ?? ""}
                onChange={(e) => {
                  const provider = e.target.value;
                  setBackup(
                    provider
                      ? {
                          provider,
                          model:
                            {
                              openai: data.suggestedModel,
                              anthropic: "claude-haiku-4-5-20251001",
                              gemini: "gemini-3.1-flash-lite",
                            }[provider] ?? "",
                        }
                      : null,
                  );
                }}
              >
                <option value="">Use local fallback</option>
                {Object.entries(providers)
                  .filter(
                    ([p]) =>
                      p !== "local" && (!data.guestWorld || p !== "ollama"),
                  )
                  .map(([p, v]) => (
                    <option key={p} value={p}>
                      Retry once via {v}
                    </option>
                  ))}
              </select>
            </label>
            {backup && (
              <>
                <label>
                  Backup model ID
                  <input
                    value={backup.model}
                    maxLength={100}
                    required
                    onChange={(e) =>
                      setBackup({
                        ...backup,
                        model: e.target.value,
                        prices: undefined,
                      })
                    }
                  />
                </label>
                <button
                  type="button"
                  className="row"
                  onClick={() =>
                    setBackup({
                      ...backup,
                      prices: backup.prices ? undefined : ["", "", "", ""],
                    })
                  }
                >
                  {backup.prices ? "Remove" : "Set"} backup rates
                </button>
                {backup.prices && (
                  <span className="rates">
                    USD per million tokens{" "}
                    {["Input", "Cached", "Cache write", "Output"].map(
                      (v, i) => (
                        <label key={v}>
                          {v}
                          <input
                            required
                            type="number"
                            step="any"
                            min="0"
                            max="10000"
                            value={backup.prices[i]}
                            onChange={(e) =>
                              setBackup({
                                ...backup,
                                prices: backup.prices.map((x, k) =>
                                  i === k ? e.target.value : x,
                                ),
                              })
                            }
                          />
                        </label>
                      ),
                    )}
                  </span>
                )}
                The backup receives the same request on a missing key, timeout,
                network error, rate limit or server failure. Both calls count
                against the cap.{" "}
              </>
            )}
          </>
        )}
        {scope === "pilot"
          ? "Kenji, Kofi, Petra, Mei and Mateo. Personal overrides stay in effect."
          : scope === "town"
            ? "Personal overrides stay in effect."
            : "Applies on the next eligible turn."}{" "}
        {data.limit
          ? "$" +
            data.money.budget +
            " across town per UTC day. Set rates for unpriced models."
          : "External calls disabled on server."}
      </p>
      <p>
        {scope === "town" ? "Town" : scope === "pilot" ? "Pilot" : name(i)} ·{" "}
        {tasks[task] ?? "All tasks"} · {providers[provider] ?? "Inherit"}{" "}
        {remote && model}{" "}
        {remote &&
          backup &&
          " → " + providers[backup.provider] + " " + backup.model}
      </p>
      <button className="primary">
        Save{" "}
        {scope === "pilot"
          ? "pilot route"
          : scope === "town"
            ? "town default"
            : "personal route"}{" "}
        ›
      </button>
      <p role="status">{msg}</p>
    </form>
  );
}
function Record({ data, i, pick, update, show }) {
  const [tab, set] = useState("Timeline"),
    [events, store] = useState([]),
    [inspect, select] = useState(null),
    [more, older] = useState(true),
    [err, error] = useState("");
  const p = data.people[i],
    person = profiles[i];
  useEffect(() => {
    let alive = true,
      timer;
    async function load() {
      await awake();
      if (!alive) return;
      try {
        const r = await api("history", { actor: i });
        if (!alive) return;
        store((previous) => [
          ...r.events,
          ...previous.filter(
            (e) => Number(e.cursor) < Number(r.events.at(-1)?.cursor ?? 0),
          ),
        ]);
        if (r.events.length < 50) older(false);
        error("");
      } catch (e) {
        error(e.message);
      }
      if (alive) timer = setTimeout(load, 5000);
    }
    load();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [i]);
  async function next() {
    try {
      const r = await api("history", {
        actor: i,
        before: events.at(-1)?.cursor,
      });
      store((old) => [...old, ...r.events]);
      older(r.events.length === 50);
    } catch (e) {
      error(e.message);
    }
  }
  const items =
    tab === "Memory"
      ? p.memory.map((d) => ({ minute: d.minute, detail: d }))
      : events.filter(
          (e) =>
            tab === "Timeline" ||
            e.detail.kind === tab.toLowerCase() ||
            (tab === "Message" && e.detail.kind === "visitor"),
        );
  const selected = inspect ?? items[0];
  return (
    <main className="record">
      <Identity i={i} data={data} pick={pick} open />
      <article>
        <div className="line">
          <h1>Life record</h1>
          <small>
            Day {day(data.time)} / R-{pad(i + 1, 3)}
          </small>
        </div>
        <nav>
          {["Timeline", "Memory", "People", "Message", "Decision"].map((k) => (
            <button
              className={tab === k ? "on" : ""}
              key={k}
              onClick={() => {
                set(k);
                select(null);
              }}
            >
              {k}
            </button>
          ))}
        </nav>
        {tab === "People" ? (
          <>
            {[
              ...new Set([
                ...person.family,
                ...person.ties.map((t) => t.i),
                ...Object.keys(p.links).map(Number),
                ...data.people.flatMap((v, j) =>
                  v.bonds?.[i]?.friend ? [j] : [],
                ),
              ]),
            ].map((k) => (
              <button
                className="row person"
                key={k}
                onClick={() => pick(k, true)}
              >
                <Head i={k} size={52} />
                <span>
                  <strong>{name(k)}</strong> ·{" "}
                  {person.family.includes(k)
                    ? "Household"
                    : (person.ties.find((t) => t.i === k)?.note ?? "Neighbor")}
                  {p.bonds?.[k]?.impression && (
                    <em>Privately: “{p.bonds[k].impression}”</em>
                  )}
                  <Bond data={data} i={i} k={k} />
                </span>
              </button>
            ))}
          </>
        ) : (
          <>
            <div className="bars">
              {Array.from({ length: 72 }, (_, k) => (
                <i
                  key={k}
                  style={{
                    height:
                      3 +
                      Math.min(
                        40,
                        events.filter(
                          (e) => Math.floor((e.minute % 1440) / 20) === k,
                        ).length * 8,
                      ) +
                      "px",
                  }}
                />
              ))}
            </div>
            <small>
              {tab === "Memory"
                ? "Working memory"
                : "Loaded history / newest first"}
            </small>
            {err && <p>{err}</p>}
            {items.map((item, k) => (
              <button
                className={"event " + (selected === item ? "active" : "")}
                key={item.cursor ?? k}
                onClick={() => select(item)}
              >
                <time>
                  D{day(item.minute)}
                  <br />
                  {time(item.minute)}
                </time>
                <strong>{format(item.detail)}</strong>
                <small>{item.detail.kind}</small>
              </button>
            ))}
            {!items.length && <p>No entries here yet.</p>}
            {tab !== "Memory" && more && events.length > 0 && (
              <button className="row" onClick={next}>
                Load earlier events ↓
              </button>
            )}
          </>
        )}
      </article>
      <aside className="inspector">
        <section>
          <small>Inspect / {selected?.detail.kind ?? "record"}</small>
          <h2>{selected ? time(selected.minute) : name(i)}</h2>
          {selected && (
            <>
              <p>{format(selected.detail)}</p>
              {!!selected.detail.alternatives?.length && (
                <p>
                  Other options · {selected.detail.alternatives.join(" / ")}
                </p>
              )}
              {selected.detail.other !== undefined && (
                <button
                  className="row"
                  onClick={() => pick(selected.detail.other, true)}
                >
                  Open {name(selected.detail.other)} ↗
                </button>
              )}
              {selected.detail.plan && (
                <p>Plan {pad(selected.detail.plan, 3)}</p>
              )}
              {selected.detail.via && (
                <small>
                  {providers[selected.detail.via]} ·{" "}
                  {selected.detail.reason || selected.detail.model}
                </small>
              )}
            </>
          )}
        </section>
        <button className="primary" onClick={() => show("Agent control")}>
          Edit prompts and context ›
        </button>
        <Routing data={data} i={i} />
        <Policy key={i} i={i} data={data} update={update} />
      </aside>
    </main>
  );
}
function screenFromHash() {
  if (location.hash === "#plans") return "Plans";
  if (location.hash === "#observe") return "Observe";
  return location.hash === "#agents"
    ? "Agent control"
    : location.hash === "#conversations"
      ? "Conversations"
      : location.hash === "#system"
        ? "System"
        : location.hash === "#network"
          ? "Network"
          : location.hash === "#today"
            ? "Today"
            : "Valley";
}
function App() {
  const [data, save] = useState(),
    [i, focus] = useState(() => {
      const id = new URLSearchParams(location.search).get("resident");
      return id !== null && /^[0-9]+$/.test(id) && profiles[Number(id)]
        ? Number(id)
        : 28;
    }),
    [screen, setScreen] = useState(screenFromHash),
    [locked, lock] = useState(false),
    [error, notice] = useState(""),
    [asleep, rest] = useState(false);
  onRest(rest);
  const editing = useRef(false);
  const canLeave = () =>
    !editing.current || window.confirm("Discard unsaved prompt changes?");
  function show(next) {
    if (canLeave()) setScreen(next);
  }
  useEffect(() => {
    if (locked) return;
    const denied = () => {
      save(null);
      lock(true);
    };
    window.addEventListener("locked", denied);
    const pulse = signalActivity(() => api("activity"));
    const signals = ["pointermove", "pointerdown", "keydown", "wheel"];
    for (const k of signals)
      window.addEventListener(k, pulse, { passive: true });
    let generation;
    let timer,
      alive = true;
    async function refresh() {
      await awake();
      if (!alive) return;
      try {
        const v = await api("overview");
        if (generation && generation !== v.generation) {
          window.location.reload();
          return;
        }
        generation = v.generation;
        if (alive) {
          save(v);
          notice("");
        }
      } catch (e) {
        notice(e.message);
      }
      if (alive) timer = setTimeout(refresh, 1500);
    }
    refresh();
    function key(e) {
      if (
        e.target.matches("input,select,textarea") ||
        document.querySelector("dialog[open]")
      )
        return;
      if (e.key === "Escape") show("Valley");
      if (e.key === "/") {
        e.preventDefault();
        document.querySelector(".roster input")?.focus();
      }
    }
    function navigate(event) {
      if (canLeave()) setScreen(screenFromHash());
      else window.history.replaceState(null, "", event.oldURL);
    }
    window.addEventListener("hashchange", navigate);
    window.addEventListener("keydown", key);
    return () => {
      alive = false;
      clearTimeout(timer);
      window.removeEventListener("hashchange", navigate);
      window.removeEventListener("keydown", key);
      window.removeEventListener("locked", denied);
      for (const k of signals) window.removeEventListener(k, pulse);
    };
  }, [locked]);
  if (locked) return <OwnerLogin api={api} unlock={() => lock(false)} />;
  if (!data) return <h2>{error || "Connecting to Agentara…"}</h2>;
  const pick = (id, record = false) => {
    if (!canLeave()) return;
    focus(id);
    setScreen(record ? "Residents" : "Valley");
  };
  const update = (r) => save((d) => ({ ...d, ...r }));
  async function setSpeed(speed) {
    try {
      await api("speed", { speed });
      update({ speed, idle: false });
    } catch {
      notice("Clock unavailable");
    }
  }
  return (
    <>
      <header>
        <button className="brand" onClick={() => show("Valley")}>
          <b>▽</b> Agentara
        </button>
        <small>{scope ? "Guest valley" : "Mission Control"}</small>
        <nav aria-label="Mission Control">
          {[
            "Valley",
            "Today",
            "Residents",
            "Agent control",
            "Conversations",
            "Observe",
            "Network",
            "Plans",
            "System",
          ].map((k) => (
            <button
              key={k}
              aria-current={screen === k ? "page" : undefined}
              className={screen === k ? "on" : ""}
              onClick={() => show(k)}
            >
              {k}
            </button>
          ))}
        </nav>
        <small>
          {asleep
            ? "Resting"
            : error
              ? "Offline"
              : data.speed
                ? "● Live " + data.speed + "×"
                : "Paused"}{" "}
          &nbsp; D{day(data.time)}
        </small>
        <time>{time(data.time)}</time>
      </header>
      <div className="bar">
        <small role="status">
          {error ||
            (asleep
              ? "Sync paused. Move to refresh."
              : data.idle
                ? "Paused after 10 minutes of inactivity"
                : data.guests?.length
                  ? data.guests.length +
                    (data.guests.length === 1 ? " visitor" : " visitors") +
                    " in the valley: " +
                    data.guests.map((g) => g.name).join(", ")
                  : "No visitors in the valley right now")}
        </small>
        <button
          className="clock-toggle"
          onClick={() => setSpeed(data.speed ? 0 : 1)}
        >
          {data.speed ? "Pause" : "Resume 1×"}
        </button>
        <a href={valley} target="_blank" rel="noopener noreferrer">
          Enter 3D valley ↗
        </a>
      </div>
      {screen === "Agent control" ? (
        <main className="agent-control">
          <Roster
            i={i}
            data={data}
            pick={(id) => {
              if (id !== i && canLeave()) focus(id);
            }}
          />
          <AgentControl key={i} {...{ i, api, data, pick, Face, editing }} />
        </main>
      ) : screen === "Observe" ? (
        <Observation key={data.generation} {...{ data, api, pick }} />
      ) : screen === "Conversations" ? (
        <Conversations {...{ data, api, pick, show }} />
      ) : screen === "Today" ? (
        <Today {...{ data, api, pick }} />
      ) : screen === "Residents" ? (
        <Record key={i} {...{ data, i, pick, update, show }} />
      ) : (
        <main>
          <Roster
            {...{ data, i, pick }}
            pick={(k) => {
              focus(k);
              if (screen === "Plans") show("Network");
            }}
          />
          {screen === "Valley" ? (
            <div className="center">
              <Atlas {...{ i, data, pick }} />
              <Feed data={data} pick={(k) => pick(k, true)} />
            </div>
          ) : (
            <article>
              <h1>{screen}</h1>
              {screen === "Plans" && (
                <>
                  <Calendar data={data} pick={pick} />
                  <SocietyLog community={data.community} pick={pick} />
                </>
              )}
              {screen === "Network" && (
                <Network {...{ data, i, focus, Bond }} />
              )}
              {screen === "System" && (
                <>
                  <Operations {...{ data, api, update, i, pick }} />
                  <h2>Node.js / PostgreSQL</h2>
                  <p>
                    {data.ids.length} active residents · {data.used} calls · $
                    {data.money.committed.toFixed(6)} of ${data.money.budget}{" "}
                    reserved or spent today (UTC) ·{" "}
                    {data.money.blocked
                      ? "Local simulation"
                      : "Budget available"}
                  </p>
                  <button
                    className="primary"
                    onClick={async () => {
                      try {
                        update(
                          await api("localOnly", {
                            enabled: !data.settings.localOnly,
                            version: data.version,
                          }),
                        );
                      } catch (e) {
                        notice(e.message);
                      }
                    }}
                  >
                    {data.settings.localOnly
                      ? "Allow configured AI routes"
                      : "Stop paid inference"}
                  </button>
                  <p>
                    Local life continues. Requests already sent may still incur
                    costs.
                  </p>
                  <p>
                    Town default ·{" "}
                    {providers[routeFor(data.settings, "town").provider]}
                  </p>
                  {data.attention && (
                    <>
                      <h2>Resident decisions</h2>
                      <p>
                        {data.attention.waiting} waiting ·{" "}
                        {data.attention.oldest} min oldest ·{" "}
                        {data.attention.maxWait} min peak wait
                      </p>
                      <p>
                        {data.attention.stale} stale replies ·{" "}
                        {data.attention.fallbacks} local fallbacks ·{" "}
                        {data.attention.missed} missed opportunities
                      </p>
                      <p>
                        Waiting 15+ valley minutes ·{" "}
                        {data.attention.overlooked.map(name).join(", ") ||
                          "Nobody"}
                      </p>
                    </>
                  )}
                  <div className="clock-controls">
                    <small>World speed</small>
                    {[0, 1, 2, 4].map((speed) => (
                      <button
                        key={speed}
                        aria-pressed={data.speed === speed}
                        onClick={() => setSpeed(speed)}
                      >
                        {speed ? speed + "×" : "Pause"}
                      </button>
                    ))}
                  </div>
                  <p>
                    {scope
                      ? "Your valley expires after 20 minutes of inactivity. Invitations grant visitor access only."
                      : "The main clock pauses after 10 idle minutes. Only the owner can restart it. Guest valleys in use · " +
                        data.guestCount +
                        " / 10"}
                  </p>
                  {scope && (
                    <>
                      <h2>Resident intelligence</h2>
                      <p>
                        Local simulation works without a key. To use AI, save
                        your provider key, then choose its model for the town.
                        Your account pays for background decisions and visitor
                        chat.
                      </p>
                      <Credentials {...{ data, api, update }} />
                      <Policy
                        key={i + "-" + data.settings.localOnly}
                        initial="town"
                        {...{ data, i, update }}
                      />
                    </>
                  )}
                  <h2>Visitors</h2>
                  <p>
                    {data.guests?.length ?? 0} of {data.capacity} places taken ·{" "}
                    {data.published
                      ? "Published. Visitors cannot change time or weather."
                      : "Only this computer can open the valley."}
                  </p>
                  {data.guests?.map((g) => (
                    <p key={g.id}>
                      <strong>{g.name}</strong> ·{" "}
                      {!g.inside
                        ? "looking from above"
                        : g.with != null
                          ? "with " + name(g.with)
                          : g.room
                            ? place(g.room)
                            : "walking around"}
                    </p>
                  ))}
                  {!scope && (
                    <>
                      <Policy
                        key={i + "-" + data.settings.localOnly}
                        initial="pilot"
                        {...{ data, i, update }}
                      />
                      <Credentials {...{ data, api, update }} />
                    </>
                  )}
                </>
              )}
            </article>
          )}
          <Identity {...{ data, i, pick }} />
        </main>
      )}
      <footer>
        <small>Agentara / Phase 02</small>
        <small>[ / ] Find resident &nbsp; [ Esc ] Valley</small>
        {data.authenticated ? (
          <>
            <button
              onClick={async () => {
                if (!confirm("Sign out of Mission Control on every device?"))
                  return;
                await api("logoutAll");
                save(null);
                lock(true);
              }}
            >
              Sign out everywhere
            </button>
            <button
              onClick={async () => {
                await api("logout");
                save(null);
                lock(true);
              }}
            >
              Sign out
            </button>
          </>
        ) : scope ? (
          <button onClick={() => endValley().catch((e) => notice(e.message))}>
            End guest valley
          </button>
        ) : (
          <small>Local owner</small>
        )}
      </footer>
    </>
  );
}
createRoot(document.getElementById("console")).render(<App />);
