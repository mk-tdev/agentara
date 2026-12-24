// The other people at their own screens: who is here, and talking with them.
import React, { useEffect, useRef, useState } from "react";
import { Send, Users, X, Volume2, VolumeX } from "lucide-react";
import { looks, portraitOf } from "./residents.js";
import { folk, visitorId } from "./map.js";
import { places } from "./places.js";
import { cue } from "./sound.js";

export const all = "all";
// Everything heard since this page opened, and how much of it was read.
const talk = { lines: [], seen: {}, old: 0, top: 0, open: null, met: false };
const mine = (l, s) => l.from === s.you?.id;
const threadOf = (l, s) => (l.to === all ? all : mine(l, s) ? l.to : l.from);
export const thread = (s, id) =>
  talk.lines.filter((l) => threadOf(l, s) === id);
export const unread = (s, id) =>
  talk.lines.filter(
    (l) =>
      l.n > Math.max(talk.old, talk.seen[threadOf(l, s)] ?? 0) &&
      !mine(l, s) &&
      threadOf(l, s) !== talk.open &&
      (id == null || threadOf(l, s) === id),
  ).length;
const indexOf = (s, id) => s.people.findIndex((p) => p.guest && p.id === id);
export const whereIs = (s, id) => {
  const i = indexOf(s, id);
  return i < 0 || s.people[i].room === "away" ? null : i;
};
// News from the server. Returns the line worth interrupting for, if any.
export function receive(world, { lines, all: whole }) {
  const s = world.state,
    fresh = lines.filter((l) => !talk.lines.some((k) => k.n === l.n));
  talk.lines = whole ? lines : [...talk.lines, ...fresh].slice(-400);
  if (whole) {
    // What was said before this page opened does not count as unread. The
    // server counts from one again after a restart.
    const top = lines.at(-1)?.n ?? 0;
    if (!talk.met || top < talk.top) {
      talk.met = true;
      talk.seen = {};
      talk.old = top;
    }
    talk.top = top;
    return null;
  }
  if (!s) return null;
  let news = null;
  for (const l of fresh) {
    if (mine(l, s)) continue;
    const i = whereIs(s, l.from);
    if (i != null) world.hear?.(i, l.text);
    if (talk.open !== threadOf(l, s)) news = l;
  }
  if (news)
    cue("chirp", s.people[visitorId].pos[0], s.people[visitorId].pos[1], 0.7);
  return news && { ...news, thread: threadOf(news, s) };
}
const Portrait = ({ look, size = "" }) => (
  <img className={"face " + size} src={portraitOf(look)} alt="" />
);
const doing = (s, id) => {
  const i = whereIs(s, id);
  if (i == null) return "Looking on from above";
  const { room, gear = {} } = s.people[i];
  if (gear?.riding) return "Out on the horse";
  if (gear?.biking) return "On the bicycle";
  return (
    {
      balloon: "Up in the balloon",
      cable: "In the cable car",
      ferrata: "On the via ferrata",
      canyon: "Down in the canyon",
      lake: "Out on the lake",
      swim: "Swimming",
      ferry: "On the ferry",
    }[room] || (places[room] ? "At " + places[room].title : "Out and about")
  );
};
const Count = ({ n }) =>
  n > 0 && (
    <em className="count" aria-label={n + " unread"}>
      {n}
    </em>
  );

// At the top of the list of people.
export function Company({ s, q, open, change }) {
  const others = (s.others ?? []).filter((o) =>
    o.name.toLowerCase().includes(q),
  );
  return (
    <>
      {!q && (
        <div className="self">
          <Portrait look={s.look} />
          <span>
            <b>{s.you?.name || "You"}</b>
            <small>
              {s.you?.name
                ? "How others see you"
                : "No name yet. Others see you as a visitor."}
            </small>
          </span>
          <button type="button" onClick={change}>
            Change
          </button>
        </div>
      )}
      {others.length > 0 && (
        <>
          <h3>Other visitors</h3>
          {!q && (
            <button className="row" onClick={() => open(all)}>
              <i className="face many">
                <Users size={18} />
              </i>
              <span>
                <b>Everyone</b>
                <small>Talk with all visitors at once</small>
              </span>
              <Count n={unread(s, all)} />
            </button>
          )}
          {others.map((o) => (
            <button className="row" key={o.id} onClick={() => open(o.id)}>
              <Portrait look={o.look} />
              <span>
                <b>{o.name}</b>
                <small>
                  {s.muted?.includes(o.id) ? "Muted" : doing(s, o.id)}
                </small>
              </span>
              <Count n={unread(s, o.id)} />
            </button>
          ))}
        </>
      )}
    </>
  );
}

