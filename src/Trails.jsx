import React from "react";
import { Check } from "lucide-react";
import { hikes, checkpoints, elevation } from "./hikes.js";
import { places } from "./places.js";
import { spots } from "./map.js";
import { about } from "./rooms.js";

// The climb drawn to scale, with a mark at each checkpoint.
function Profile({ hike, stamps }) {
  const w = 308,
    h = 96,
    top = Math.max(...hike.profile.map((p) => p[1])) * 1.12,
    x = (d) => (d / hike.length) * w,
    y = (v) => h - 2 - (v / top) * (h - 12);
  const line = hike.profile
    .filter((_, i, l) => i % 5 === 0 || i === l.length - 1)
    .map(([d, v]) => `${x(d).toFixed(1)} ${y(v).toFixed(1)}`)
    .join("L");
  return (
    <svg
      className="profile"
      viewBox={`-6 0 ${w + 12} ${h}`}
      role="img"
      aria-label={`Elevation along the ${hike.name}, climbing ${Math.round(hike.climb)} meters`}
    >
      <path d={`M0 ${h}L${line}L${w} ${h}Z`} fill="#c9dadd" />
      <path d={`M${line}`} fill="none" stroke="#1f6f86" strokeWidth="2" />
      {hike.stops.map((s, i) => (
        <circle
          key={i}
          cx={x(s.at)}
          cy={y(s.y)}
          r="4.5"
          fill={stamps[s.key] != null ? "#ffc917" : "#f8faf9"}
          stroke="#1d2a30"
          strokeWidth="1.6"
        />
      ))}
    </svg>
  );
}
export function Trails({ s, open, walk }) {
  const stamps = s.stamps || {},
    count = checkpoints.filter((k) => stamps[k] != null).length;
  return (
    <>
      <p className="story">
        {count === checkpoints.length
          ? "All seven stamps. You have walked the whole mountain."
          : count
            ? `${count} of ${checkpoints.length} stamps collected.`
            : "Reach a checkpoint on foot to collect its stamp."}
      </p>
      {hikes.map((hike) => (
        <section className="hike" key={hike.key}>
          <h4>{hike.name}</h4>
          <p>
            {hike.grade}, {Math.round(hike.length / 10) * 10} m
            {hike.key === "summit" ? " each way" : " round trip"}, climbs{" "}
            {Math.round(hike.climb / 10) * 10} m
          </p>
          <Profile hike={hike} stamps={stamps} />
          <p className="quiet">{hike.about}</p>
          <ol>
            {hike.stops
              .slice(0, hike.key === "falls" ? -1 : undefined)
              .map((t) => {
                const n = about(s).filter(
                  ([p]) =>
                    !p.moving &&
                    (p.room || t.key) === t.key &&
                    p.last === t.key,
                ).length;
                return (
                  <li key={t.key}>
                    <button className="row" onClick={() => open(t.key)}>
                      <i
                        className={stamps[t.key] != null ? "stamp on" : "stamp"}
                      >
                        {stamps[t.key] != null && <Check size={14} />}
                      </i>
                      <span>
                        <b>{places[t.key].title}</b>
                        {n > 0 && (
                          <small>
                            {n} {n === 1 ? "person" : "people"} there now
                          </small>
                        )}
                      </span>
                      <em>{elevation(t.key)} m</em>
                    </button>
                  </li>
                );
              })}
          </ol>
          <button
            className="way"
            onClick={() => walk(hike.key === "summit" ? "summit" : "falls")}
          >
            {hike.key === "summit" ? "Hike to the summit" : "Hike to the falls"}
          </button>
        </section>
      ))}
    </>
  );
}
export const isCheckpoint = (k) => checkpoints.includes(k) && !!spots[k];
