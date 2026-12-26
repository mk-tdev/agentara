import {
  scope,
  valley,
  idleAfter,
  signalActivity,
  sessionExpired,
} from "./session.js";
import { Valleys } from "./Valleys.jsx";
import { Layers } from "lucide-react";
import {
  rooms,
  nearPerson,
  doorNear,
  counter,
  location,
  about,
  reachable,
  roped,
} from "./rooms.js";
import {
  brink,
  canyonNear,
  faceAt,
  ferrataNear,
  foot,
  meeting,
  reach as topOut,
  stages,
  top as summit,
} from "./cliff.js";
import { daylit, hatchNear, ladderNear, pond } from "./caverns.js";
import { products } from "./town.js";
import { places } from "./places.js";
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Users,
  MapPin,
  Newspaper,
  Settings,
  X,
  Pause,
  Play,
  Footprints,
  DoorOpen,
  Mic,
  MicOff,
  Send,
  Volume2,
  VolumeX,
  Plus,
  Minus,
  Compass,
  ChevronLeft,
  ChevronRight,
  Map as MapIcon,
  Mountain,
  Camera,
  Images,
  Leaf,
  RotateCcw,
  Sun,
  Moon,
  Cloudy,
  CloudFog,
  CloudRain,
  CloudLightning,
  CloudSnow,
} from "lucide-react";
import { Album, Finder, Scope, nameOf } from "./Album.jsx";
import { album } from "./album.js";
import { Shelf, Reader, Stars } from "./Quiet.jsx";
import { constellations } from "./stars.js";
import {
  balloonAt,
  bellNear,
  bikeNear,
  byBalloon,
  cabinHere,
  camping,
  canGaze,
  canPaint,
  flyable,
  painting,
  soaking,
  starlit,
  tentNear,
  tentSpot,
} from "./wonders.js";
import {
  dayName,
  describe,
  weatherAt,
  seasonAt,
  seasons,
  skies,
  upcoming,
  eventAt,
  wetOut,
  course,
  crew,
  birthdate,
  birthdays,
  dateOf,
} from "./almanac.js";
import { hammock, campfire, bandstand } from "./town.js";
import { MapInset } from "./MapInset.jsx";
import { Instrument, Breathe, Mirror, keyFor, strike } from "./Pastimes.jsx";
import {
  atSled,
  breathingSpot,
  crisp,
  crust,
  findOf,
  forageNear,
  frozen,
  horseNear,
  hired,
  instrumentNear,
  kettle,
  kneads,
  onPorch,
  shapes,
  snowSpot,
  looks,
} from "./delights.js";
import { seatNear } from "./seats.js";
import { boatNear, landfall, fleet, wade, plunge, deepAt } from "./water.js";
import { castFrom, lit } from "./gatherings.js";
import { books } from "./library.js";
import { height } from "./terrain.js";
import { sound, setSound, wake, cue } from "./sound.js";
import { start } from "./scene.js";
import {
  Company,
  Knock,
  Looks,
  near as beside,
  receive,
  Talk,
  unread,
} from "./Visitors.jsx";
import { Trails, isCheckpoint } from "./Trails.jsx";
import { elevation } from "./hikes.js";
import { alongside, ferryAt, nextBoat, boats, toWorld } from "./crossing.js";
import {
  folk,
  visitorId,
  first,
  clock,
  money,
  balk,
  spots,
  distance,
  onIsle,
} from "./map.js";
import "@fontsource-variable/overpass/index.css";
import { makeOutbox } from "./outbox.js";
import "./style.css";