export function Talk({ s, id, post, notify, close, find }) {
  const [input, edit] = useState(""),
    [sending, wait] = useState(false),
    box = useRef(),
    field = useRef();
  const other = s.others?.find((o) => o.id === id),
    lines = thread(s, id),
    last = lines.at(-1)?.n ?? 0,
    known = useRef(null),
    quiet = s.muted?.includes(id),
    alone = !s.others?.length;
  if (other) known.current = other;
  const them = known.current,
    title = id === all ? "Everyone" : (them?.name ?? "A visitor"),
    gone = id === all ? alone : !other;
  useEffect(() => {
    talk.open = id;
    return () => {
      if (talk.open === id) talk.open = null;
    };
  }, [id]);
  useEffect(() => {
    talk.seen = { ...talk.seen, [id]: last };
    box.current.scrollTop = box.current.scrollHeight;
  }, [id, last]);
  async function send(e) {
    e.preventDefault();
    const text = input.trim();
    if (!text || sending) return;
    wait(true);
    try {
      await post("say", { to: id, message: text });
      edit("");
    } catch (e) {
      notify(e.message);
    } finally {
      wait(false);
      field.current?.focus();
    }
  }
  const mute = () =>
    post("mute", { id, on: !quiet }).catch((e) => notify(e.message));
  return (
    <section
      className="panel side chat among"
      aria-label={"Talking with " + title}
    >
      <header>
        {id === all ? (
          <i className="face many">
            <Users size={18} />
          </i>
        ) : (
          <Portrait look={them?.look} />
        )}
        <div>
          <h2>{title}</h2>
          <small>
            {id === all
              ? alone
                ? "Nobody else is visiting"
                : s.others.length +
                  (s.others.length === 1 ? " other visitor" : " other visitors")
              : gone
                ? "Has left the valley"
                : doing(s, id)}
          </small>
        </div>
        {id !== all && (
          <button
            type="button"
            className={"icon" + (quiet ? " active" : "")}
            title={(quiet ? "Unmute " : "Mute ") + title}
            aria-label={(quiet ? "Unmute " : "Mute ") + title}
            aria-pressed={!!quiet}
            onClick={mute}
          >
            {quiet ? <VolumeX size={19} /> : <Volume2 size={19} />}
          </button>
        )}
        <button
          type="button"
          className="icon"
          title="Close"
          aria-label="Close"
          onClick={close}
        >
          <X size={19} />
        </button>
      </header>
      <div className="transcript" ref={box} aria-live="polite">
        {!lines.length && (
          <p className="quiet">
            {quiet
              ? "You will not hear from " + title + " until you unmute them."
              : id === all
                ? "Every visitor here will read this."
                : "Only the two of you can read this."}{" "}
            Nothing visitors write to each other is saved.
          </p>
        )}
        {lines.map((l, j) => (
          <React.Fragment key={l.n}>
            {id === all && !mine(l, s) && lines[j - 1]?.from !== l.from && (
              <small className="by">{l.name}</small>
            )}
            <p className={mine(l, s) ? "mine" : "theirs"}>{l.text}</p>
          </React.Fragment>
        ))}
      </div>
      <form onSubmit={send}>
        <input
          ref={field}
          autoFocus={innerWidth > 650}
          aria-label={"Message to " + title}
          placeholder={"Write to " + (id === all ? "everyone" : title)}
          maxLength="300"
          disabled={gone || quiet}
          value={input}
          onChange={(e) => edit(e.target.value)}
        />
        <button
          className="icon way"
          disabled={!input.trim() || sending || gone || quiet}
          aria-label="Send"
        >
          <Send size={18} />
        </button>
      </form>
      {id !== all && whereIs(s, id) != null && (
        <footer>
          <button type="button" onClick={() => find(whereIs(s, id))}>
            Show me where
          </button>
        </footer>
      )}
    </section>
  );
}
// Somebody has said something while you were busy with the view.
export const Knock = ({ line, open, shut }) => (
  <div className="knock" role="status">
    <button type="button" onClick={open}>
      <b>
        {line.name}
        {line.to === all && " to everyone"}
      </b>
      <span>{line.text}</span>
    </button>
    <button type="button" className="icon" aria-label="Dismiss" onClick={shut}>
      <X size={17} />
    </button>
  </div>
);
export const Looks = ({ look, pick }) => (
  <div className="looks" role="group" aria-label="Who to be">
    {looks.map((l, k) => (
      <button
        type="button"
        key={l.avatar}
        aria-label={(l.gender === "man" ? "Man " : "Woman ") + (k + 1)}
        aria-pressed={(look || 0) === k}
        onClick={() => pick(l.avatar)}
      >
        <img src={portraitOf(k)} alt="" />
      </button>
    ))}
  </div>
);
export const near = (s, close) =>
  s.people
    .flatMap((p, i) => (p.guest && close(p) ? [i] : []))
    .filter((i) => i >= folk.length)[0];
