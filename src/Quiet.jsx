// Quiet things to look at: the library shelf, an open book, and the night sky.
import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { books } from "./library.js";
import { constellations } from "./stars.js";
const hex = (c) => "#" + c.toString(16).padStart(6, "0");
export function Shelf({ s, act, done }) {
  return (
    <section className="panel side" aria-label="Books to borrow">
      <header>
        <h2>Books to borrow</h2>
        <button
          className="icon"
          aria-label="Close"
          title="Close"
          onClick={done}
        >
          <X size={18} />
        </button>
      </header>
      <div className="scroll">
        <p className="quiet">
          Take one with you. When you are sitting or lying down, press R to
          read.
        </p>
        <ul className="shelf">
          {Object.entries(books).map(([k, b]) => (
            <li key={k}>
              <i style={{ background: hex(b.color) }} aria-hidden="true" />
              <span>
                <b>{b.title}</b>
                <small>{b.by}</small>
              </span>
              <button
                aria-pressed={s.book === k}
                onClick={() => act("borrow", { book: s.book === k ? null : k })}
              >
                {s.book === k ? "Give back" : "Borrow"}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
// Two pages at a time where there is room, one on a phone.
export function Reader({ id, world, done }) {
  const b = books[id],
    [n, turn] = useState(() => world.marks?.[id] || 0),
    last = b.pages.length;
  const go = (by) =>
    turn((v) => {
      const to = Math.min(last, Math.max(0, v + by));
      if (to !== v) world.page();
      world.marks = { ...world.marks, [id]: to === last ? 0 : to };
      return to;
    });
  useEffect(() => {
    const key = (e) => {
      const by = { ArrowRight: 1, d: 1, " ": 1, ArrowLeft: -1, a: -1 }[e.key];
      if (!by) return;
      e.preventDefault();
      e.stopPropagation();
      go(by);
    };
    addEventListener("keydown", key, true);
    return () => removeEventListener("keydown", key, true);
  }, []);
  return (
    <section className="reader" aria-label={b.title}>
      <div className="leaf" key={n} style={{ borderLeftColor: hex(b.color) }}>
        {n === 0 && (
          <header>
            <h2>{b.title}</h2>
            <small>{b.by}</small>
          </header>
        )}
        {n < last ? (
          b.pages[n].split("\n\n").map((p, i) => <p key={i}>{p}</p>)
        ) : (
          <p className="end">The end</p>
        )}
      </div>
      <footer>
        <button disabled={n === 0} onClick={() => go(-1)}>
          Back
        </button>
        <span>{n < last ? `${n + 1} of ${last}` : ""}</span>
        {n < last ? (
          <button className="way" onClick={() => go(1)}>
            Turn the page
          </button>
        ) : (
          <button className="way" onClick={done}>
            Close the book
          </button>
        )}
        <button onClick={done} aria-label="Close the book">
          <kbd>R</kbd> Close
        </button>
      </footer>
    </section>
  );
}
// Plain words for which way to turn your head. North is up the valley, -z.
const compass = [
  "North",
  "Northeast",
  "East",
  "Southeast",
  "South",
  "Southwest",
  "West",
  "Northwest",
];
function toward(v) {
  if (!v) return "Setting";
  const high = Math.asin(v.y);
  if (high > 1.22) return "Straight up";
  const way = Math.round((Math.atan2(v.x, -v.z) / Math.PI) * 4 + 8) % 8;
  return compass[way] + (high > 0.75 ? ", high" : ", low");
}
export function Stars({ s, world, done }) {
  const at = world.skyward(),
    c = at && constellations[at],
    up = world.figuresUp(),
    n = Object.keys(constellations).filter((k) => s.traced?.[k] != null).length;
  return (
    <div className="finder stars">
      <p aria-live="polite">
        {c ? (
          <>
            <b>{c.name}.</b> {c.note}
          </>
        ) : (
          "Look around slowly. Rest your eyes on a pattern and it will draw itself."
        )}
      </p>
      <div>
        {up.map((k) => (
          <button
            key={k}
            aria-pressed={at === k}
            onClick={() => world.findFigure(k)}
          >
            {s.traced?.[k] != null
              ? constellations[k].name
              : toward(world.starAt(k))}
          </button>
        ))}
        <button className="way" onClick={done}>
          <kbd>C</kbd> Get up
        </button>
      </div>
      <small>
        {n} of {Object.keys(constellations).length} found
      </small>
    </div>
  );
}