const world = { selected: null, labels: false, posts: true, avatars: [] };
const splash = document.getElementById("loading");
let toastId;
function notify(text) {
  world.notice?.(text);
  clearTimeout(toastId);
  toastId = setTimeout(() => world.notice?.(""), 4200);
}
async function post(path, body) {
  const res = await fetch(valley + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (scope && res.status === 410) sessionExpired();
  if (data.error) throw Error(data.error);
  return data;
}
const action = (name, data) =>
  outbox.send(name, data).catch((e) => notify(e.message));
// Everything you do goes out in the order you did it, so a door is knocked on
// where you stand and not where you stood.
const outbox = makeOutbox((name, data) =>
  post("action", { action: name, ...data }),
);
world.trail = outbox.trail;
world.unsettled = outbox.unsettled;
world.send = (name, data) => outbox.send(name, data).catch(() => {});
// Which page this is. The valley rests while nobody is looking at any of them.
const tab = crypto.randomUUID();

const Face = ({ i, size = "" }) => (
  <img className={"face " + size} src={world.avatars[i]} alt="" />
);
const Icon = ({ label, icon: I, click, active = false, ...rest }) => (
  <button
    type="button"
    title={label}
    aria-label={label}
    aria-pressed={active || undefined}
    className={"icon" + (active ? " active" : "")}
    onClick={click}
    {...rest}
  >
    <I size={19} />
  </button>
);
const day = (t) => 1 + Math.floor(t / 1440);
const place = (k) => places[k].title;
const weatherIcon = (s) => {
  const w = weatherAt(s.time, s.sky),
    m = s.time % 1440;
  if (w.snowing && w.rain > 0.1) return CloudSnow;
  if (w.storm > 0.3) return CloudLightning;
  if (w.rain > 0.1) return CloudRain;
  if (w.mist > 0.3) return CloudFog;
  if (w.cloud > 0.6) return Cloudy;
  return m > 340 && m < 1230 ? Sun : Moon;
};
// What is on this week, with a way to be there.
function Week({ s, visit }) {
  return (
    <>
      <p className="quiet">
        {dayName(s.time)}. {describe(s.time, s.sky)},{" "}
        {seasonAt(s.time, s.sky).name}.
      </p>
      {upcoming(s.time).map((e) => (
        <div className="offer" key={e.key}>
          <span>
            <b>{e.title}</b>
            <small>
              {e.now
                ? "On now, until " + clock(e.until)
                : (day(e.at) === day(s.time) ? "Today" : dayName(e.at)) +
                  ", " +
                  clock(e.from) +
                  " to " +
                  clock(e.until)}
            </small>
          </span>
          {e.now ? (
            <button onClick={() => visit(e.place)}>Go there</button>
          ) : (
            <button onClick={() => action("skip", { key: e.key })}>
              Skip to it
            </button>
          )}
          <small>{e.about}</small>
          {e.key === "birthday" && birthdays(e.at).length > 0 && (
            <small>
              {new Intl.ListFormat("en").format(
                birthdays(e.at).map((i) => folk[i].name),
              )}
            </small>
          )}
        </div>
      ))}
    </>
  );
}

function Appointment({ p, chat }) {
  if (!p) return null;
  const respond = (reply) =>
    action("appointment", { id: p.id, revision: p.revision, reply });
  const open = p.status === "inviting";
  return (
    <section className="appointment">
      <strong>
        {open ? "Invitation" : "Plan"} · {first(p.i)}
      </strong>
      <span>
        Day {Math.floor(p.at / 1440) + 1} · {clock(p.at)} · {place(p.where)}
      </span>
      {open && chat !== p.i ? (
        <small>Return to the conversation to confirm.</small>
      ) : open ? (
        <>
          <button className="way" onClick={() => respond("accept")}>
            Confirm meeting
          </button>
          {p.alternative != null && (
            <button onClick={() => respond("later")}>
              Later · {clock(p.alternative)}
            </button>
          )}
        </>
      ) : (
        <small>
          {p.status === "together"
            ? "You are here together."
            : p.status === "meeting"
              ? first(p.i) + " is on the way or already waiting."
              : first(p.i) + " will be there, and wait 40 minutes."}
        </small>
      )}
      <button className="link" onClick={() => respond("withdraw")}>
        {open ? "Decline" : "Withdraw"}
      </button>
    </section>
  );
}
function Neighborhood({ info }) {
  if (!info) return null;
  const { appointment, word, waiting, speaking, notices } = info;
  if (
    !appointment &&
    !word &&
    !waiting.length &&
    !speaking.length &&
    !notices.length
  )
    return null;
  return (
    <aside className="nearby-life">
      {word && (
        <p role="status">
          <b>{first(word.i)} sent word</b> “{word.text}”
        </p>
      )}
      {appointment && <Appointment p={appointment} />}
      {!!notices.length && (
        <details>
          <summary>Square notice board · {notices.length}</summary>
          {notices.map((x) => (
            <p key={x.id}>
              <b>
                {first(x.author)} · #{x.id}
              </b>{" "}
              {x.correction != null && "Correction to #" + x.correction + " · "}
              {x.text}
            </p>
          ))}
        </details>
      )}
      {!!speaking.length && (
        <small>{speaking[0].map(first).join(" and ")} are talking nearby</small>
      )}
      {!!waiting.length && (
        <small>Waiting nearby · {waiting.map(first).join(", ")}</small>
      )}
    </aside>
  );
}
function Chat({ i, close, ai, settings, adrift }) {
  const [messages, setMessages] = useState([]),
    [input, edit] = useState(""),
    [offer, setOffer] = useState(null),
    [waiting, wait] = useState(false),
    [listening, listen] = useState(false),
    [voice, enable] = useState(false);
  const transcript = useRef(),
    field = useRef(),
    mic = useRef(),
    alive = useRef(true),
    mode = useRef(false);
  useEffect(() => {
    alive.current = true;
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
      setOffer(null);
      const { reply, offer, scripted } = await post("chat", { i, message });
      if (!alive.current) return;
      setOffer(offer);
      setMessages((old) => [...old.slice(0, -1), { message, reply, scripted }]);
      // Lips move for about as long as the reply takes to say.
      world.speaking = true;
      const done = () => alive.current && (world.speaking = false);
      if (mode.current && window.speechSynthesis) {
        const u = new SpeechSynthesisUtterance(reply),
          p = folk[i];
        u.pitch = p.child
          ? 1.6
          : ["woman", "girl"].includes(p.gender)
            ? 1.15
            : 0.85;
        u.rate = p.age > 70 ? 0.88 : 1;
        u.onend = u.onerror = done;
        window.speechSynthesis.speak(u);
      } else setTimeout(done, Math.min(9000, 900 + reply.length * 55));
    } catch (e) {
      notify(e.message);
      if (!alive.current) return;
      edit(message);
      setMessages((old) => old.slice(0, -1));
    } finally {
      if (alive.current) {
        wait(false);
        field.current?.focus();
      }
    }
  }
  function record() {
    if (waiting) return;
    if (listening) return mic.current.stop();
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Speech)
      return notify(
        "This browser has no speech recognition. You can type instead.",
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
        notify(
          "The microphone stopped (" + e.error + "). You can type instead.",
        );
    };
    r.start();
    listen(true);
  }
  return (
    <section
      className="panel side chat"
      aria-label={"Talking with " + folk[i].name}
    >
      <header>
        <Face i={i} />
        <div>
          <h2>{folk[i].name}</h2>
          <small>
            {folk[i].tourist ? "Visiting from " + folk[i].from : folk[i].job}
          </small>
        </div>
        <Icon
          label={voice ? "Mute replies" : "Read replies aloud"}
          icon={voice ? Volume2 : VolumeX}
          active={voice}
          click={() => {
            mode.current = !voice;
            enable(!voice);
            window.speechSynthesis?.cancel();
          }}
        />
        <Icon label="End conversation" icon={X} click={close} />
      </header>
      <div className="transcript" ref={transcript} aria-live="polite">
        {!messages.length && (
          <p className="quiet">
            {first(i)} has stopped to talk. Say hello, or ask about their day.
            {world.state.phase2 &&
              " The valley host can read this conversation."}
          </p>
        )}
        {messages.map(({ message, reply, scripted }, j) => (
          <React.Fragment key={j}>
            <p className="mine">{message}</p>
            {reply && (
              <p className="theirs">
                {reply}
                {scripted && (
                  <small style={{ display: "block" }}>Simulation reply</small>
                )}
              </p>
            )}
          </React.Fragment>
        ))}
        {waiting && <p className="quiet">{first(i)} is thinking…</p>}
      </div>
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
          click={record}
        />
        <input
          ref={field}
          autoFocus={innerWidth > 650}
          aria-label={"Message to " + first(i)}
          placeholder={listening ? "Listening…" : "Write to " + first(i)}
          maxLength="600"
          value={input}
          onChange={(e) => edit(e.target.value)}
        />
        <button
          className="icon way"
          disabled={!input.trim() || waiting}
          aria-label="Send"
        >
          <Send size={18} />
        </button>
      </form>
      {world.state.neighborhood?.appointment?.i === i && (
        <Appointment p={world.state.neighborhood.appointment} chat={i} />
      )}
      <footer>
        {world.state.phase2 && messages.length > 0 && (
          <button
            className="link"
            disabled={waiting}
            onClick={async () => {
              if (
                !confirm(
                  "Clear your saved conversation and its memories with " +
                    first(i) +
                    "? This cannot be undone. Your acquaintance and purchases stay.",
                )
              )
                return;
              wait(true);
              try {
                await post("forget", { i, confirm: true });
                setMessages([]);
                setOffer(null);
              } catch (e) {
                notify(e.message);
              } finally {
                wait(false);
              }
            }}
          >
            Clear chat
          </button>
        )}
        {world.state.phase2 ? (
          offer ? (
            <button
              onClick={() => action("invite", { i, offer })}
              disabled={waiting || adrift}
            >
              {world.state.neighborhood?.appointment
                ? "Go to " +
                  place(world.state.neighborhood.appointment.where) +
                  " with "
                : "Set off with "}
              {first(i)}
            </button>
          ) : (
            <small>
              Ask about life in the valley
              {!folk[i].minor && !folk[i].tourist
                ? ", go somewhere together or arrange to meet"
                : ""}
              .
            </small>
          )
        ) : (
          <>
            <button
              onClick={() => action("invite", { i })}
              disabled={waiting || adrift}
            >
              Take a walk
            </button>
            {!folk[i].minor && (
              <button
                onClick={() => action("row", { i })}
                disabled={waiting || adrift}
              >
                Go rowing
              </button>
            )}
          </>
        )}
        {!ai && (
          <button className="link" onClick={settings}>
            Scripted replies
          </button>
        )}
      </footer>
    </section>
  );
}
// What people here call you. Residents remember it, other visitors see it.
function NameField({ s, first, done }) {
  const [name, edit] = useState(s.you?.name ?? ""),
    [error, say] = useState("");
  // The figure changes at once, so you can see who you are becoming.
  const [chosen, choose] = useState(s.look || 0);
  async function save(e) {
    e.preventDefault();
    if (first && !name.trim()) return skip();
    try {
      await post("name", { name });
      if (first) done();
      else notify("People here will call you " + name.trim() + ".");
      say("");
    } catch (e) {
      say(e.message);
    }
  }
  function skip() {
    localStorage.setItem(scope + "agentara-unnamed", "1");
    done();
  }
  return (
    <form className="call-me" onSubmit={save}>
      {first && (
        <fieldset>
          <legend>Choose who to be</legend>
          <Looks
            look={chosen}
            pick={(avatar) => {
              choose(looks.findIndex((l) => l.avatar === avatar));
              action("look", { avatar });
            }}
          />
        </fieldset>
      )}
      <label className="field">
        What should people call you?
        <input
          value={name}
          maxLength="24"
          autoComplete="given-name"
          onChange={(e) => edit(e.target.value)}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        <button className="way" type="submit">
          {first ? "Walk in" : "Save name"}
        </button>
        {first && (
          <button type="button" onClick={skip}>
            Skip
          </button>
        )}
      </div>
    </form>
  );
}
function News({ s, i, count = 40 }) {
  const list = i == null ? s.events : s.people[i].log;
  return (
    <ol className="news">
      {list.slice(0, count).map(({ text, i: id, t }, j) => (
        <li key={j}>
          <time>
            {day(t) !== day(s.time) ? "Day " + day(t) + ", " : ""}
            {clock(t)}
          </time>
          <span>
            {i == null && id == null ? (
              text
            ) : i == null ? (
              <>
                <button className="link" onClick={() => world.open(id)}>
                  {first(id)}
                </button>{" "}
                {text.charAt(0).toLowerCase() + text.slice(1)}
              </>
            ) : (
              text
            )}
          </span>
        </li>
      ))}
    </ol>
  );
}
const Person = ({ i, note, s }) => (
  <button className="row" onClick={() => world.open(i)}>
    <Face i={i} />
    <span>
      <b>{folk[i].name}</b>
      <small>{note ?? s.people[i].status}</small>
    </span>
    <em>{folk[i].age}</em>
  </button>
);
function Resident({ s, i, following, follow, talk, back }) {
  const p = s.people[i],
    q = folk[i],
    [all, more] = useState(false);
  const known = s.known?.[i];
  return (
    <section className="panel side" aria-label={q.name}>
      <header className="tall">
        <Icon label="Back" icon={ChevronLeft} click={back} />
        <Icon label="Close" icon={X} click={() => world.open(null)} />
      </header>
      <div className="who">
        <Face i={i} size="big" />
        <div>
          <h2>{q.name}</h2>
          <p>
            {q.age}, {q.job.charAt(0).toLowerCase() + q.job.slice(1)}
            {q.tourist && " from " + q.from}
          </p>
          <p className="now">{p.status}</p>
        </div>
      </div>
      <div className="actions">
        <button
          className="way"
          disabled={!reachable(p)}
          onClick={() => talk(i)}
        >
          Talk to {first(i)}
        </button>
        <button
          aria-pressed={following}
          disabled={p.room === "away"}
          onClick={follow}
        >
          {following ? "Stop following" : "Follow"}
        </button>
      </div>
      <div className="scroll">
        <p className="story">{q.story}</p>
        <dl>
          <dt>Wants to</dt>
          <dd>{q.goal.charAt(0).toLowerCase() + q.goal.slice(1)}</dd>
          <dt>Mood</dt>
          <dd>{q.mood.toLowerCase()}</dd>
          <dt>Speaks</dt>
          <dd>{q.voice.charAt(0).toLowerCase() + q.voice.slice(1)}</dd>
          {q.work && (
            <>
              <dt>{q.minor ? "School" : "Works at"}</dt>
              <dd>
                <button
                  className="link"
                  onClick={() => world.visitDoor(q.work)}
                >
                  {place(q.work)}
                </button>
              </dd>
            </>
          )}
          {!q.tourist ? (
            <>
              <dt>Lives at</dt>
              <dd>
                <button
                  className="link"
                  onClick={() => world.visitDoor(q.home)}
                >
                  {place(q.home)}
                </button>
              </dd>
            </>
          ) : (
            p.until && (
              <>
                {(p.lodge || q.home) !== "pier" && (
                  <>
                    <dt>Sleeps at</dt>
                    <dd>
                      <button
                        className="link"
                        onClick={() => world.visitDoor(p.lodge || q.home)}
                      >
                        {place(p.lodge || q.home)}
                      </button>
                    </dd>
                  </>
                )}
                <dt>Leaves</dt>
                <dd>
                  {day(p.until) !== day(s.time) && "day " + day(p.until) + ", "}
                  {clock(p.until)} ferry
                </dd>
              </>
            )
          )}
          {s.wallets[i] != null && (
            <>
              <dt>Carries</dt>
              <dd>{money(s.wallets[i])}</dd>
            </>
          )}
          {known > 0 && (
            <>
              <dt>You two</dt>
              <dd>
                have talked {known} {known === 1 ? "time" : "times"}
              </dd>
            </>
          )}
          {!q.tourist && (
            <>
              <dt>Birthday</dt>
              <dd>{birthdayText(i, s.time)}</dd>
            </>
          )}
        </dl>
        {q.family.length > 0 && (
          <>
            <h3>{q.tourist ? "Traveling with" : "At home"}</h3>
            {q.family.map((j) => (
              <Person key={j} i={j} s={s} />
            ))}
          </>
        )}
        {q.ties.length > 0 && (
          <>
            <h3>People who matter</h3>
            {q.ties.map(({ i: j, note }) => (
              <Person key={j} i={j} note={note} s={s} />
            ))}
          </>
        )}
        {p.log.length > 0 && (
          <>
            <h3>{s.published ? "In the news" : "Lately"}</h3>
            <News s={s} i={i} count={all ? 40 : 5} />
          </>
        )}
        {p.log.length > 5 && (
          <button className="link" onClick={() => more(!all)}>
            {all ? "Show less" : "Show more"}
          </button>
        )}
      </div>
    </section>
  );
}
const birthdayText = (i, t) => {
  const left = (birthdate(i) - dateOf(t) + 28) % 28;
  return left === 0
    ? "today"
    : left === 1
      ? "tomorrow"
      : "in " + left + " days, " + dayName(t + left * 1440);
};
const plural = (n, one, many) => n + " " + (n === 1 ? one : many);
function Timetable({ s }) {
  const f = ferryAt(s.time),
    aboard = s.people.filter((p) => p.room === "ferry").length,
    riders = plural(aboard, "visitor", "visitors") + " aboard";
  return (
    <>
      <h3>Lake ferry</h3>
      <p>
        {f.leg === "in"
          ? `Docks at ${clock(f.arrive)}, ${riders}.`
          : f.leg === "here"
            ? `At the pier until ${clock(f.leave)}.`
            : f.leg === "out"
              ? `On its way back over, ${riders}.`
              : `Next boat docks at ${clock(nextBoat(s.time))}.`}
      </p>
      <table className="times">
        <thead>
          <tr>
            <th scope="col">Arrives</th>
            <th scope="col">Leaves</th>
          </tr>
        </thead>
        <tbody>
          {boats.map((b) => (
            <tr key={b.arrive}>
              <td>{clock(b.arrive)}</td>
              <td>{clock(b.leave)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <button
        className="link"
        onClick={() => world.goto([ferryAt(s.time).x, ferryAt(s.time).z], 48)}
      >
        Look at the ferry
      </button>
    </>
  );
}
// What the visitor has caught so far, biggest of each kind.
function Catches({ list }) {
  const kinds = [...new Set(list.map((c) => c.kind))];
  return (
    <>
      <h3>Your catches</h3>
      {!list.length ? (
        <p>
          Nothing yet. Walk to the end of the pier and cast a line. Dawn and
          dusk are best.
        </p>
      ) : (
        <table className="times">
          <thead>
            <tr>
              <th scope="col">Fish</th>
              <th scope="col">Biggest</th>
              <th scope="col">Caught</th>
            </tr>
          </thead>
          <tbody>
            {kinds.map((k) => {
              const all = list.filter((c) => c.kind === k);
              return (
                <tr key={k}>
                  <td>{k.replace(/^\w/, (c) => c.toUpperCase())}</td>
                  <td>{Math.max(...all.map((c) => c.cm))} cm</td>
                  <td>{all.length}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </>
  );
}
function Place({ s, k, inside, back, look, walk, buy, near }) {
  const p = places[k],
    here = about(s).flatMap(([q, i]) =>
      (rooms[k] ? q.room === k : !q.room && distance(q.pos, spots[k]) < 14)
        ? [i]
        : [],
    ),
    item = k === "coffee" ? { item: "Latte", price: 450 } : products[k],
    stock =
      k === "coffee"
        ? Math.min(s.cafe.milk, s.cafe.beans)
        : s.vendors?.[k]?.remaining,
    pass = s.vendors?.[k]?.expires > s.time;
  return (
    <section className="panel side" aria-label={p.title}>
      <header className="tall">
        <Icon label="Back" icon={ChevronLeft} click={back} />
        <Icon label="Close" icon={X} click={() => world.open(null)} />
      </header>
      <h2>{p.title}</h2>
      <p className="story">{p.about}</p>
      {isCheckpoint(k) && (
        <p className="quiet">
          {elevation(k)} m above the lake
          {s.stamps?.[k] != null &&
            `. Stamped on day ${day(s.stamps[k])} at ${clock(s.stamps[k])}`}
        </p>
      )}
      <div className="actions">
        {rooms[k] && world.displayRoom !== k && !inside && (
          <button className="way" onClick={() => look(k)}>
            Look inside
          </button>
        )}
        <button
          className={inside && !near ? "way" : ""}
          onClick={() => walk(k)}
        >
          Walk here
        </button>
      </div>
      <div className="scroll">
        {k === "pier" && <Timetable s={s} />}
        {k === "jetty" && <Catches list={s.catches || []} />}
        {item && (
          <div className="offer">
            <span>
              <b>{item.item}</b>
              <small>
                {money(item.price)}
                {stock != null && ", " + stock + " left today"}
                {pass &&
                  (k === "stables"
                    ? ", yours until " + clock(s.vendors[k].expires)
                    : ", your pass is valid")}
              </small>
            </span>
            {!(pass && k === "stables") && (
              <button disabled={!near} onClick={() => buy(k)}>
                {k === "stables" ? "Rent" : pass ? "Check in" : "Buy"}
              </button>
            )}
            {!near && (
              <small>
                {k === "stables"
                  ? "Go to the stables to rent."
                  : "Go to the counter to buy."}{" "}
                You have {money(s.wallets[visitorId])}.
              </small>
            )}
          </div>
        )}
        <h3>
          {here.length
            ? rooms[k]
              ? "Inside now"
              : "Here now"
            : "Nobody is here right now"}
        </h3>
        {here.map((i) => (
          <Person key={i} i={i} s={s} />
        ))}
      </div>
    </section>
  );
}
// A thumb pad for walking on touch screens.
function Stick() {
  const [at, move] = useState([0, 0]);
  const set = (e) => {
    const r = e.currentTarget.getBoundingClientRect(),
      x = (e.clientX - r.left - r.width / 2) / (r.width / 2),
      y = (e.clientY - r.top - r.height / 2) / (r.height / 2),
      l = Math.max(1, Math.hypot(x, y));
    world.stick = [x / l, y / l];
    move(world.stick);
  };
  const end = () => {
    world.stick = null;
    move([0, 0]);
  };
  useEffect(() => () => (world.stick = null), []);
  return (
    <div
      className="stick"
      aria-hidden="true"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        set(e);
      }}
      onPointerMove={(e) => e.buttons && set(e)}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <i style={{ transform: `translate(${at[0] * 34}px,${at[1] * 34}px)` }} />
    </div>
  );
}
const karim = folk.findIndex((p) => p?.name === "Karim Haddad");
const moves = new Set([
  "w",
  "a",
  "s",
  "d",
  "q",
  "e",
  "shift",
  "arrowup",
  "arrowdown",
  "arrowleft",
  "arrowright",
  "=",
  "-",
]);
// Plus and minus are the same keys with and without Shift.
const plain = { "+": "=", _: "-" };
function App() {
  const [, render] = useState(0),
    [trail, go] = useState(() =>
      scope && window.location.hash === "#host" ? ["Valleys"] : [],
    ),
    [notice, setNotice] = useState(""),
    [connected, online] = useState(true),
    [pack, setPack] = useState(false),
    [shelfOpen, setShelf] = useState(false),
    [query, search] = useState(""),
    [token, tokenEdit] = useState(""),
    [asking, ask] = useState(false),
    [mapOpen, showMap] = useState(innerWidth > 760);
  world.ask = ask;
  const [knock, knocked] = useState(null);
  // `trail` is the stack of open cards, so Back always means something.
  const top = trail.at(-1) ?? null,
    panel = typeof top === "string" && !places[top] ? top : null,
    spot = typeof top === "string" && places[top] ? top : null,
    id = typeof top === "number" ? top : null;
  const refresh = () => render((n) => n + 1);
  world.notice = setNotice;
  world.changed = refresh;
  useEffect(() => {
    album.load();
    if (scope && window.location.hash === "#host")
      window.history.replaceState(null, "", valley);
    const stream = new EventSource(valley + "stream?tab=" + tab);
    stream.addEventListener("sleep", () => {
      stream.close();
      window.location.replace("/?rest");
    });
    stream.addEventListener("expired", () => {
      stream.close();
      sessionExpired();
    });
    stream.addEventListener("full", () => {
      setNotice(
        "The valley is full just now. You will be let in as soon as there is room.",
      );
    });
    stream.addEventListener("rebirth", () => window.location.reload());
    let hush;
    stream.addEventListener("lines", (e) => {
      const line = receive(world, JSON.parse(e.data));
      if (line) {
        knocked(line);
        clearTimeout(hush);
        hush = setTimeout(() => knocked(null), 9000);
      }
      refresh();
    });
    stream.onmessage = (e) => {
      const chat = world.state?.chat,
        near = world.state?.walkingTo,
        before = world.state?.stamps || {},
        placed = world.state?.race?.me?.place,
        known = !!world.state;
      world.sync(JSON.parse(e.data));
      const fresh = Object.keys(world.state?.stamps || {}).find(
        (k) => before[k] == null,
      );
      if (known && fresh)
        notify(
          fresh === "summit"
            ? "You made it. Heron Peak, " +
                elevation(fresh) +
                " meters above the lake."
            : "Stamp collected: " +
                place(fresh) +
                ", " +
                elevation(fresh) +
                " m",
        );
      const mine = world.state?.race?.me?.place;
      if (known && mine && !placed)
        notify(
          mine === 1
            ? "You won the boat race! The cup is yours."
            : `Across the line in place ${mine} of ${crew + 1}.`,
        );
      online(true);
      if (
        world.state &&
        (world.state.chat !== chat || world.state.walkingTo !== near)
      )
        refresh();
    };
    stream.onerror = () => online(false);
    const timer = setInterval(refresh, 250);
    // Nobody watching costs nothing: a hidden or forgotten page says so.
    let active = true,
      touched = performance.now();
    const report = (on) => {
      if (on === active) return;
      active = on;
      world.resting = !on && !document.hidden;
      refresh();
      post("presence", { tab, active: on }).catch(() => (active = !on));
    };
    const pulse = signalActivity(() => post("activity", { tab }));
    const seen = () => {
      pulse();
      touched = performance.now();
      report(!document.hidden);
    };
    const turned = () =>
      document.hidden ? report(false) : (seen(), world.keys?.clear());
    const forgotten = setInterval(() => {
      if (performance.now() - touched > idleAfter) report(false);
    }, 5000);
    // A new connection counts as looking until told otherwise.
    stream.onopen = () => {
      active = true;
      if (document.hidden || performance.now() - touched > idleAfter)
        report(false);
      else if (world.state == null) pulse();
    };
    document.addEventListener("visibilitychange", turned);
    for (const n of ["pointermove", "pointerdown", "keydown", "wheel"])
      addEventListener(n, seen, { passive: true });
    const typing = (e) => e.target.matches?.("input,textarea,select");
    function key(e) {
      const typed = e.key.toLowerCase(),
        k = plain[typed] ?? typed;
      if (world.quiet) {
        // Whatever you press only brings you back.
        if (e.type === "keydown") {
          e.preventDefault();
          world.endQuiet();
        }
        return world.keys.delete(k);
      }
      if (e.type === "keyup") return world.keys.delete(k);
      if (k === "escape") return world.dismiss();
      if (typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      const walking = world.state?.inside;
      if (walking && world.state.playing && k !== "m") {
        const n = keyFor(k);
        if (n != null) {
          if (!e.repeat) strike(world, world.state.playing, n);
          return;
        }
      }
      if (walking && !e.repeat) {
        if (k === "p") world.toggleFinder();
        if (world.finder && k === " ") {
          e.preventDefault();
          return world.shoot();
        }
        if (k === (world.scope?.sky ? "c" : "t") && world.scope)
          return world.stepBack();
        if (world.option?.(k)) return k === " " && e.preventDefault();
        if (k === "h") return world.restart();
        if (k === "v") world.toggleEye();
        if (k === "f") world.useDoor();
        if (k === "c") world.rest();
        if (k === "e") return world.interact();
      }
      if (moves.has(k) || (k === " " && world.goggles)) {
        if (k.startsWith("arrow") || k === " ") e.preventDefault();
        world.keys.add(k);
      }
    }
    const blur = () => world.keys.clear();
    // Resting or out on the water, the controls slip away until you stir.
    let stirred = performance.now();
    const stir = (e) => {
      if (e.type === "keydown" && moves.has(e.key.toLowerCase())) return;
      if (e.type === "pointermove" && (e.buttons || e.pointerType === "touch"))
        return;
      stirred = performance.now();
      if (world.calm) quiet();
    };
    const quiet = () => {
      const s = world.state,
        me = s?.people[visitorId],
        still =
          s?.inside &&
          s.chat == null &&
          ((me.at && me.room !== "ferry") ||
            me.pose === "fish" ||
            me.pose === "float" ||
            // With somewhere to step off, the button for it stays in sight.
            (me.room === "lake" && !landfall(me.pos)) ||
            (me.room === "ferry" &&
              !["here", "there"].includes(ferryAt(s.time).leg)) ||
            me.room === "cable" ||
            s.easel) &&
          // Something on the line is worth waking up for.
          (!s.fishing || s.fishing.state === "wait") &&
          // Nor does a marshmallow look after itself.
          !s.toast &&
          // Nor a loaf, and an instrument wants its keys.
          !s.playing &&
          !s.bake &&
          !s.reading &&
          !world.breathing &&
          !world.scope &&
          !world.finder &&
          !document.querySelector(".side");
      world.calm =
        world.quiet || (!!still && performance.now() - stirred > 6000);
      document.body.classList.toggle("calm", world.calm);
    };
    // Any touch ends the drifting view, and does nothing else.
    const wakeUp = (e) => {
      if (!world.quiet) return;
      e.stopPropagation();
      e.preventDefault();
      world.endQuiet();
    };
    addEventListener("pointerdown", wakeUp, true);
    addEventListener("wheel", wakeUp, { capture: true, passive: false });
    const watch = setInterval(quiet, 200),
      stirs = ["pointermove", "pointerdown", "keydown", "wheel"];
    for (const n of stirs) addEventListener(n, stir, { passive: true });
    for (const n of ["pointerdown", "keydown"]) addEventListener(n, wake);
    addEventListener("keydown", key);
    addEventListener("keyup", key);
    addEventListener("blur", blur);
    addEventListener("focusin", (e) => typing(e) && blur());
    return () => {
      stream.close();
      clearInterval(timer);
      clearInterval(forgotten);
      document.removeEventListener("visibilitychange", turned);
      for (const n of ["pointermove", "pointerdown", "keydown", "wheel"])
        removeEventListener(n, seen);
      clearInterval(watch);
      removeEventListener("pointerdown", wakeUp, true);
      removeEventListener("wheel", wakeUp, { capture: true });

      for (const n of stirs) removeEventListener(n, stir);
      for (const n of ["pointerdown", "keydown"]) removeEventListener(n, wake);

      removeEventListener("keydown", key);
      removeEventListener("keyup", key);
      removeEventListener("blur", blur);
    };
  }, []);
  // The open card covers this much of the view.
  const covered = trail.length || shelfOpen || world.state?.chat != null;
  world.inset = !covered
    ? [0, 0]
    : innerWidth > 760
      ? [179, 0]
      : [0, Math.round(innerHeight * 0.25)];
  const s = world.state;
  if (!s)
    return connected ? null : (
      <div className="toast">Waiting for the town server…</div>
    );
  // Alone, time is yours to set. In company it belongs to everyone.
  const company = s.published || s.together,
    // The visitor whose conversation is open, or everyone.
    talking = top?.talk ?? null;
  const inside = s.inside,
    chat = s.chat,
    vis = s.people[visitorId],
    room = world.displayRoom,
    follow = world.follow,
    door = doorNear(vis);
  const nearest = folk
    .flatMap((q, i) => (q ? [i] : []))
    .filter((i) => nearPerson(vis, s.people[i]))
    .sort(
      (a, b) =>
        distance(s.people[a].pos, vis.pos) - distance(s.people[b].pos, vis.pos),
    )[0];
  // Another visitor close enough to talk to.
  const fellow = inside ? beside(s, (p) => nearPerson(vis, p)) : null;
  const vendor = ["coffee", ...Object.keys(products)].find(
    (k) => vis.room === k && counter(vis, k),
  );
  // What the water and the furniture offer from here.
  const resting = !!vis.at,
    onLake = vis.room === "lake",
    aboard = vis.room === "ferry",
    swimming = vis.room === "swim",
    aloft = vis.room === "balloon",
    hanging = vis.room === "cable",
    climbing = vis.room === "ferrata" && s.ferrata,
    canyoning = vis.room === "canyon" && s.canyon,
    caving = vis.room === "cave" && !vis.at,
    // Open because you said so, or because it is raining.
    sheltered =
      s.brolly ??
      (weatherAt(s.time, s.sky).rain > 0.12 &&
        !weatherAt(s.time, s.sky).snowing &&
        s.outfit !== "rain"),
    adrift = onLake || aboard || swimming || aloft || hanging || roped(vis),
    ferry = ferryAt(s.time),
    seat =
      inside &&
      !resting &&
      !onLake &&
      !swimming &&
      !aloft &&
      !hanging &&
      !roped(vis)
        ? seatNear(s, vis)
        : null,
    dry = !vis.room && !resting,
    canBoard = inside && dry && alongside(ferry, vis.pos),
    boat =
      inside && !canBoard && (dry || (swimming && !world.goggles))
        ? boatNear(s, vis.pos)
        : -1,
    canLand =
      inside && (onLake || (swimming && !world.goggles)) && !!landfall(vis.pos),
    catching = inside && !vis.room ? s.fishing : null,
    canCast = inside && !vis.room && !catching && boat < 0 && !!castFrom(vis),
    canLeave = aboard && ["here", "there"].includes(ferry.leg);
  const riding = inside && (s.riding || s.biking) && !vis.room,
    rental = s.vendors?.stables?.expires,
    // What lies just ahead, if the horse will not have it.
    refusal =
      riding && s.riding
        ? balk(
            [
              vis.pos[0] + Math.sin(vis.angle) * 0.5,
              vis.pos[1] + Math.cos(vis.angle) * 0.5,
            ],
            0.15,
          )
        : null;
  // The basket, the next cabin, the bicycle.
  const basket = inside && dry && !riding && byBalloon(s, vis),
    station = inside && dry && !riding ? cabinHere(s, vis) : null,
    sailing = onLake && fleet[vis.craft]?.kind === "sailboat",
    below = aloft ? balloonAt(s) : null,
    canDescend = aloft && s.balloon.state === "fly",
    // The cable, the canyon and the ladder, whichever is nearest first.
    ways =
      !inside || riding
        ? []
        : [
            ferrataNear(vis) && [
              "ferrata",
              ferrataNear(vis) === "foot"
                ? "Clip on and climb the via ferrata"
                : "Clip on and climb down the via ferrata",
              distance(vis.pos, ferrataNear(vis) === "foot" ? foot : summit),
            ],
            canyonNear(vis) && [
              "canyon",
              canyonNear(vis) === "foot"
                ? "Go up with the guide and canyon down"
                : "Rope up and canyon down",
              distance(vis.pos, canyonNear(vis) === "foot" ? meeting : brink),
            ],
            ladderNear(vis) && ["ladder", "Climb the ladder to daylight", 0],
            hatchNear(vis) && ["ladder", "Climb down into the cave", 0],
          ]
            .filter(Boolean)
            .sort((a, b) => a[2] - b[2]),
    stage = canyoning && stages[canyoning.i],
    leap =
      stage && !canyoning.go
        ? [
            "drop",
            {
              rope: `Abseil ${Math.round(stage.tall)} m beside the falls`,
              zip: `Ride the zip line, ${Math.round(stage.tall)} m down`,
              slide: "Slide down the rock",
              jump: `Jump, ${Math.round(stage.tall)} m`,
            }[stage.way],
          ]
        : null;
  const move =
    s.sled || s.playing
      ? null
      : riding
        ? s.biking
          ? ["park", "Get off the bicycle"]
          : ["dismount", "Get down"]
        : canDescend
          ? ["descend", "Come down"]
          : roped(vis)
            ? leap
            : ways[0]
              ? ways[0]
              : basket && flyable(s.time, s.sky)
                ? ["balloon", "Climb into the balloon"]
                : station?.cabin != null
                  ? ["cable", "Step into the cabin"]
                  : inside && bikeNear(s, vis)
                    ? ["cycle", "Take the bicycle"]
                    : inside &&
                        dry &&
                        !hired(s) &&
                        (counter(vis, "stables") || horseNear(s, vis))
                      ? [
                          "hire",
                          "Rent a horse for a day, " +
                            money(products.stables.price),
                        ]
                      : inside && horseNear(s, vis)
                        ? ["mount", "Ride the horse"]
                        : catching
                          ? catching.state === "wait"
                            ? ["reel", "Reel in"]
                            : catching.state === "bite"
                              ? ["reel", "Something’s biting. Pull!"]
                              : ["cast", "Let it go and cast again"]
                          : canBoard
                            ? ["board", "Board the ferry"]
                            : canLeave
                              ? [
                                  "disembark",
                                  ferry.leg === "here"
                                    ? "Go ashore"
                                    : "Step ashore",
                                ]
                              : boat >= 0
                                ? [
                                    "launch",
                                    swimming
                                      ? "Climb into the " + fleet[boat].kind
                                      : "Take the " + fleet[boat].kind + " out",
                                  ]
                                : canLand
                                  ? swimming
                                    ? ["ashore", "Climb out"]
                                    : ["land", "Step ashore"]
                                  : canCast
                                    ? ["cast", "Cast a line"]
                                    : null;
  // Everything else to do from here, each with a key of its own.
  const lens = inside && (world.finder || world.scope),
    byFire =
      resting &&
      !vis.room &&
      distance(vis.at, [campfire.x, campfire.z]) < 3.4 &&
      lit(s.time % 1440) &&
      !wetOut(s.time, s.sky),
    bed =
      vis.pose === "sleep" &&
      (["mycabin", "hut"].includes(vis.room) || camping(vis)) &&
      (s.time % 1440 < 400 || s.time % 1440 >= 1140),
    dogClose = inside && !vis.room && world.dogNear(),
    race = s.race,
    bell = 900 - (s.time % 1440),
    dive = inside && dry && !catching && plunge(vis),
    paddle = inside && dry && !dive && !catching && wade(vis);
  const patch = inside && !s.sled && forageNear(s, vis),
    porch = inside && onPorch(vis),
    instrument = inside && !s.playing && !s.toast && instrumentNear(vis),
    stillness = inside && breathingSpot(vis),
    party = eventAt(s.time, "birthday") || eventAt(s.time, "supper"),
    show =
      vis.room === "cinema"
        ? eventAt(s.time, "film")
        : !vis.room &&
          distance(vis.pos, [bandstand.x, bandstand.z]) < 22 &&
          eventAt(s.time, "concert"),
    bake = s.bake,
    oven =
      vis.room === "bakery" &&
      s.people[karim].room === "bakery" &&
      distance(vis.pos, [-1, -1.2]) < 2.6,
    deepEnough = swimming && deepAt(vis.pos) > 1.3;
  // Coming up a beach, or out of the water, ends a dive.
  if (world.goggles && !deepEnough) world.goggles = false;
  const diving = swimming && world.goggles;
  const pitch = pack && inside && dry && !riding ? tentSpot(s, vis) : null,
    shelf = vis.room === "library" && !resting && (vis.pos[1] < 0 || !s.book);
  if (shelfOpen && vis.room !== "library") setShelf(false);
  const options =
    !inside || s.sled || s.playing || world.breathing
      ? []
      : [
          patch && [
            "x",
            "Pick the " + findOf(patch.kind).name.toLowerCase(),
            () => {
              world.pick_(patch.id);
              cue("pick", ...patch.at);
              if (!s.pressed?.[patch.kind])
                notify(
                  "Pressed into your album: " +
                    findOf(patch.kind).name.toLowerCase(),
                );
              action("forage");
            },
          ],
          !riding &&
            atSled(vis) &&
            frozen(s.time, s.sky) && [
              "x",
              "Sled down the hill",
              () => pastime("sled"),
            ],
          dry &&
            !riding &&
            !catching &&
            snowSpot(s, vis) && [
              "n",
              "Build a snowman",
              () => action("snowman"),
            ],
          aloft && [
            " ",
            s.balloon.heat > 0.85
              ? "The air is hot enough"
              : "Light the burner",
            () => action("burn"),
          ],
          s.biking &&
            riding && [
              "x",
              "Ring the bell",
              () => cue("bikebell", vis.pos[0], vis.pos[1]),
            ],
          diving &&
            bellNear(vis) && ["x", "Ring the old bell", () => action("toll")],
          inside &&
            tentNear(s, vis) && [
              "c",
              "Lie down in the tent",
              () => pastime("crawl"),
            ],
          inside &&
            tentNear(s, vis) && [
              "u",
              "Pack up the tent",
              () => action("strike"),
            ],
          shelf && [
            "r",
            "Borrow a book",
            () => (close(), setShelf(!shelfOpen)),
          ],
          s.easel && [
            "o",
            s.easel.t < painting ? "Stop painting" : "Take it home",
            () => action("pack"),
          ],
          porch && !s.tea && ["t", "Put the kettle on", () => action("tea")],
          instrument && [
            "m",
            "Play the " + instrument,
            () => (close(), action("play")),
          ],
          stillness && [
            "b",
            "Breathe with the " + (stillness === "summit" ? "wind" : "waves"),
            () => {
              close();
              action("breathe");
              world.breathing = stillness;
              refresh();
            },
          ],
          deepEnough &&
            vis.pose !== "float" && [
              "z",
              diving ? "Come up" : "Scuba dive",
              () => {
                world.goggles = !world.goggles;
                refresh();
              },
            ],
          party &&
            resting &&
            vis.target === "supper" &&
            s.fed !== Math.floor(s.time / 1440) && [
              "x",
              party.key === "supper" ? "Fill your plate" : "Have some cake",
              () => {
                cue("sip", vis.pos[0], vis.pos[1]);
                notify(
                  party.key === "supper"
                    ? "Pumpkin, bread and cider. Then more bread."
                    : "Two layers, with berries from the hill.",
                );
                action("cake");
              },
            ],
          show &&
            resting && [
              "k",
              "Clap",
              () => cue("clap", vis.pos[0], vis.pos[1], 0.7),
            ],
          catching?.state === "landed" &&
            !catching.kept &&
            catching.fish.kind !== "Gustav" &&
            (s.basket?.length || 0) < 5 && [
              "k",
              "Keep it for supper",
              () => action("keep"),
            ],
          !s.toast &&
            byFire &&
            s.basket?.length > 0 && [
              "r",
              "Grill your " + s.basket[0].kind,
              () => action("grill"),
            ],
          canyoning &&
            !canyoning.go && [
              "x",
              canyoning.i ? "Climb out here" : "Not today",
              () => pastime("bail"),
            ],
          climbing &&
            !climbing.lower && [
              "x",
              "Be lowered back down",
              () => action("lower"),
            ],
          !roped(vis) &&
            ways[1] && ["x", ways[1][1], () => pastime(ways[1][0])],
          vis.room === "cave" && [
            "t",
            s.torch ? "Switch off the torch" : "Switch on the torch",
            () => action("torch"),
          ],
          vis.room === "cave" &&
            ((vis.pos[0] - pond.x) / (pond.w / 2 + 1.3)) ** 2 +
              ((vis.pos[1] - pond.z) / (pond.d / 2 + 1.3)) ** 2 <
              1 &&
            !resting && [
              "x",
              "Trail your hand in the water",
              () => world.skim(),
            ],
          oven && !bake && ["b", "Bake with Karim", () => action("bake")],
          bake?.step === "knead" && [
            "b",
            `Knead the dough, ${bake.n} of ${kneads}`,
            () => action("bake"),
          ],
          ...(bake?.step === "shape"
            ? shapes.map((shape, n) => [
                String(n + 1),
                "Shape a " + shape,
                () => action("bake", { shape }),
              ])
            : []),
          bake?.step === "oven" && [
            "b",
            {
              pale: "Take it out, still pale",
              golden: "Take it out, golden",
              dark: "Take it out, dark and crusty",
              burnt: "Take it out, it’s smoking",
            }[crust(bake.t)],
            () => action("bake"),
          ],
          swimming &&
            !diving &&
            (vis.pose === "float" || deepAt(vis.pos) > 0.45) && [
              "x",
              vis.pose === "float" ? "Swim again" : "Float on your back",
              () => pastime("float"),
            ],
          canLeave &&
            ferry.leg === "there" && [
              "x",
              "Take the launch back to town",
              () => (
                close(),
                world.halt(),
                action("disembark", { town: true }).then(() =>
                  setTimeout(() => (world.settle(), refresh()), 90),
                )
              ),
            ],
          swimming &&
            boat >= 0 &&
            canLand && ["o", "Climb out", () => pastime("ashore")],
          dive && ["x", "Jump in", () => pastime("dive")],
          paddle && ["x", "Wade in", () => pastime("wade")],
          s.toast?.fish
            ? crisp(s.toast.t) !== "raw" && [
                "t",
                {
                  done: "Eat it, done to a turn",
                  crisp: "Eat it, the skin is crisp",
                  burnt: "Give it to the gulls",
                }[crisp(s.toast.t)],
                () => action("eat"),
              ]
            : s.toast
              ? [
                  "t",
                  s.toast.t < 7
                    ? "Eat it now, barely warm"
                    : s.toast.t < 14
                      ? "Eat it, golden all over"
                      : s.toast.t < 20
                        ? "Eat it, it’s getting dark"
                        : "Blow it out and eat it",
                  () => action("eat"),
                ]
              : byFire && ["t", "Toast a marshmallow", () => action("toast")],
          vis.room === "sauna" && [
            "t",
            "Pour water on the stones",
            () => action("ladle"),
          ],
          bed && [
            "t",
            "Sleep until morning",
            () => action("sleep").then(() => camping(vis) && world.toSunrise()),
          ],
          world.nearScope() && [
            "t",
            "Look through the telescope",
            () => (close(), world.lookThrough()),
          ],
          eventAt(s.time, "lanterns") &&
            !resting &&
            !aboard &&
            (adrift || castFrom(vis) || paddle) && [
              "l",
              "Set a lantern on the water",
              () => action("lantern"),
            ],
          onLake &&
            race &&
            !race.me &&
            bell > -4 &&
            distance(vis.pos, course.start) <= 26 && [
              "r",
              "Line up for the race",
              () => action("enlist"),
            ],
          dogClose &&
            !s.dog?.with && [
              "g",
              "Take Biscuit along",
              () => action("dog", { with: true }),
            ],
          resting &&
            s.book &&
            vis.pose !== "table" && [
              "r",
              "Read “" + books[s.book].title + "”",
              () => (close(), action("read")),
            ],
          inside &&
            (dry || caving) &&
            !riding &&
            !catching &&
            !s.easel &&
            !s.toast && [
              "q",
              pack ? "Close your backpack" : "Open your backpack",
              () => setPack(!pack),
            ],
          ...(pack &&
          inside &&
          (dry || caving) &&
          !riding &&
          !catching &&
          !s.easel
            ? [
                !caving && [
                  "4",
                  s.torch ? "Put the torch away" : "Take out the torch",
                  () => action("torch"),
                ],
                !caving && [
                  "5",
                  sheltered ? "Close the umbrella" : "Open the umbrella",
                  () => action("umbrella", { open: !sheltered }),
                ],
                [
                  "6",
                  s.helmet ? "Take off the helmet" : "Put on the safety helmet",
                  () => action("helmet"),
                ],
                !s.tent &&
                  pitch && [
                    "1",
                    "Pitch the tent",
                    () => (setPack(false), action("camp")),
                  ],
                canPaint(s, vis) && [
                  "2",
                  "Set up the easel",
                  () => {
                    setPack(false);
                    close();
                    // You paint what you are looking at.
                    action("easel", { angle: world.heading() + Math.PI });
                  },
                ],
                canGaze(s, vis) && [
                  "3",
                  "Lie back and look at the stars",
                  () => {
                    setPack(false);
                    close();
                    action("gaze").then(() =>
                      setTimeout(() => world.lieBack(), 120),
                    );
                  },
                ],
              ]
            : []),
        ]
          .filter(Boolean)
          // One thing to a key: whatever comes first.
          .filter((o, i, all) => all.findIndex((q) => q[0] === o[0]) === i);
  world.option = (k) => {
    if (chat != null || lens) return false;
    if (s.reading) {
      if (k === "r" || k === "c") action("shut");
      return true;
    }
    if (s.playing && k === "m") return (action("rest"), true);
    if (world.breathing) {
      if (k === "b") world.exhale();
      return true;
    }
    if (k === "g" && s.dog?.with) {
      action("dog", { with: false });
      notify("Biscuit trots off home.");
      return true;
    }
    const o = options.find((o) => o[0] === k);
    o?.[2]();
    return !!o;
  };
  world.exhale = () => {
    world.breathing = null;
    refresh();
  };
  world.stepBack = () => {
    if (world.scope?.sky) action("stand");
    world.scope = null;
    refresh();
  };
  world.traced = (k) => {
    if (s.traced?.[k] == null) action("trace", { key: k });
  };
  world.discovered = (name) => notify("You have found " + name);
  world.painted = (id, url) => {
    if (world.kept === id) return;
    world.kept = id;
    album.add({ id, url, seen: [], t: Math.floor(s.time), painting: true });
    notify("Your watercolor is dry. It will hang in your cabin.");
  };
  world.toggleFinder = () => {
    if (chat != null || world.scope || s.playing || world.breathing) return;
    if (!world.finder) close();
    world.finder = world.finder
      ? null
      : { fov: innerWidth < innerHeight ? 62 : 48 };
    refresh();
  };
  world.shoot = async () => {
    const { url, seen } = world.capture(),
      fresh = seen.filter((k) => s.found?.[k] == null);
    document.body.classList.remove("flash");
    void document.body.offsetWidth;
    document.body.classList.add("flash");
    album.add({ id: Date.now(), url, seen, t: Math.floor(s.time) });
    await action("photo", { seen });
    notify(
      fresh.length
        ? "New in your album: " +
            new Intl.ListFormat("en").format(fresh.map(nameOf))
        : "Saved to your album",
    );
  };
  const landed = catching?.state === "landed" ? catching.fish : null,
    record = Math.max(
      0,
      ...(s.catches || [])
        .slice(1)
        .filter((c) => c.kind === landed?.kind)
        .map((c) => c.cm),
    );
  async function pastime(name) {
    if (name === "hire") {
      // Payment goes through the shop, which checks that you are standing there.
      if (counter(vis, "stables")) return buy("stables");
      return action("walk", { pos: spots.stables.slice(0, 2) });
    }
    close();
    setPack(false);
    world.halt();
    if (name === "reel") return action(name);
    await action(name);
    // The next update from the town carries the new pose.
    setTimeout(() => {
      if (
        [
          "sit",
          "launch",
          "board",
          "cast",
          "mount",
          "sled",
          "balloon",
          "cable",
          "cycle",
          "crawl",
        ].includes(name)
      )
        world.settle();
      else if (["float", "wade", "dive", "ashore"].includes(name)) return;
      else world.focus(visitorId);
      refresh();
    }, 90);
  }
  world.rest = () => {
    if (chat != null || s.sled || riding) return;
    if (resting) pastime("stand");
    else if (seat) pastime("sit");
  };
  const close = () => go([]);
  const converse = (id) => {
    knocked(null);
    if (chat != null) end();
    go([{ talk: id }]);
  };
  const open = (name) => {
    search("");
    go(panel === name && trail.length === 1 ? [] : [name]);
  };
  const back = () => go(trail.slice(0, -1));
  world.open = (what) => {
    if (what == null) return close();
    if (typeof what === "number" && !inside) {
      world.focus(what);
      if (innerWidth < 760) showMap(false);
    }
    go([...trail.filter((t) => t !== what), what].slice(-8));
  };
  async function enter() {
    close();
    if (!s.you?.name && !localStorage.getItem(scope + "agentara-unnamed"))
      return world.ask(true);
    begin();
  }
  async function begin() {
    await action("enter");
    world.state.inside = true;
    world.first();
    refresh();
  }
  function leave() {
    close();
    world.scope = world.finder = null;
    action("leave");
    world.state.inside = false;
    const at = aboard ? toWorld(ferry, vis.pos) : location(vis);
    world.goto([at[0], at[1]], 38);
    refresh();
  }
  function end() {
    action("close");
    if (inside) world.focus(visitorId);
  }
  async function talk(i) {
    close();
    if (!inside) {
      await action("enter");
      world.state.inside = true;
      world.first();
    }
    world.scope = world.finder = null;
    world.focus(visitorId);
    action("talk", { i });
  }
  async function walk(k) {
    close();
    if (adrift) {
      if (!inside) enter();
      return notify(
        roped(vis)
          ? "You are on the rope. Finish, or come down first."
          : "You are out on the water. Go ashore first.",
      );
    }
    if (!inside) {
      await action("enter");
      world.state.inside = true;
      world.first();
    }
    world.focus(visitorId);
    if (!vis.room && onIsle(...vis.pos))
      return notify("There is water all around. Take a boat, or swim.");
    if (!vis.room && door === k) action("door");
    else action("visit", { i: k });
  }
  // From anywhere, in the middle of anything.
  world.restart = async () => {
    close();
    setPack(false);
    world.scope = world.finder = world.breathing = null;
    world.goggles = false;
    world.halt();
    await action("restart");
    setTimeout(() => {
      world.first();
      refresh();
    }, 90);
    notify("Back on the town square");
  };
  function look(k) {
    world.peek(k);
    if (innerWidth < 760) close();
    refresh();
  }
  world.visitDoor = (k) => {
    if (!inside) {
      if (rooms[k] && world.displayRoom && world.displayRoom !== k)
        world.peek(k);
      else if (!world.displayRoom) world.goto(spots[k]);
    }
    world.open(k);
  };
  world.useDoor = () => {
    if (chat != null) return;
    if (lens) return;
    if (!door) return move && pastime(move[0]);
    close();
    world.focus(visitorId);
    action("door");
  };
  world.selected = chat ?? s.walkingTo ?? s.companion ?? id;
  world.unfollow = refresh;
  world.blank = () => trail.length && talking == null && close();
  world.centerVisitor = () => {
    if (world.follow !== visitorId) world.focus(visitorId);
    // Talking with another visitor, you can walk and ride as you go.
    if (trail.length && talking == null) close();
  };
  world.interact = () => {
    if (chat != null) return;
    if (nearest != null) talk(nearest);
    else if (fellow != null) converse(s.people[fellow].id);
    else if (vendor) world.open(vendor);
  };
  world.dismiss = () => {
    document.activeElement?.blur?.();
    if (world.breathing) return world.exhale();
    if (s.playing) return action("rest");
    if (world.goggles) return ((world.goggles = false), refresh());
    if (world.scope) return world.stepBack();
    if (world.finder) return world.toggleFinder();
    if (chat != null || s.walkingTo != null || s.companion != null) end();
    else if (trail.length) back();
    else if (room && !inside) {
      world.street();
      world.goto(spots[room]);
    } else if (inside) leave();
    else world.home();
    refresh();
  };
  world.pick = (i) => {
    if (chat != null || lens) return;
    if (s.people[i].guest) return converse(s.people[i].id);
    if (inside && nearPerson(vis, s.people[i], 4)) talk(i);
    else world.open(i);
  };
  world.ground = (pos, outside = false) => {
    if (chat != null || lens) return;
    if (trail.length && talking == null) return close();
    if (adrift) return;
    world.focus(visitorId);
    action("walk", { pos, outside });
  };
  async function buy(k) {
    try {
      const r = await post("buy", { id: crypto.randomUUID(), place: k });
      const item = k === "coffee" ? { item: "Latte", price: 450 } : products[k];
      notify(
        r.admitted
          ? "Checked in with your pass"
          : (k === "stables" ? "Rented: " : "Bought: ") +
              item.item.toLowerCase() +
              ", " +
              money(item.price),
      );
    } catch (e) {
      notify(e.message);
    }
  }
  const nav = [
    [Users, "People"],
    [MapPin, "Places"],
    [Mountain, "Trails"],
    [Newspaper, "News"],
    [Images, "Album"],
    ...(s.phase2 ? [[Layers, "Valleys"]] : []),
    [Settings, "Settings"],
  ];
  const q = query.trim().toLowerCase(),
    night = s.time % 1440 < 400;
  return (
    <>
      <div className="top">
        <button
          className="brand"
          title="Back to the view over the town"
          onClick={() => {
            if (inside) return;
            close();
            world.home();
          }}
        >
          Agentara
        </button>
        <div className="clock">
          {s.speed ? (
            <b>{clock(s.time)}</b>
          ) : s.published ? (
            <b>{clock(s.time)} · Paused</b>
          ) : (
            <button
              className="resume-valley"
              onClick={() => action("speed", { speed: 1 })}
              title="Resume the valley"
            >
              {clock(s.time)} · Paused
            </button>
          )}
          <span>
            {dayName(s.time).slice(0, 3)}, day {day(s.time)}
          </span>
          <Icon
            icon={weatherIcon(s)}
            label={describe(s.time, s.sky) + ". See what’s on this week"}
            click={() => open("News")}
          />
          {s.visitors > 1 && (
            <button
              className="visitors"
              title={s.visitors + " visitors in the valley"}
              aria-label={s.visitors + " visitors in the valley"}
              onClick={() => open("People")}
            >
              <Users size={16} />
              {s.visitors}
            </button>
          )}
          {!company && (
            <Icon
              icon={s.speed ? Pause : Play}
              label={s.speed ? "Pause time" : "Resume time"}
              click={() => action("speed", { speed: s.speed ? 0 : 1 })}
            />
          )}
          {!company && (
            <div className="speeds" role="group" aria-label="Speed of time">
              {[1, 2, 4].map((n) => (
                <button
                  key={n}
                  aria-pressed={s.speed === n}
                  onClick={() => action("speed", { speed: n })}
                >
                  {n}×
                </button>
              ))}
            </div>
          )}
          {night && !inside && !company && (
            <button className="morning" onClick={() => action("morning")}>
              Skip to morning
            </button>
          )}
        </div>
        <nav>
          {nav.map(([I, name]) => (
            <button
              key={name}
              title={name}
              aria-label={name}
              aria-pressed={panel === name}
              onClick={() => open(name)}
            >
              <I size={17} />
              <span>{name}</span>
              {name === "People" && unread(s) > 0 && (
                <em className="count" aria-label={unread(s) + " unread"}>
                  {unread(s)}
                </em>
              )}
            </button>
          ))}
        </nav>
        <button className="way enter" onClick={inside ? leave : enter}>
          {inside ? "View from above" : "Walk around"}
        </button>
      </div>

      {asking && (
        <section className="panel welcome" aria-label="Your name">
          <h2>Welcome to Agentara</h2>
          <p className="quiet">
            Residents use your name and remember it. Other visitors can see it.
            What you say to residents is saved, and whoever runs this valley can
            read it. What visitors write to each other is not saved.
          </p>
          <NameField
            s={s}
            first
            done={() => {
              ask(false);
              begin();
            }}
          />
        </section>
      )}
      {world.resting && (
        <div className="resting" role="status">
          Move to reconnect to the valley.
        </div>
      )}
      {chat != null && panel !== "Settings" && (
        <Chat
          key={chat}
          i={chat}
          ai={s.ai || s.phase2}
          close={end}
          adrift={adrift}
          settings={() => go(["Settings"])}
        />
      )}
      {chat == null && id != null && (
        <Resident
          key={id}
          s={s}
          i={id}
          back={back}
          talk={talk}
          following={follow === id}
          follow={() => {
            if (follow === id) {
              world.follow = null;
              if (inside) world.focus(visitorId);
            } else world.focus(id);
            refresh();
          }}
        />
      )}
      {chat == null && spot && (
        <Place
          s={s}
          k={spot}
          inside={inside}
          back={back}
          look={look}
          walk={walk}
          buy={buy}
          near={
            inside &&
            (vis.room || null) === (rooms[spot] ? spot : null) &&
            counter(vis, spot)
          }
        />
      )}
      {chat == null && talking != null && (
        <Talk
          key={talking}
          s={s}
          id={talking}
          post={post}
          notify={notify}
          close={close}
          find={(i) => {
            close();
            world.focus(i);
            refresh();
          }}
        />
      )}
      {knock && talking !== knock.thread && (
        <Knock
          line={knock}
          open={() => converse(knock.thread)}
          shut={() => knocked(null)}
        />
      )}
      {panel && (chat == null || panel === "Settings") && (
        <section className="panel side" aria-label={panel}>
          <header>
            <h2>{panel}</h2>
            <Icon label="Close" icon={X} click={close} />
          </header>
          {(panel === "People" || panel === "Places") && (
            <input
              type="search"
              aria-label={"Search " + panel.toLowerCase()}
              placeholder={
                panel === "People" ? "Name, job or age" : "Name of a place"
              }
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          )}
          <div className="scroll">
            {panel === "Valleys" && <Valleys />}
            {panel === "People" &&
              (() => {
                const list = folk
                  .flatMap((_, i) => (folk[i] ? [i] : []))
                  .filter((i) =>
                    [folk[i].name, folk[i].job, folk[i].age, folk[i].from]
                      .join(" ")
                      .toLowerCase()
                      .includes(q),
                  );
                const tourists = list.filter((i) => folk[i].tourist),
                  here = tourists.filter((i) => s.people[i].room !== "away"),
                  gone = tourists.filter((i) => s.people[i].room === "away");
                const group = (title, who) =>
                  who.length > 0 && (
                    <React.Fragment key={title}>
                      <h3>{title}</h3>
                      {who.map((i) => (
                        <Person
                          key={i}
                          i={i}
                          s={s}
                          note={folk[i].job + ". " + s.people[i].status}
                        />
                      ))}
                    </React.Fragment>
                  );
                return list.length ||
                  s.others?.some((o) => o.name.toLowerCase().includes(q)) ? (
                  <>
                    <Company
                      s={s}
                      q={q}
                      open={converse}
                      change={() => open("Settings")}
                    />
                    {group("Visiting now", here)}
                    {group(
                      "Residents",
                      list.filter((i) => !folk[i].tourist),
                    )}
                    {group("Back another day", gone)}
                  </>
                ) : (
                  <p className="quiet">
                    Nobody matches “{query}”. Try a first name or a job.
                  </p>
                );
              })()}
            {panel === "Places" &&
              [
                "Shops and buildings",
                "On the mountain",
                "Outdoors",
                "Homes",
              ].map((g) => {
                const list = Object.values(places).filter(
                  (p) =>
                    p.group === g &&
                    (p.title + " " + p.about).toLowerCase().includes(q),
                );
                return (
                  list.length > 0 && (
                    <React.Fragment key={g}>
                      <h3>{g}</h3>
                      {list.map((p) => {
                        const n = about(s).filter(
                          ([v]) => rooms[p.key] && v.room === p.key,
                        ).length;
                        return (
                          <button
                            className="row"
                            key={p.key}
                            onClick={() => world.visitDoor(p.key)}
                          >
                            <span>
                              <b>{p.title}</b>
                              <small>{p.about}</small>
                            </span>
                            {n > 0 && <em>{n} in</em>}
                          </button>
                        );
                      })}
                    </React.Fragment>
                  )
                );
              })}
            {panel === "News" && (
              <>
                <Week s={s} visit={walk} />
                <h3>Lately</h3>
                <News s={s} />
              </>
            )}
            {panel === "Album" && <Album s={s} />}
            {panel === "Trails" && (
              <Trails s={s} open={(k) => world.visitDoor(k)} walk={walk} />
            )}
            {panel === "Settings" && (
              <>
                <Mirror s={s} act={action} />
                <NameField s={s} />
                <h3>View</h3>
                {[
                  ["Names above everyone", "labels"],
                  ["Signposts on buildings", "posts"],
                ].map(([label, k]) => (
                  <label className="check" key={k}>
                    {label}
                    <input
                      type="checkbox"
                      checked={world[k]}
                      onChange={(e) => {
                        world[k] = e.target.checked;
                        refresh();
                      }}
                    />
                  </label>
                ))}
                <h3>Season and weather</h3>
                {company && (
                  <p className="quiet">
                    {s.published
                      ? "The valley keeps its own time and weather."
                      : "Time and weather are shared while other visitors are here."}
                  </p>
                )}
                {!company &&
                  [
                    ["Season", "season", seasons],
                    ["Weather", "weather", skies],
                  ].map(([label, k, all]) => (
                    <label className="check" key={k}>
                      {label}
                      <select
                        value={s.sky?.[k] || ""}
                        onChange={(e) =>
                          action(k, { [k]: e.target.value || null })
                        }
                      >
                        <option value="">As it comes</option>
                        {all.map((v) => (
                          <option key={v} value={v}>
                            {v[0].toUpperCase() + v.slice(1)}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                {!company && (
                  <p className="quiet">
                    Left alone, a season lasts a week and the weather makes up
                    its own mind.
                  </p>
                )}
                <h3>Getting around</h3>
                <table>
                  <tbody>
                    {[
                      ["Move", "W A S D"],
                      ["Turn the view, look up, down", "Arrows, or drag"],
                      ["Slide the view", "Right-drag"],
                      ["Closer, farther", "+ and −, scroll or pinch"],
                      ["Up, down (from above)", "E, Q"],
                      ["Faster", "Hold Shift"],
                      ["Long walks", "Run time at 4×"],
                      ["Go somewhere", "Double-click, or click when walking"],
                      ["First person", "V"],
                      ["Start over on the square", "H"],
                      ["Door", "F"],
                      ["Sit, get up", "C"],
                      ["Boats (also from the water), fishing", "F"],
                      ["Jump in, wade, float", "X"],
                      ["Marshmallow, tea, telescope, sauna, sleep", "T"],
                      ["Rent a horse, ride, get down", "F"],
                      ["Pick, sled, eat, stir the pool", "X"],
                      ["Scuba dive, come up", "Z"],
                      ["Rise, sink (diving)", "Space, Q"],
                      ["Play an instrument", "M, then A to L"],
                      ["Breathe, bake", "B"],
                      ["Build a snowman", "N"],
                      ["Keep a fish, clap", "K"],
                      ["Grill a fish", "R"],
                      ["Biscuit, along or home", "G"],
                      ["Set a lantern", "L"],
                      ["Balloon, cable car, bicycle, sailboat", "F"],
                      ["Balloon burner", "Space"],
                      ["Bicycle bell, sunken bell", "X"],
                      ["Backpack: tent, easel, stars", "Q, then 1 to 3"],
                      ["Backpack: torch, umbrella, helmet", "Q, then 4 to 6"],
                      ["Torch in the cave", "T"],
                      ["Via ferrata, canyon, ladder", "F"],
                      ["Climb up, down (via ferrata)", "W, S"],
                      ["Be lowered down, climb out", "X"],
                      ["Lie in the tent, pack it up", "C, U"],
                      ["Borrow a book, read when resting", "R"],
                      ["Join the race", "R"],
                      ["Camera", "P"],
                      ["Talk", "E"],
                      ["Step back", "Esc"],
                    ].map(([a, b]) => (
                      <tr key={a}>
                        <td>{a}</td>
                        <td>{b}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {s.published ? null : s.phase2 ? (
                  <>
                    <h3>Resident intelligence</h3>
                    <a
                      href={scope + "/mission"}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Open Mission Control ↗
                    </a>
                    <p className="quiet">
                      Inspect life records and configure model routes in the
                      owner console.
                    </p>
                  </>
                ) : (
                  <>
                    <h3>Conversations</h3>
                    <p>
                      {s.ai
                        ? "Residents answer through OpenAI (" + s.model + ")."
                        : "Residents answer with short scripted replies. Add an OpenAI API key for open conversation."}
                    </p>
                    <label className="field">
                      OpenAI API key
                      <input
                        type="password"
                        autoComplete="off"
                        placeholder="sk-…"
                        value={token}
                        onChange={(e) => tokenEdit(e.target.value)}
                      />
                    </label>
                    <p className="quiet">
                      Messages and character details are sent to OpenAI and
                      billed to your account. The key is kept in memory until
                      the server stops.
                    </p>
                    <button
                      disabled={!token && !s.ai}
                      onClick={async () => {
                        try {
                          await post("configure", { key: token });
                          notify(
                            token
                              ? "OpenAI key saved for this session"
                              : "Back to scripted replies",
                          );
                          tokenEdit("");
                        } catch (e) {
                          notify(e.message);
                        }
                      }}
                    >
                      {s.ai && !token ? "Remove key" : "Use this key"}
                    </button>
                    {s.ai && (
                      <label className="check">
                        Let residents plan their own day
                        <input
                          type="checkbox"
                          checked={s.planning}
                          onChange={(e) =>
                            post("planning", {
                              enabled: e.target.checked,
                            }).catch((e) => notify(e.message))
                          }
                        />
                      </label>
                    )}
                    {s.planningError && (
                      <p>
                        Planning stopped after an API error. Check the key, then
                        switch it on again.
                      </p>
                    )}
                  </>
                )}
                <h3>Credits</h3>
                <p className="quiet">
                  People and animals: Microsoft Rocketbox (MIT). Surfaces: Poly
                  Haven (CC0). Trees: EZ-Tree (MIT). Birds, crickets, frogs and
                  alligator: US National Park Service. Dogs: Piotrek Zyla. Both
                  public domain.
                </p>
              </>
            )}
          </div>
        </section>
      )}

      {lens && world.finder && (
        <Finder world={world} shoot={world.shoot} put={world.toggleFinder} />
      )}
      {lens &&
        world.scope &&
        (world.scope.sky ? (
          <Stars s={s} world={world} done={world.stepBack} />
        ) : (
          <Scope world={world} done={world.stepBack} />
        ))}
      {inside && shelfOpen && vis.room === "library" && (
        <Shelf s={s} act={action} done={() => setShelf(false)} />
      )}
      {inside && s.reading && s.book && (
        <Reader
          key={s.book}
          id={s.book}
          world={world}
          done={() => action("shut")}
        />
      )}
      {inside && chat == null && !world.quiet && !race?.me && (
        <Neighborhood info={s.neighborhood} />
      )}
      {race?.me && inside && (
        <div className="banner" role="status">
          {race.me.place
            ? `Finished in place ${race.me.place} of ${crew + 1}`
            : bell > 0
              ? `The horn sounds in ${Math.ceil(bell)} min. Hold near the start.`
              : race.me.next < course.buoys.length
                ? `Buoy ${race.me.next + 1} of ${course.buoys.length}, ${Math.round(distance(vis.pos, course.buoys[race.me.next]))} m`
                : `Finish line, ${Math.round(distance(vis.pos, course.finish))} m`}
        </div>
      )}
      {inside && s.playing && (
        <Instrument
          world={world}
          kind={s.playing}
          stop={() => action("rest")}
        />
      )}
      {inside && world.breathing && (
        <Breathe world={world} where={world.breathing} stop={world.exhale} />
      )}
      {world.quiet && (
        <p className="hint">
          {matchMedia("(pointer: coarse)").matches
            ? "Touch anywhere"
            : "Press any key"}{" "}
          to come back
        </p>
      )}
      {chat == null && !lens && !s.playing && !world.breathing && (
        <div className="prompt">
          {inside ? (
            s.walkingTo != null ? (
              <button onClick={end}>
                Walking over to {first(s.walkingTo)}. Stop
              </button>
            ) : s.companion != null ? (
              <button onClick={end}>
                Walking with {first(s.companion)}. Say goodbye
              </button>
            ) : vis.trip?.visit ? (
              <>
                <button
                  className="way"
                  onClick={() =>
                    action("finishVisit", { route: vis.trip.route })
                  }
                  title={"Go straight to " + place(vis.trip.visit)}
                >
                  Skip to destination
                </button>
                <button onClick={end}>
                  {s.riding ? "Stop riding" : "Stop walking"}
                </button>
              </>
            ) : (
              <>
                {move && !door && (
                  <button className="way" onClick={() => pastime(move[0])}>
                    <kbd>F</kbd> {move[1]}
                  </button>
                )}
                {landed && (
                  <span className="catch">
                    {landed.kind === "Gustav"
                      ? "It’s Gustav! The pike nobody could land"
                      : (/^[AEIOU]/.test(landed.kind) ? "An " : "A ") +
                        landed.kind}
                    , {landed.cm} cm
                    {landed.cm > record && record > 0 && ". Your biggest yet"}
                  </span>
                )}
                {options.map(([k, label, go]) => (
                  <button key={k + label} onClick={go}>
                    <kbd>{k === " " ? "Space" : k.toUpperCase()}</kbd> {label}
                  </button>
                ))}
                {(seat || resting) && !riding && !s.sled && (
                  <button onClick={world.rest}>
                    <kbd>C</kbd>{" "}
                    {resting
                      ? "Get up"
                      : seat.pose === "sleep"
                        ? seat.room === "hut"
                          ? "Lie down on the bunk"
                          : seat.room
                            ? "Lie down"
                            : "Lie in the hammock"
                        : aboard
                          ? "Sit at the stern"
                          : seat.name.startsWith("the edge")
                            ? "Sit on the edge of the pier"
                            : seat.place === "spring"
                              ? "Slip into the water"
                              : "Sit down"}
                  </button>
                )}
                {door && (
                  <button className="way" onClick={world.useDoor}>
                    <kbd>F</kbd>{" "}
                    {vis.room ? "Go outside" : "Enter " + place(door)}
                  </button>
                )}
                {nearest != null && (
                  <button className="way" onClick={() => talk(nearest)}>
                    <kbd>E</kbd> Talk to {first(nearest)}
                  </button>
                )}
                {fellow != null && talking == null && (
                  <button
                    className="way"
                    onClick={() => converse(s.people[fellow].id)}
                  >
                    <kbd hidden={nearest != null}>E</kbd> Talk to{" "}
                    {s.people[fellow].name}
                  </button>
                )}
                {vendor && !spot && (
                  <button onClick={() => world.open(vendor)}>
                    <kbd hidden={nearest != null || fellow != null}>E</kbd> See
                    what’s for sale
                  </button>
                )}
                {riding && (
                  <span>
                    {matchMedia("(pointer: coarse)").matches
                      ? "Push the stick to ride."
                      : s.biking
                        ? "Ride with W A S D. Hold Shift to pedal harder."
                        : "Ride with W A S D. Hold Shift to canter."}
                    {s.riding &&
                      rental &&
                      " Yours until " +
                        clock(rental) +
                        (day(rental) > day(s.time) ? " tomorrow." : ".")}
                  </span>
                )}
                {refusal && (
                  <span>
                    {
                      {
                        water: "The horse won’t go into the water.",
                        steep: "Too steep for the horse. Keep to the trail.",
                        steps:
                          "Rock steps from here. Get down and walk to the summit.",
                        far: "The horse won’t go any farther from town.",
                        blocked: "There’s no way through here on a horse.",
                      }[refusal]
                    }
                  </span>
                )}
                {s.tea && (
                  <span>
                    {s.tea.t < kettle
                      ? "The kettle is on."
                      : "Tea’s ready. There is no hurry now."}
                  </span>
                )}
                {s.toast?.fish && crisp(s.toast.t) === "raw" && (
                  <span>Turn it slowly. It needs a little longer.</span>
                )}
                {bake?.step === "oven" && (
                  <span>In the oven. Watch the color.</span>
                )}
                {catching?.state === "wait" && (
                  <span>
                    {catching.lost
                      ? "It slipped away. Another will come."
                      : "Watch the float. It dips when something bites."}
                  </span>
                )}
                {basket && !flyable(s.time, s.sky) && (
                  <span>
                    The balloon is tied down. It flies by day, in dry weather.
                  </span>
                )}
                {station && station.cabin == null && (
                  <span>
                    Next cabin in {Math.max(1, Math.ceil(station.wait))} seconds
                  </span>
                )}
                {aloft && (
                  <span>
                    {Math.round(
                      s.balloon.y - Math.max(0, height(below.x, below.z)),
                    )}{" "}
                    m up.{" "}
                    {s.balloon.state === "land"
                      ? "Coming down on the nearest open ground. Light the burner to stay up."
                      : "The breeze will carry you around and back to the meadow, or come down whenever you like."}
                  </span>
                )}
                {hanging && (
                  <span>
                    {s.people[visitorId].pos[1] < -200
                      ? "Nothing to do but look."
                      : "Sit back. It is a minute and a half from end to end."}
                  </span>
                )}
                {soaking(vis) && <span>There is no hurry now.</span>}
                {s.easel && (
                  <span>
                    {s.easel.t < painting
                      ? "Watch it come. Walking away puts the brush down."
                      : "Finished. It is in your album already."}
                  </span>
                )}
                {sailing && !canLand && (
                  <span>
                    {world.sailing().drawing < 0.25
                      ? "The sail is flapping: you are pointing into the wind. Turn away with A or D."
                      : matchMedia("(pointer: coarse)").matches
                        ? "Steer with the stick. Pull back to let the sail out."
                        : "Steer with A and D. S lets the sail out to slow down."}{" "}
                    The yellow flag shows where the wind is going.
                  </span>
                )}
                {onLake && !sailing && !canLand && (
                  <span>
                    {matchMedia("(pointer: coarse)").matches
                      ? "Push the stick to paddle and steer."
                      : "W to paddle, A and D to steer, S to slow. Drag to look around."}{" "}
                    Come in close to land.
                  </span>
                )}
                {climbing && (
                  <span>
                    {climbing.lower
                      ? "Hold on. You are on your way down."
                      : `${Math.round(faceAt(climbing.d).y - faceAt(0).y)} m up, ${Math.round(faceAt(topOut).y - faceAt(climbing.d).y)} m to the top. ` +
                        (matchMedia("(pointer: coarse)").matches
                          ? "Push the stick up to climb, down to go back."
                          : "W climbs, S goes back down, Shift climbs faster.")}
                  </span>
                )}
                {canyoning && !canyoning.go && (
                  <span>
                    Drop {canyoning.i + 1} of {stages.length}
                  </span>
                )}
                {caving && !s.torch && daylit(vis.pos) < 0.25 && (
                  <span>It is dark in here. Your torch will help.</span>
                )}
                {swimming && !canLand && vis.pose !== "float" && (
                  <span>
                    {matchMedia("(pointer: coarse)").matches
                      ? diving
                        ? "Push the stick to swim where you look."
                        : "Push the stick to swim."
                      : diving
                        ? "W swims where you look. Space to rise, Q to sink."
                        : "Swim with W A S D. Hold Shift to go faster."}
                  </span>
                )}
                {!door &&
                  !move &&
                  options.every((o) => o[0] === "q") &&
                  !seat &&
                  !resting &&
                  !adrift &&
                  !station &&
                  !basket &&
                  nearest == null &&
                  fellow == null &&
                  !vendor &&
                  !trail.length && (
                    <span>
                      Move with W A S D, look by dragging, or click where you
                      want to go
                    </span>
                  )}
              </>
            )
          ) : room ? (
            <button
              className="way"
              onClick={() => {
                world.street();
                world.goto(spots[room]);
                refresh();
              }}
            >
              Leave {place(room)}
            </button>
          ) : (
            !trail.length && (
              <span>
                Drag to look, W A S D to fly, scroll to get closer. Click anyone
                to meet them.
              </span>
            )
          )}
        </div>
      )}
      <div className={"corner" + (mapOpen ? "" : " shut")}>
        {mapOpen && (
          <div className="map">
            <MapInset s={s} world={world} />
          </div>
        )}
        <Icon
          icon={MapIcon}
          label={mapOpen ? "Hide map" : "Show map"}
          active={mapOpen}
          click={() => showMap(!mapOpen)}
        />
        {inside && (
          <button
            className="again"
            onClick={() => world.restart()}
            title="Back to the town square, from anywhere (H)"
          >
            <RotateCcw size={16} />
            Start over
          </button>
        )}
      </div>
      <div className="view">
        {inside && !world.scope && (
          <Icon
            icon={Camera}
            label={world.finder ? "Put the camera away (P)" : "Camera (P)"}
            active={!!world.finder}
            click={world.toggleFinder}
          />
        )}
        {inside && (
          <button
            className="eye"
            onClick={() => (world.toggleEye(), refresh())}
            title="Switch view (V)"
          >
            {world.eye ? "Third person" : "First person"}
          </button>
        )}
        {chat == null && (
          <Icon
            label="Just watch the valley"
            icon={Leaf}
            click={() => {
              close();
              world.startQuiet();
            }}
          />
        )}
        <Icon
          label="Face north"
          icon={() => (
            <Compass
              size={20}
              style={{
                transform: `rotate(${world.heading()}rad) rotate(-45deg)`,
              }}
            />
          )}
          click={() =>
            world.rotate(
              -Math.atan2(Math.sin(world.heading()), Math.cos(world.heading())),
            )
          }
        />
        <Icon
          label={sound.on ? "Turn sound off" : "Turn sound on"}
          icon={sound.on ? Volume2 : VolumeX}
          click={() => (setSound(!sound.on), refresh())}
        />
        <Icon label="Closer" icon={Plus} click={() => world.zoom(1.35)} />
        <Icon label="Farther" icon={Minus} click={() => world.zoom(0.74)} />
      </div>
      {inside &&
        chat == null &&
        !trail.length &&
        !resting &&
        !world.scope &&
        matchMedia("(pointer: coarse)").matches && <Stick />}
      {(notice || !connected) && (
        <div className="toast" role="status">
          {!connected ? "Lost the town server. Reconnecting…" : notice}
        </div>
      )}
    </>
  );
}
window.agentara = world;
start(world, (p, text) => {
  splash.querySelector("i").style.transform = `scaleX(${p})`;
  if (text) splash.querySelector("span").textContent = text;
})
  .then(() => {
    createRoot(document.getElementById("ui")).render(<App />);
    const ready = setInterval(() => {
      if (!world.state) return;
      clearInterval(ready);
      splash.classList.add("done");
      setTimeout(() => splash.remove(), 900);
    }, 60);
  })
  .catch((e) => {
    console.error(e);
    splash.querySelector("span").textContent =
      "The 3D view could not start. Check that WebGL 2 is enabled, then reload.";
  });
