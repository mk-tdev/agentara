// The camera, the telescope, and the album your photographs go into.
import React, { useEffect, useState } from "react";
import { Trash2, Check } from "lucide-react";
import { album } from "./album.js";
import { sights } from "./sights.js";
import { clock } from "./map.js";
import { dayName } from "./almanac.js";
import { finds } from "./delights.js";

const named = Object.fromEntries(sights.map((q) => [q.key, q.name]));
export const nameOf = (k) => named[k] || k;
const list = (keys) => new Intl.ListFormat("en").format(keys.map(nameOf));
export function Finder({ world, shoot, put }) {
  const seen = world.subjects();
  return (
    <div className="finder">
      <i aria-hidden="true" />
      <p aria-live="polite">
        {seen.length ? list(seen) : "Nothing from your list in the frame"}
      </p>
      <div>
        <button className="way" onClick={shoot}>
          <kbd>Space</kbd> Take the photo
        </button>
        <button onClick={put}>
          <kbd>P</kbd> Put the camera away
        </button>
      </div>
    </div>
  );
}
const targets = [
  ["moon", "The Moon"],
  ["jove", "Jupiter"],
  ["saturn", "Saturn"],
  ["town", "Town"],
  ["ferry", "Ferry"],
  ["summit", "Heron Peak"],
  ["eagle", "Eagle"],
];
export function Scope({ world, done }) {
  const o = world.scope;
  const up = targets.filter(([k]) => world.scopeTarget(k));
  return (
    <>
      <div className="lens" aria-hidden="true" />
      <div className="finder scope">
        <div role="group" aria-label="Point the telescope at">
          {up.map(([k, name]) => (
            <button
              key={k}
              aria-pressed={o.track === k}
              onClick={() => world.aim(k)}
            >
              {name}
            </button>
          ))}
          <button className="way" onClick={done}>
            <kbd>T</kbd> Step back
          </button>
        </div>
      </div>
    </>
  );
}
function Photo({ p, close }) {
  return (
    <figure className="photo">
      <img src={p.url} alt={p.seen.length ? list(p.seen) : "The valley"} />
      <figcaption>
        <span>
          <b>
            {p.painting
              ? "Watercolor"
              : p.seen.length
                ? list(p.seen)
                : "The valley"}
          </b>
          <small>
            {dayName(p.t)}, day {1 + Math.floor(p.t / 1440)}, {clock(p.t)}
          </small>
        </span>
        <a className="button" href={p.url} download={`valley-${p.id}.jpg`}>
          Save
        </a>
        <button
          className="icon"
          aria-label="Delete this photo"
          title="Delete this photo"
          onClick={() => (album.remove(p.id), close())}
        >
          <Trash2 size={18} />
        </button>
      </figcaption>
      <button className="link" onClick={close}>
        Back to the album
      </button>
    </figure>
  );
}
export function Album({ s }) {
  const [, seen] = useState(0),
    [open, show] = useState(null);
  useEffect(() => {
    album.onchange(() => seen((n) => n + 1));
    return () => album.onchange(() => {});
  }, []);
  const photo = album.photos.find((p) => p.id === open);
  if (photo) return <Photo p={photo} close={() => show(null)} />;
  const found = sights.filter((q) => s.found?.[q.key] != null).length;
  return (
    <>
      {album.photos.length ? (
        <div className="prints">
          {album.photos.map((p) => (
            <button key={p.id} onClick={() => show(p.id)}>
              <img
                src={p.url}
                alt={p.seen.length ? list(p.seen) : "The valley"}
              />
            </button>
          ))}
        </div>
      ) : (
        <p className="quiet">
          No photos yet. While you are walking, press P or the camera button,
          and take one.
        </p>
      )}
      <h3>
        Seen in the valley, {found} of {sights.length}
      </h3>
      <ul className="sights">
        {sights.map((q) => {
          const on = s.found?.[q.key] != null;
          return (
            <li key={q.key}>
              <span className={"stamp" + (on ? " on" : "")}>
                {on && <Check size={14} strokeWidth={3} />}
              </span>
              <span>
                <b>{q.name}</b>
                <small>
                  {on
                    ? "Day " + (1 + Math.floor(s.found[q.key] / 1440))
                    : q.hint}
                </small>
              </span>
            </li>
          );
        })}
      </ul>
      <h3>
        Pressed and kept, {finds.filter((f) => s.pressed?.[f.key]).length} of{" "}
        {finds.length}
      </h3>
      <ul className="sights">
        {finds.map((f) => {
          const had = s.pressed?.[f.key];
          return (
            <li key={f.key}>
              <span className={"stamp" + (had ? " on" : "")}>
                {had && <Check size={14} strokeWidth={3} />}
              </span>
              <span>
                <b>{f.name}</b>
                <small>
                  {had
                    ? "Day " +
                      (1 + Math.floor(had.t / 1440)) +
                      (had.n > 1 ? ", picked " + had.n + " times" : "")
                    : f.season[0].toUpperCase() +
                      f.season.slice(1) +
                      ". " +
                      f.hint}
                </small>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="quiet">
        Photos are kept in this browser only. The last 120 stay.
      </p>
    </>
  );
}
