// Things to do with your hands, or with nothing at all: an instrument, a
// breath, a loaf in the oven, and a look in the mirror.
import React, { useEffect, useState } from "react";
import { note, swell, calm } from "./sound.js";
import { Looks } from "./Visitors.jsx";
const low = "asdfghjkl",
  high = "qwertyuiop",
  names = [..."ASDFGHJKL", "U", "I", "O", "P"];
export const keyFor = (k) => {
  const i = low.indexOf(k),
    j = high.indexOf(k);
  return i >= 0 ? i : k.length === 1 && j >= 0 ? j + 3 : null;
};
export function strike(world, kind, k) {
  note(kind, k);
  world.struck = { k, t: performance.now() };
  world.onstrike?.(k);
}
export function Instrument({ world, kind, stop }) {
  const [lit, light] = useState(null);
  useEffect(() => {
    let id;
    world.onstrike = (k) => {
      light(k);
      clearTimeout(id);
      id = setTimeout(() => light(null), 170);
    };
    return () => {
      clearTimeout(id);
      world.onstrike = null;
    };
  }, []);
  return (
    <div className="finder play">
      <p>There are no wrong notes. Low ones on the left.</p>
      <div className="keys" role="group" aria-label={"Play the " + kind}>
        {names.map((n, k) => (
          <button
            key={n}
            className={lit === k ? "lit" : ""}
            aria-label={"Note " + (k + 1)}
            onPointerDown={(e) => {
              e.preventDefault();
              strike(world, kind, k);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") strike(world, kind, k);
            }}
          >
            {n}
          </button>
        ))}
      </div>
      <div>
        <button onClick={stop}>
          <kbd>M</kbd> Stop playing
        </button>
      </div>
    </div>
  );
}
// Four seconds in, six out, with a wave for each.
export function Breathe({ world, where, stop }) {
  const [inward, turn] = useState(true);
  useEffect(() => {
    let id;
    const go = (i) => {
      turn(i);
      swell(i, i ? 4 : 6, where === "summit");
      id = setTimeout(() => go(!i), i ? 4000 : 6000);
    };
    world.breathing = where;
    go(true);
    return () => {
      clearTimeout(id);
      world.breathing = null;
      calm();
    };
  }, []);
  return (
    <div className="breathe">
      <i className={inward ? "in" : ""} aria-hidden="true" />
      <p aria-live="off">{inward ? "Breathe in" : "And out"}</p>
      <button onClick={stop}>
        <kbd>B</kbd> Done
      </button>
    </div>
  );
}
export function Mirror({ s, act }) {
  return (
    <>
      <h3>You</h3>
      <Looks look={s.look} pick={(avatar) => act("look", { avatar })} />
      <label className="check">
        Coat
        <select
          value={s.outfit || ""}
          onChange={(e) => act("dress", { outfit: e.target.value || null })}
        >
          <option value="">As the weather asks</option>
          <option value="rain">Raincoat</option>
          <option value="winter">Winter coat</option>
        </select>
      </label>
    </>
  );
}
