import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { profiles, spots, first, money } from "./map.js";
import { providers, routeFor, pilot } from "./pilot.js";
import { portrait } from "./portrait.js";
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
  const r = await fetch("/control", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...data }),
    signal: AbortSignal.timeout(action === "reset" ? 30000 : 6000),
  });
  const value = await r.json();
  if (r.status === 401) window.dispatchEvent(new Event("locked"));
  if (!r.ok) throw Error(value.error || "Control unavailable");
  return value;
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
function Face({ i }) {
  const ref = useRef(null);
  useEffect(() => {
    const c = new AbortController();
    portrait(ref.current, profiles[i].avatar, c.signal).catch(() => {});
    return () => c.abort();
  }, [i]);
  return (
    <div className="face">
      <canvas key={i} width="360" height="340" ref={ref} />
    </div>
  );
}
function Roster({ i, data, pick }) {
  const [query, search] = useState("");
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
      <div className="names">
        {list.map((k) => (
          <button
            key={k}
            className={k === i ? "chosen" : ""}
            onClick={() => pick(k)}
          >
            <span>{pad(k + 1)}</span>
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
      x: x + Math.cos(n * 2.4) * Math.sqrt(n) * 11,
      y: y + Math.sin(n * 2.4) * Math.sqrt(n) * 11,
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
              label = active || (pilot.includes(k) && zoom === 1);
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
                    <circle r="32" fill="none" stroke="#c22f30" />
                    <path
                      d="M-18 -8v-10h10M8 -18h10v10M18 8v10h-10M-8 18h-10v-10"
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
                <circle r={label ? 8 : 5} stroke="white" strokeWidth="2" />
                {label && <circle r="3" fill="white" />}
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
                    {name(k)} ↗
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
                      {name(k)} ↗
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
function Policy({ data, i, update, initial = i }) {
  const [scope, setScope] = useState(initial),
    current = data.settings[scope] ?? {
      provider: scope === "town" ? "local" : "inherit",
      model: "",
    };
  const [provider, set] = useState(current.provider),
    [model, type] = useState(current.model),
    [msg, say] = useState("");
  const [version, rev] = useState(data.version);
  const [prices, rate] = useState(current.prices?.map(String));
  const remote = !["local", "inherit"].includes(provider);
  function change(target) {
    setScope(target);
    set(
      data.settings[target]?.provider ??
        (target === "town" ? "local" : "inherit"),
    );
    type(data.settings[target]?.model ?? "");
    rate(data.settings[target]?.prices?.map(String));
    say("");
  }
  async function save(e) {
    e.preventDefault();
    say("Saving…");
    try {
      const r = await api("configure", {
        actor: scope,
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
        Provider
        <select
          value={provider}
          onChange={(e) => {
            set(e.target.value);
            rate(undefined);
            type(e.target.value === "openai" ? data.suggestedModel : "");
            say("");
          }}
        >
          {scope !== "town" && <option value="inherit">Inherit default</option>}
          {Object.entries(providers).map(([k, v]) => (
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
              <button className="row" key={k} onClick={() => pick(k, true)}>
                <strong>{name(k)}</strong>
                {person.family.includes(k)
                  ? "Household"
                  : (person.ties.find((t) => t.i === k)?.note ?? "Neighbor")}
                <Bond data={data} i={i} k={k} />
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
        <Policy key={i} i={i} data={data} update={update} />
      </aside>
    </main>
  );
}
function screenFromHash() {
  return location.hash === "#agents"
    ? "Agent control"
    : location.hash === "#conversations"
      ? "Conversations"
      : location.hash === "#system"
        ? "System"
        : location.hash === "#network"
          ? "Network"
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
    [error, notice] = useState("");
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
    let generation;
    let timer,
      alive = true;
    async function refresh() {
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
  return (
    <>
      <header>
        <button className="brand" onClick={() => show("Valley")}>
          <b>▽</b> Agentara
        </button>
        <small>Mission Control</small>
        <nav>
          {[
            "Valley",
            "Residents",
            "Agent control",
            "Conversations",
            "Network",
            "Plans",
            "System",
          ].map((k) => (
            <button
              key={k}
              className={screen === k ? "on" : ""}
              onClick={() => show(k)}
            >
              {k}
            </button>
          ))}
        </nav>
        <small>
          {error
            ? "Offline"
            : data.speed
              ? "● Live " + data.speed + "×"
              : "Paused"}{" "}
          &nbsp; D{day(data.time)}
        </small>
        <time>{time(data.time)}</time>
      </header>
      <div className="bar">
        <small>{error || "Observer / Lakeside-1"}</small>
        <a href="/" target="_blank" rel="noopener noreferrer">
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
      ) : screen === "Conversations" ? (
        <Conversations {...{ data, api, pick, show }} />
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
                  {!data.plans.length && (
                    <p>
                      No invitations yet. Residents must meet in person first.
                    </p>
                  )}
                  {data.plans.map((p) => (
                    <button
                      className="row"
                      key={p.id}
                      onClick={() => pick(p.pair[0], true)}
                    >
                      <small>
                        {pad(p.id, 3)} / {p.status}
                      </small>
                      <h3>{p.pair.map(name).join(" + ")}</h3>Day {day(p.at)} ·{" "}
                      {time(p.at)} / {place(p.where)} ·{" "}
                      {p.activity === "meet" ? "Meet" : "Walk"}
                    </button>
                  ))}
                </>
              )}
              {screen === "Network" && (
                <>
                  <h2>{name(i)}</h2>
                  {profiles.map((p, k) => {
                    const tie = profiles[i].ties.find((t) => t.i === k),
                      family = profiles[i].family.includes(k),
                      link = data.people[i].links[k];
                    return tie ||
                      family ||
                      link != null ||
                      data.people[k].bonds?.[i]?.friend ? (
                      <button className="row" key={k} onClick={() => focus(k)}>
                        <h3>{p.name}</h3>
                        {family ? "Household" : (tie?.note ?? "Neighbor")}
                        <Bond data={data} i={i} k={k} />
                      </button>
                    ) : null;
                  })}
                </>
              )}
              {screen === "System" && (
                <>
                  <h2>Node.js / PostgreSQL</h2>
                  <p>
                    {data.ids.length} active residents · {data.used} calls · $
                    {data.money.committed.toFixed(6)} of ${data.money.budget}{" "}
                    reserved or spent today (UTC) ·{" "}
                    {data.money.blocked
                      ? "Local simulation"
                      : "Budget available"}
                  </p>
                  <p>
                    Town default ·{" "}
                    {providers[routeFor(data.settings, "town").provider]}
                  </p>
                  <div className="clock-controls">
                    <small>World speed</small>
                    {[0, 1, 2, 4].map((speed) => (
                      <button
                        key={speed}
                        aria-pressed={data.speed === speed}
                        onClick={async () => {
                          try {
                            const r = await fetch("/action", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ action: "speed", speed }),
                            });
                            if (!r.ok) throw Error();
                            update({ speed });
                          } catch {
                            notice("Clock unavailable");
                          }
                        }}
                      >
                        {speed ? speed + "×" : "Pause"}
                      </button>
                    ))}
                  </div>
                  <Policy key={i} initial="pilot" {...{ data, i, update }} />
                  <Credentials {...{ data, api, update }} />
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
          <button
            onClick={async () => {
              await api("logout");
              save(null);
              lock(true);
            }}
          >
            Sign out
          </button>
        ) : (
          <small>Local owner</small>
        )}
      </footer>
    </>
  );
}
createRoot(document.getElementById("console")).render(<App />);
