import { rooms, location } from "./rooms.js";
import React from "react";
import { blocks, roads, piers, dunes } from "./town.js";
import { visitorId } from "./map.js";

export function MapInset({ s, world }) {
  const visitor = s.people[visitorId];
  const room = rooms[world.displayRoom];
  const focus = s.inside ? location(visitor) : world.camera || [0, 0];
  function navigate(e) {
    const svg = e.currentTarget;
    const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      svg.getScreenCTM().inverse(),
    );
    if (room) {
      if (s.inside && visitor.room === room.key) world.ground([x, y]);
      else world.roomCenter([x, y]);
      return;
    }
    if (s.inside) world.ground([x, y], true);
    else world.goto([x, y]);
  }
  function marker([x, y], size) {
    return (
      <g
        transform={`translate(${x} ${y}) scale(${size}) rotate(${(-world.heading() * 180) / Math.PI})`}
      >
        <path
          d="M0 -2.5L1 1L0 .56L-1 1Z"
          fill="#48ffb1"
          stroke="#05362f"
          strokeLinejoin="round"
          strokeWidth=".34"
        />
      </g>
    );
  }
  if (room) {
    const { w, d, items, key } = room;
    return (
      <div className="panel inset">
        <svg
          aria-label="Room floor plan"
          role="img"
          onClick={navigate}
          viewBox={[-w / 2 - 0.4, -d / 2 - 0.4, w + 0.8, d + 0.8].join(" ")}
        >
          <rect x={-w / 2} y={-d / 2} width={w} height={d} fill="#f6d9a7" />
          {items.map(({ x, z, w, d }, i) => (
            <rect
              key={i}
              x={x - w / 2}
              y={z - d / 2}
              width={w}
              height={d}
              rx=".12"
              fill="#ad7457"
            />
          ))}
          <rect
            x="-.85"
            y={d / 2 - 0.14}
            width="1.7"
            height=".5"
            fill="#74ffd4"
          />
          {s.people
            .slice(0, visitorId)
            .map(
              (p, i) =>
                p.room === key && (
                  <circle
                    key={i}
                    cx={world.anchors[i].x}
                    cy={world.anchors[i].z}
                    r=".33"
                    fill="white"
                    stroke="#123839"
                    strokeWidth=".12"
                  />
                ),
            )}
          {s.inside && visitor.room === key && marker(visitor.pos, 0.45)}
        </svg>
      </div>
    );
  }
  return (
    <div className="panel inset">
      <svg
        viewBox="-75 -68 134 119"
        onClick={navigate}
        role="img"
        aria-label="Town map with residents and walking route"
      >
        <path d="M-70 -63H50L-14.55 36H-70Z" fill="#cfbc94" />
        <path d="M-37 -63h6v99h-6" fill="#177784" />
        <rect x="-68" y="-14" width="30" height="26" fill="#67964d" />
        <ellipse cx="-60" cy="-7" rx="4" ry="3" fill="#177784" />
        <g transform="translate(8.85 0) rotate(33)">
          {dunes.map(([z, w, d]) => (
            <ellipse key={z} cx="0" cy={z} rx={d} ry={w} fill="#f2cf86" />
          ))}
        </g>
        {piers.map(([x, w, l]) => (
          <rect
            x={x - w / 2}
            key={x}
            y={36}
            width={w}
            height={l}
            fill="#b38a62"
          />
        ))}
        {roads.map(([x, z, u, v], i) => (
          <path
            key={i}
            d={"M" + x + " " + z + "L" + u + " " + v}
            stroke="#f8edcd"
            strokeWidth="4"
          />
        ))}
        {blocks.map(({ key, x, z, w, d, kind }) => (
          <rect
            key={key}
            x={x - w / 2}
            y={z - d / 2}
            width={w}
            height={d}
            fill={kind === "home" ? "#997454" : "#a75540"}
          />
        ))}
        <path
          fill="#a75540"
          d="M-4 -14h8v6h-8zM-15 -3l7 -5 3 5-7 5zM7 -11l7 3-2 4-7-3z"
        />
        <circle cx="-1" cy=".3" r="2.2" fill="#177784" />
        {s.people
          .slice(0, visitorId)
          .map(location)
          .map(([x, z], i) => (
            <circle
              key={i}
              cx={x}
              cy={z}
              r="1.42"
              fill={world.selected === i ? "#ffb300" : "#fff"}
              stroke="#2b4044"
              strokeWidth=".58"
            />
          ))}
        {s.inside && !visitor.room && visitor.path.length > 0 && (
          <polyline
            fill="none"
            stroke="#004f49"
            strokeWidth="1.55"
            strokeLinejoin="round"
            points={[visitor.pos, ...visitor.path]
              .map((p) => p.join(","))
              .join(" ")}
          />
        )}
        {marker(focus, 3.1)}
      </svg>
    </div>
  );
}
