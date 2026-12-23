import { rooms, doors, nearPerson, doorNear, counter } from "./rooms.js";
import { products } from "./town.js";
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Users,
  Sunrise,
  Eye,
  Building2,
  RotateCw,
  RotateCcw,
  Sun,
  Pause,
  Play,
  FastForward,
  Footprints,
  DoorOpen,
  X,
  Smile,
  Wallet,
  Target,
  LocateFixed,
  Mic,
  MicOff,
  Map,
  Store,
  Settings,
  Plus,
  Minus,
  Send,
  Volume2,
  VolumeX,
  Coffee,
  Flower2,
  Clapperboard,
  ChevronRight,
  History,
  MapPin,
  Move,
  Check,
} from "lucide-react";
import { MapInset } from "./MapInset.jsx";
import { start } from "./scene.js";
import {
  profiles,
  visitorId,
  first,
  clock,
  money,
  spots,
  distance,
} from "./map.js";
import "@fontsource-variable/inter/index.css";
import "./style.css";
const world = { selected: null, labels: false };
const app = createRoot(document.getElementById("ui"));
const icons = [Flower2, Clapperboard, Coffee, Footprints];
let toastId;
function notify(text) {
  world.notice(text);
  clearTimeout(toastId);
  toastId = setTimeout(() => world.notice(""), 3700);
}
async function post(path, body) {
  const res = await fetch("/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (data.error) throw Error(data.error);
  return data;
}
const action = (action, data = {}) =>
  post("action", { action, ...data }).catch((e) => notify(e.message));
const avatar = (i) => <img className="avatar" src={world.avatars[i]} alt="" />;
const Icon = ({ label, icon: I, click, active = false }) => (
  <button
    type="button"
    title={label}
    aria-label={label}
    className={"icon " + (active ? "active" : "")}
    onClick={click}
  >
    <I />
  </button>
);
const closeButton = (fn) => <Icon label="Close" icon={X} click={fn} />;
const stamp = (t) => clock(t).split(" ")[0];
function Chat({ i, close, ai, settings }) {
  const [messages, setMessages] = useState([]),
    [input, edit] = useState(""),
    [waiting, wait] = useState(false),
    [listening, listen] = useState(false),
    [voice, enable] = useState(false);
  const transcript = useRef(),
    field = useRef(),
    mic = useRef(),
    alive = useRef(true),
    mode = useRef(false);
  useEffect(() => {
    post("history", { i })
      .then((rows) => setMessages((old) => (old.length ? old : rows)))
      .catch((e) => notify(e.message));
    return () => {
      alive.current = false;
      mic.current?.abort();
      window.speechSynthesis?.cancel();
      world.speaking = false;
    };
  }, [i]);
  useEffect(() => {
    transcript.current.scrollTop = transcript.current.scrollHeight;
  }, [messages, waiting]);
  async function send(text) {
    const message = text.trim().slice(0, 600);
    if (!message || waiting) return;
    mic.current?.abort();
    window.speechSynthesis?.cancel();
    wait(true);
    edit("");
    setMessages((old) => [...old, { message }]);
    try {
      const { reply } = await post("chat", { i, message });
      if (!alive.current) return;
      setMessages((old) => [...old.slice(0, -1), { message, reply }]);
      world.speaking = true;
      setTimeout(() => (world.speaking = false), 2800);
      if (mode.current && window.speechSynthesis) {
        const utterance = new SpeechSynthesisUtterance(reply);
        utterance.pitch = [1.12, 0.83, 1.05][i % 3];
        window.speechSynthesis.speak(utterance);
      }
    } catch (e) {
      notify(e.message);
      edit(message);
      setMessages((old) => old.slice(0, -1));
    } finally {
      wait(false);
      field.current?.focus();
    }
  }
  function record() {
    if (waiting) return;
    if (listening) {
      mic.current.stop();
      return;
    }
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Speech)
      return notify(
        "Voice input needs a browser with speech recognition. You can type below.",
      );
    window.speechSynthesis?.cancel();
    enable(true);
    mode.current = true;
    const r = (mic.current = new Speech());
    r.lang = "en-US";
    r.interimResults = true;
    r.onresult = (e) => {
      const part = e.results[e.resultIndex];
      edit(part[0].transcript);
      if (part.isFinal) send(part[0].transcript);
    };
    r.onend = () => listen(false);
    r.onerror = (e) => {
      if (e.error !== "aborted")
        notify("Microphone problem (" + e.error + "). You can still type.");
    };
    r.start();
    listen(true);
  }
  return (
    <section className="panel chat">
      <header>
        {avatar(i)}
        <div>
          <b>{profiles[i].name}</b>
          <small>
            {ai ? (
              "OpenAI · Live conversation"
            ) : (
              <button onClick={settings}>
                Offline demo · Connect OpenAI <ChevronRight size={13} />
              </button>
            )}
          </small>
        </div>
        <Icon
          label={voice ? "Mute replies" : "Speak replies"}
          icon={voice ? Volume2 : VolumeX}
          click={() => {
            mode.current = !voice;
            enable(!voice);
            window.speechSynthesis?.cancel();
          }}
        />
        {closeButton(close)}
      </header>
      <div className="transcript" ref={transcript} aria-live="polite">
        {!messages.length && (
          <p>
            You're standing with {first(i)}. Say hello or ask about their day.
          </p>
        )}
        {messages.map(({ message, reply }, j) => (
          <React.Fragment key={j}>
            <div className="bubble mine">{message}</div>
            {reply && <div className="bubble">{reply}</div>}
          </React.Fragment>
        ))}
        {waiting && <small>{first(i)} is thinking…</small>}
      </div>
      <button
        className="walkInvite"
        onClick={() => action("invite", { i })}
        disabled={waiting}
      >
        <Footprints size={16} />
        Invite for a walk
      </button>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
      >
        <Icon
          icon={listening ? MicOff : Mic}
          active={listening}
          label={listening ? "Stop listening" : "Speak"}
          click={(e) => {
            e.preventDefault();
            record();
          }}
        />
        <input
          ref={field}
          autoFocus={innerWidth > 650}
          aria-label="Message"
          placeholder={listening ? "Listening…" : "Say something…"}
          maxLength="600"
          value={input}
          onChange={(e) => edit(e.target.value)}
        />
        <button
          className="icon mint"
          disabled={!input.trim() || waiting}
          aria-label="Send"
        >
          <Send size={19} />
        </button>
      </form>
    </section>
  );
}
function Timeline({ s, i, full = false }) {
  const log =
    i == null
      ? s.events
      : s.people[i].log.filter(
          (e) => full || Math.floor(e.t / 1440) === Math.floor(s.time / 1440),
        );
  return (
    <div className="timeline">
      {log.slice(0, full ? 40 : 3).map(({ text, i: id, t }, j) => {
        const I = icons[id] || MapPin;
        return (
          <div key={j} className="entry">
            {i == null ? (
              <I size={16} className={"color" + (id % 4)} />
            ) : (
              <span className="dot" />
            )}
            <time>
              {Math.floor(t / 1440) !== Math.floor(s.time / 1440)
                ? "D" + (1 + Math.floor(t / 1440)) + " "
                : ""}
              {stamp(t)}
            </time>
            <span>
              {i == null
                ? first(id) + " " + text.charAt(0).toLowerCase() + text.slice(1)
                : text}
            </span>
          </div>
        );
      })}
    </div>
  );
}
function App() {
  const [s, update] = useState(null),
    [id, select] = useState(null),
    [panel, open] = useState(""),
    [notice, setNotice] = useState(""),
    [connected, online] = useState(true);
  const [following, track] = useState(null),
    [labels, label] = useState(false),
    [history, expand] = useState(false);
  const [query, search] = useState("");
  const [token, tokenEdit] = useState("");
  const live = useRef(null);
  world.notice = setNotice;
  useEffect(() => {
    const stream = new EventSource("/stream");
    stream.onmessage = (e) => {
      const data = JSON.parse(e.data);
      world.state = data;
      online(true);
      if (
        !live.current ||
        Date.now() - live.current > 95 ||
        data.chat !== world.lastChat
      ) {
        update(data);
        live.current = Date.now();
        world.lastChat = data.chat;
      }
    };
    stream.onerror = () => online(false);
    const down = new Set(),
      directions = {
        w: [0, -1],
        s: [0, 1],
        a: [-1, 0],
        d: [1, 0],
      };
    function drive() {
      const pos = [0, 0];
      down.forEach((k) => {
        pos[0] += directions[k][0];
        pos[1] += directions[k][1];
      });
      if (world.state?.inside && world.state.chat == null) {
        action("keys", { pos: world.relative(pos) });
        if (down.size) world.centerVisitor();
      }
    }
    const timer = setInterval(() => {
      if (down.size) drive();
    }, 85);
    function key(e) {
      const k = e.key.toLowerCase();
      if (k === "escape" && e.type === "keydown") {
        world.dismiss();
        return;
      }
      if (e.type === "keyup" && down.delete(k)) {
        drive();
        return;
      }
      if (e.target.matches("input,textarea") || e.ctrlKey || e.metaKey) return;
      if (e.type === "keydown" && !e.repeat && world.state.chat == null) {
        if (k === "v" && world.state.inside) world.changeView();
        if (k === "f" && world.state.inside) world.useDoor();
      }
      if (k === "e" && e.type === "keydown" && !e.repeat) world.interact();
      if (!directions[k] || !world.state?.inside || world.state.chat != null) {
        if (e.type === "keyup") down.delete(k);
        return;
      }
      e.preventDefault();
      if (e.type === "keydown") {
        if (down.has(k)) return;
        down.add(k);
      } else return;
      drive();
    }
    const blur = () => {
      if (down.size) {
        down.clear();
        drive();
      }
    };
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    window.addEventListener("blur", blur);
    return () => {
      stream.close();
      clearInterval(timer);
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("blur", blur);
    };
  }, []);
  if (!s)
    return (
      <div className="loading">
        {connected ? "Opening Agentara…" : "Waiting for the town server…"}
      </div>
    );
  const inside = s.inside,
    chat = s.chat,
    vis = s.people[visitorId],
    p = s.people[id],
    info = profiles[id];
  const nearest = profiles
    .map((_, i) => i)
    .filter((i) => nearPerson(vis, s.people[i]))
    .sort(
      (a, b) =>
        distance(s.people[a].pos, vis.pos) - distance(s.people[b].pos, vis.pos),
    )[0];
  const nearbyVendor = Object.keys(products).find((k) => counter(vis, k));
  const venue = Object.keys(products).find((k) => spots[k][2] === panel);
  const shop = s.vendors?.[venue];
  const atCafe = counter(vis, "coffee");
  const door = doorNear(vis),
    room = world.displayRoom;
  const occupants = (k) =>
    s.people.slice(0, visitorId).flatMap((p, i) => (p.room === k ? [i] : []));
  function street() {
    choose(null);
    if (inside && vis.room === room) {
      focus(visitorId);
      action(door ? "door" : "exitRoom");
    } else {
      world.goto(spots[room]);
      track(null);
    }
  }
  world.changeView = () => {
    choose(null);
    world.toggleEye();
    track(visitorId);
  };
  world.useDoor = () => {
    if (!door) return;
    choose(null);
    focus(visitorId);
    action("door");
  };
  function focus(i) {
    world.focus(i);
    track(i);
  }
  function home() {
    world.home();
    track(null);
  }
  function choose(i) {
    if (i != null && world.follow != null && world.follow !== i) focus(i);
    select(i);
    expand(false);
    open("");
  }
  function show(name) {
    search("");
    open(panel === name ? "" : name);
  }
  async function enter() {
    choose(null);
    await action("enter");
    world.first();
    track(visitorId);
    if (room && room !== vis.room) action("visit", { i: room });
  }
  function leave() {
    choose(null);
    action("leave");
    home();
  }
  function end() {
    action("close");
    choose(null);
    focus(visitorId);
  }
  async function talk(i) {
    choose(null);
    if (!inside) {
      await action("enter");
      world.first();
    }
    focus(visitorId);
    action("talk", { i });
  }
  function visit(key) {
    choose(null);
    if (inside) {
      focus(visitorId);
      if (!vis.room && door === key) action("door");
      else action("visit", { i: key });
    } else {
      if (rooms[key]) world.peek(key);
      else world.goto(spots[key]);
      track(null);
    }
  }
  async function walkTo(key) {
    choose(null);
    if (!inside) {
      await action("enter");
      world.first();
    }
    focus(visitorId);
    action("visit", { i: key });
  }
  world.visitDoor = visit;
  async function buy(place) {
    try {
      const result = await post("buy", { id: crypto.randomUUID(), place });
      notify(
        result.admitted
          ? "Checked in with your pass"
          : place
            ? products[place].item + " · " + money(products[place].price)
            : "Latte purchased · $4.50",
      );
    } catch (e) {
      notify(e.message);
    }
  }
  world.selected = chat ?? s.walkingTo ?? s.companion ?? id;
  world.labels = labels;
  world.district = (key) => {
    if (inside) return visit(key);
    choose(null);
    world.goto(spots[key]);
    track(null);
  };
  world.unfollow = () => track(null);
  world.centerVisitor = () => {
    if (world.follow !== visitorId) focus(visitorId);
    if (panel || id != null) choose(null);
  };
  world.interact = () => {
    if (chat != null) return;
    if (!inside) enter();
    else if (nearest != null) talk(nearest);
    else if (atCafe) show("Cove Coffee");
    else if (nearbyVendor) show(spots[nearbyVendor][2]);
  };
  world.dismiss = () => {
    if (panel) open("");
    else if (chat != null || s.walkingTo != null || s.companion != null) end();
    else if (id != null) choose(null);
    else if (room) street();
    else if (inside) leave();
    else home();
  };
  world.pick = (i) => {
    if (chat != null) return;
    if (inside) talk(i);
    else {
      choose(i);
      if (innerWidth < 760 || world.overview || room !== s.people[i].room)
        focus(i);
    }
  };
  world.ground = (pos, outside = false) => {
    if (!outside && room && inside && room !== vis.room) return;
    if (chat != null) return;
    choose(null);
    if (!inside && !room) {
      world.goto(pos);
      track(null);
    }
    if (inside) {
      focus(visitorId);
      action("walk", { pos, outside });
    }
  };
  const button = (label, I, fn, mint = false) => (
    <button className={"action " + (mint ? "mint" : "")} onClick={fn}>
      <I size={18} />
      {label}
    </button>
  );
  return (
    <>
      <div className="top">
        <button
          className="panel brand"
          onClick={() => {
            home();
            choose(null);
          }}
          aria-label="Agentara · Reset view"
        >
          <svg viewBox="0 0 48 32" fill="currentColor">
            <path d="M1 28C9 18 10 3 26 3c9 0 17 6 21 16C31 8 24 12 15 23 11 28 6 30 1 28Z" />
            <path d="M15 30C26 12 30 19 46 22 33 33 32 20 15 30Z" />
          </svg>{" "}
          Agentara{" "}
          <span>
            <Users size={19} fill="currentColor" />
            {profiles.length}
          </span>
        </button>
        <div className="panel clock">
          <Sun color="#ffcf4f" fill="#ffcf4f" size={19} />
          <b>Day {1 + Math.floor(s.time / 1440)}</b>
          <b>{clock(s.time)}</b>
          <i />
          <Icon
            icon={s.speed ? Pause : Play}
            label={s.speed ? "Pause" : "Resume"}
            click={() => action("speed", { speed: s.speed ? 0 : 1 })}
          />
          <button
            className="speed"
            onClick={() => action("speed", { speed: 1 })}
          >
            {s.speed}×
          </button>
          <Icon
            icon={FastForward}
            label="Change speed"
            click={() =>
              action("speed", {
                speed: s.speed === 1 ? 2 : s.speed === 2 ? 4 : 1,
              })
            }
          />
        </div>
        <button className="enter mint" onClick={inside ? leave : enter}>
          {inside ? <DoorOpen /> : <Footprints />}
          {inside ? "Leave town" : "Enter town"}
        </button>
      </div>
      {chat == null && !panel && id == null && (
        <div className="viewBar">
          {!inside && s.time % 1440 < 400 && !room && (
            <button className="panel" onClick={() => action("morning")}>
              <Sunrise size={16} />
              Skip to 7 AM
            </button>
          )}
          {inside && (
            <button className="panel" onClick={world.changeView}>
              <Eye size={16} />
              {world.eye ? "Orbit view" : "First person"} <kbd>V</kbd>
            </button>
          )}
          {room ? (
            <button className="panel" onClick={street}>
              <DoorOpen size={17} />
              {spots[room][2]} · {occupants(room).length} inside{" "}
              <b>{inside && room === vis.room ? "Exit" : "Street"}</b>
            </button>
          ) : (
            !inside && (
              <button className="panel" onClick={() => show("Interiors")}>
                <Building2 size={16} /> Interiors <ChevronRight size={14} />
              </button>
            )
          )}
        </div>
      )}
      {id != null && !panel && chat == null && (
        <section className="panel inspect">
          <header>
            {avatar(id)}
            <div>
              <b>{info.name}</b>
              <small>
                {info.job} · {info.age}
              </small>
            </div>
            {closeButton(() => {
              choose(null);
              if (following === id) home();
            })}
          </header>
          <div className="status">
            <span className="dot" />
            {p.status}
          </div>
          <div className="stats">
            {[
              [Smile, "Mood", info.mood],
              [Wallet, "Wallet", money(s.wallets[id])],
              [Target, "Goal", info.goal],
              [
                MapPin,
                "Home",
                <button onClick={() => visit(info.home)}>
                  {spots[info.home][2]} <ChevronRight size={14} />
                </button>,
              ],
              [
                Store,
                "Work",
                <button onClick={() => visit(info.work)}>
                  {spots[info.work][2]} <ChevronRight size={14} />
                </button>,
              ],
            ].map(([I, k, v]) => (
              <div key={k}>
                <I size={18} />
                {k}
                <strong>{v}</strong>
              </div>
            ))}
          </div>
          <button className="subhead" onClick={() => expand(!history)}>
            {history ? "Recent memories" : "Today"}
            <History size={16} />
          </button>
          <Timeline s={s} i={id} full={history} />
          {history && (
            <div className="memory">
              {p.visitor && <p>Knows you as {p.visitor}</p>}
              <p>{p.links[visitorId]} interactions with you</p>
              {profiles.map(
                (q, j) =>
                  j !== id &&
                  p.links[j] > 0 && (
                    <p key={j}>
                      {q.name} · {p.links[j]} encounters
                    </p>
                  ),
              )}
            </div>
          )}
          <footer>
            {button(
              following === id ? "Unfollow" : "Follow",
              LocateFixed,
              () => (following === id ? home() : focus(id)),
            )}
            {button("Talk", Mic, () => talk(id), true)}
          </footer>
        </section>
      )}
      {chat != null && !panel && (
        <Chat
          key={chat}
          i={chat}
          ai={s.ai}
          close={end}
          settings={() => open("Settings")}
        />
      )}
      {chat == null && (
        <>
          <button
            className="panel activity"
            onClick={() => show("Town activity")}
          >
            <b>
              Town activity <span className="dot" />
            </b>
            <Timeline s={s} />
          </button>
          <div className="bottom">
            {inside && !panel && id == null && (
              <div className="panel prompt">
                {s.walkingTo != null ? (
                  <button onClick={end}>
                    Approaching {first(s.walkingTo)} · Cancel
                  </button>
                ) : s.companion != null ? (
                  <button onClick={end}>
                    Walking with {first(s.companion)} · End walk
                  </button>
                ) : (
                  <>
                    {door && (
                      <button onClick={world.useDoor}>
                        <kbd>F</kbd>
                        {vis.room ? "Exit" : "Enter " + spots[door][2]}
                      </button>
                    )}
                    {nearest != null && (
                      <button onClick={() => talk(nearest)}>
                        <kbd>E</kbd> Talk to {first(nearest)}
                      </button>
                    )}
                    {atCafe && (
                      <button onClick={() => show("Cove Coffee")}>
                        <Coffee size={17} /> Cove Coffee
                      </button>
                    )}
                    {nearbyVendor && (
                      <button onClick={() => show(spots[nearbyVendor][2])}>
                        <Store size={17} />
                        {spots[nearbyVendor][2]}
                      </button>
                    )}
                    {!door && nearest == null && !atCafe && !nearbyVendor && (
                      <span>
                        <Move size={16} /> WASD or tap to walk ·{" "}
                        {world.eye ? "Drag to look" : "Right-drag to orbit"}
                      </span>
                    )}
                  </>
                )}
              </div>
            )}
            {!inside && !panel && id == null && (
              <span className="gestureHint">
                Drag to pan · Right-drag to orbit · Scroll to zoom
              </span>
            )}
            <div className="panel dock">
              {[
                [Map, "Places"],
                [Building2, "Interiors"],
                [Users, "Residents"],
                [Store, "Businesses"],
                [Settings, "Settings"],
              ].map(([I, name]) => (
                <Icon
                  key={name}
                  label={name}
                  icon={I}
                  active={panel === name}
                  click={() => show(name)}
                />
              ))}
            </div>
          </div>
          {!panel && id == null && <MapInset s={s} world={world} />}
          <div className="panel zoom">
            <Icon
              label="Town overview"
              icon={Map}
              click={() => {
                choose(null);
                home();
              }}
            />
            <Icon
              label="Turn left"
              icon={RotateCcw}
              click={() => world.rotate(-Math.PI / 6, 0)}
            />
            <Icon
              label="Turn right"
              icon={RotateCw}
              click={() => world.rotate(Math.PI / 6, 0)}
            />
            <Icon label="Zoom in" icon={Plus} click={() => world.zoom(1.2)} />
            <Icon
              label="Center view"
              icon={LocateFixed}
              click={() => (inside ? focus(visitorId) : home())}
            />
            <Icon
              label="Zoom out"
              icon={Minus}
              click={() => world.zoom(0.83)}
            />
          </div>
        </>
      )}
      {panel && (
        <section className="panel drawer">
          <header>
            <b>{panel}</b>
            {closeButton(() => open(""))}
          </header>
          {["Residents", "Places", "Interiors"].includes(panel) && (
            <input
              placeholder={"Search " + panel.toLowerCase()}
              type="search"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          )}
          {panel === "Residents" &&
            profiles.map(
              (q, i) =>
                (q.name + " " + q.job + " " + spots[q.home][2])
                  .toLowerCase()
                  .includes(query.trim().toLowerCase()) && (
                  <button
                    key={i}
                    className="row"
                    onClick={() => {
                      choose(i);
                      focus(i);
                    }}
                  >
                    {avatar(i)}
                    <div>
                      {q.name}
                      <small>{s.people[i].status}</small>
                    </div>
                    <ChevronRight />
                  </button>
                ),
            )}
          {panel === "Interiors" && (
            <>
              <p>
                {inside ? "Walk through the entrance" : "Look inside"} · 4
                venues and 30 homes
              </p>
              {doors
                .map((k) => ({ k, ids: occupants(k) }))
                .filter(({ k, ids }) =>
                  (
                    spots[k][2] +
                    " " +
                    ids.map((i) => profiles[i].name).join(" ")
                  )
                    .toLowerCase()
                    .includes(query.trim().toLowerCase()),
                )
                .sort(
                  (a, b) =>
                    Number(a.k.startsWith("house")) -
                      Number(b.k.startsWith("house")) ||
                    (a.k.startsWith("house") ? b.ids.length - a.ids.length : 0),
                )
                .map(({ k, ids }) => (
                  <button className="row" key={k} onClick={() => visit(k)}>
                    <DoorOpen size={19} />
                    <div>
                      {spots[k][2]}
                      <small>
                        {ids.length
                          ? ids.length +
                            " inside · " +
                            ids.map(first).join(", ")
                          : "Empty"}
                      </small>
                    </div>
                    <ChevronRight size={17} />
                  </button>
                ))}
            </>
          )}
          {panel === "Places" && (
            <>
              <p>
                {inside
                  ? "Walk to a destination"
                  : "Move the camera to a destination"}
              </p>
              {Object.keys(spots)
                .filter((k) =>
                  spots[k][2]
                    .toLowerCase()
                    .includes(query.trim().toLowerCase()),
                )
                .sort(
                  (a, b) =>
                    Number(a.startsWith("house")) -
                    Number(b.startsWith("house")),
                )
                .map((k) => (
                  <button key={k} className="row" onClick={() => visit(k)}>
                    {rooms[k] ? <DoorOpen size={17} /> : <MapPin size={17} />}
                    {spots[k][2].replace(/^the /, "")}
                    <ChevronRight size={17} />
                  </button>
                ))}
            </>
          )}
          {panel === "Town activity" && <Timeline s={s} full />}
          {panel === "Businesses" && (
            <>
              <p>Your wallet · {money(s.wallets[visitorId])}</p>
              {["coffee", ...Object.keys(products)].map((k) => (
                <button
                  className="row"
                  key={k}
                  onClick={() => open(spots[k][2])}
                >
                  <Store size={18} />
                  <div>
                    {spots[k][2]}
                    <small>{products[k]?.item || "Latte"}</small>
                  </div>
                  <strong>{money(products[k]?.price || 450)}</strong>
                  <ChevronRight size={14} />
                </button>
              ))}
            </>
          )}
          {shop && (
            <>
              <button onClick={() => open("Businesses")}>
                ← All businesses
              </button>
              <p>{products[venue].item}</p>
              <div className="stats">
                {[
                  ["Price", money(products[venue].price)],
                  ["Available today", shop.remaining],
                  ["Sales", money(shop.revenue)],
                  ["Your wallet", money(s.wallets[visitorId])],
                ].map(([a, b]) => (
                  <div key={a}>
                    {a}
                    <strong>{b}</strong>
                  </div>
                ))}
              </div>
              {shop.expires > s.time && (
                <p>Pass valid through day {Math.floor(shop.expires / 1440)}</p>
              )}
              {inside && nearbyVendor === venue
                ? button(
                    shop.expires > s.time
                      ? "Check in"
                      : "Buy · " + money(products[venue].price),
                    Store,
                    () => buy(venue),
                    true,
                  )
                : button(
                    rooms[venue] ? "Walk inside" : "Walk to entrance",
                    Footprints,
                    () => walkTo(venue),
                    true,
                  )}
            </>
          )}
          {panel === "Cove Coffee" && (
            <>
              <button onClick={() => open("Businesses")}>
                ← All businesses
              </button>
              <p>Counter service · Fountain Square</p>
              <div className="row">
                <Coffee />
                Latte<strong>$4.50</strong>
              </div>
              <div className="stats">
                {[
                  ["Milk portions", s.cafe.milk],
                  ["Espresso shots", s.cafe.beans],
                  ["Sales", money(s.cafe.revenue)],
                  ["Your wallet", money(s.wallets[visitorId])],
                ].map(([a, b]) => (
                  <div key={a}>
                    {a}
                    <strong>{b}</strong>
                  </div>
                ))}
              </div>
              {inside && atCafe
                ? button("Buy latte", Coffee, () => buy(), true)
                : button(
                    "Walk to café",
                    Footprints,
                    () => walkTo("coffee"),
                    true,
                  )}
            </>
          )}
          {panel === "Settings" && (
            <>
              <label className="row">
                Show all names
                <input
                  type="checkbox"
                  checked={labels}
                  onChange={(e) => label(e.target.checked)}
                />
              </label>
              <h3>Conversations</h3>
              <p>
                {s.ai
                  ? "OpenAI connected · " + s.model
                  : "Offline demo · limited local replies"}
              </p>
              <p>
                Use an OpenAI API key for unscripted replies. Messages and
                character context go to OpenAI. The key stays in server memory
                for this session. API usage is billed to your account.
              </p>
              <input
                type="password"
                autoComplete="off"
                placeholder="OpenAI API key"
                aria-label="OpenAI API key"
                value={token}
                onChange={(e) => tokenEdit(e.target.value)}
              />
              <footer>
                {button(
                  s.ai && !token ? "Disconnect" : "Connect",
                  Check,
                  async () => {
                    if (!token && !s.ai) return notify("Enter a key first");
                    try {
                      await post("configure", { key: token });
                      tokenEdit("");
                      notify(token ? "OpenAI key set" : "Offline demo enabled");
                    } catch (e) {
                      notify(e.message);
                    }
                  },
                  true,
                )}
              </footer>
              {s.ai && (
                <>
                  <label className="row">
                    AI planning
                    <input
                      type="checkbox"
                      checked={s.planning}
                      onChange={(e) =>
                        post("planning", { enabled: e.target.checked }).catch(
                          (e) => notify(e.message),
                        )
                      }
                    />
                  </label>
                  <p>
                    {s.planningError
                      ? "Planning stopped after an API error. Check your key and model."
                      : "Optional paid background calls for 30 residents. Up to 12 decisions per minute across town, with at least two minutes between calls for the same person."}
                  </p>
                </>
              )}
              <h3>Controls</h3>
              <p>
                Drag to pan or look around in first person. Right-drag,
                Shift-drag or use the arrows to rotate and tilt. Scroll or pinch
                to zoom. On touch screens twist with two fingers to turn. Enter
                town to walk with WASD or a tap. V switches views. Use F by a
                door or choose Interiors to walk there. Select a resident or
                press E nearby to talk. Escape closes a conversation.
              </p>
            </>
          )}
        </section>
      )}
      {(notice || !connected) && (
        <div className="panel toast" role="status">
          {!connected ? "Reconnecting to Agentara…" : notice}
        </div>
      )}
    </>
  );
}
try {
  start(world);
  app.render(<App />);
} catch (e) {
  console.error(e);
  document.querySelector(".loading").textContent =
    "Could not start 3D. Enable WebGL 2 and reload.";
}
