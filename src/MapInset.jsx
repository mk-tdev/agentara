import {
  chambers,
  chamberAt,
  ladder,
  lake as mere,
  passages,
  pond,
} from "./caverns.js";
import { rooms, location, about, indoors } from "./rooms.js";
import { ferryAt, toWorld } from "./crossing.js";
import React, { memo } from "react";
import {
  blocks,
  roads,
  piers,
  stream,
  shore,
  lake,
  bounds,
  plaza,
  hut,
  cabins,
  cable,
  pool,
  footpath,
  spur,
} from "./town.js";
import { visitorId, spots, folk } from "./map.js";
import { height } from "./terrain.js";
import { checkpoints } from "./hikes.js";
import { trees } from "./nature.js";

// Which chambers each passage of the cave joins.
const joins = passages.map((p) =>
  [p[0], p.at(-1)].map(([x, , z]) => {
    const far = (c) => Math.hypot((x - c.x) / c.rx, (z - c.z) / c.rz);
    return (
      chamberAt([x, z])?.key ??
      [...chambers].sort((a, b) => far(a) - far(b))[0].key
    );
  }),
);
// A sketch of as much of the cave as you have seen.
const Cave = ({ known }) => {
  const seen = (k) => k === "glow" || known?.[k] != null;
  return (
    <>
      <rect x="-37.6" y="-37.6" width="75.2" height="75.4" fill="#40392f" />
      <g stroke="#d9cbb0" strokeLinecap="round">
        {passages.map(
          (p, k) =>
            joins[k].some(seen) &&
            p
              .slice(1)
              .map((b, i) => (
                <line
                  key={k + "-" + i}
                  x1={p[i][0]}
                  y1={p[i][2]}
                  x2={b[0]}
                  y2={b[2]}
                  strokeWidth={p[i][3] + b[3]}
                />
              )),
        )}
      </g>
      {chambers.map(
        (c) =>
          seen(c.key) && (
            <ellipse
              key={c.key}
              cx={c.x}
              cy={c.z}
              rx={c.rx}
              ry={c.rz}
              fill="#efe4cc"
            >
              <title>{c.name.replace(/^the /, "")}</title>
            </ellipse>
          ),
      )}
      <ellipse
        cx={pond.x}
        cy={pond.z}
        rx={pond.w / 2}
        ry={pond.d / 2}
        fill="#4fc3d0"
      />
      {seen("lake") && (
        <ellipse
          cx={mere.x}
          cy={mere.z}
          rx={mere.rx}
          ry={mere.rz}
          fill="#7fa9b5"
        />
      )}
      {seen("skylight") && (
        <circle
          cx={ladder[0]}
          cy={ladder[1]}
          r="1.3"
          fill="#ffc917"
          stroke="#1d2a30"
          strokeWidth=".4"
        />
      )}
    </>
  );
};
const coast = [];
for (let x = bounds.west; x <= bounds.east; x += 4) coast.push([x, shore(x)]);
const path = (list) =>
  "M" + list.map((p) => p.map((n) => n.toFixed(1)).join(" ")).join("L");
const view = [bounds.west, -150, 304, 238],
  upper = [bounds.west, bounds.north, 304, 238],
  water = [-490, -110, 980, 767],
  sheet = [bounds.west, bounds.north, 304, 460];
// Height lines every 50 meters, traced on a coarse grid.
const contours = [];
for (let h = 50; h <= 300; h += 50) {
  let d = "";
  const q = 4;
  for (let x = bounds.west; x < bounds.east; x += q)
    for (let z = bounds.north; z < -100; z += q) {
      const c = [
          [x, z],
          [x + q, z],
          [x + q, z + q],
          [x, z + q],
        ].map(([a, b]) => [a, b, height(a, b) - h]),
        cut = [];
      c.forEach((a, i) => {
        const b = c[(i + 1) % 4];
        if (a[2] > 0 !== b[2] > 0) {
          const t = a[2] / (a[2] - b[2]);
          cut.push(
            `${(a[0] + (b[0] - a[0]) * t).toFixed(1)} ${(a[1] + (b[1] - a[1]) * t).toFixed(1)}`,
          );
        }
      });
      if (cut.length > 1) d += "M" + cut[0] + "L" + cut[1];
    }
  contours.push(d);
}
// The town plan never changes, so draw it once.
const Plan = memo(() => (
  <>
    <rect
      x={sheet[0]}
      y={sheet[1]}
      width={sheet[2]}
      height={sheet[3]}
      fill="#9cc4cf"
    />
    <path
      d={
        path(coast) + `L${bounds.east} ${sheet[1]}L${bounds.west} ${sheet[1]}Z`
      }
      fill="#dbe5cb"
    />
    <path
      d={trees
        .map(([, x, z]) => `M${x.toFixed(0)} ${z.toFixed(0)}h.1`)
        .join("")}
      stroke="#a9c09a"
      strokeWidth="6"
      strokeLinecap="round"
    />
    {[footpath, spur].map((line, i) => (
      <path
        key={i}
        d={path(line)}
        fill="none"
        stroke="#fff"
        strokeWidth="2"
        strokeDasharray="3 2.5"
      />
    ))}
    <path d={path(stream)} fill="none" stroke="#7fb3c2" strokeWidth="4" />
    {contours.map((d, i) => (
      <path
        key={i}
        d={d}
        stroke={i > 3 ? "#9aa7a4" : "#b3bfa2"}
        strokeWidth="1"
        fill="none"
      />
    ))}
    {Object.values(roads).map((r) => (
      <path
        key={r.name}
        d={path(r.line)}
        fill="none"
        stroke="#fff"
        strokeWidth={r.width + 1}
        strokeLinejoin="round"
        strokeDasharray={r.kind === "dirt" ? "3 2.5" : undefined}
      />
    ))}
    <rect
      x={plaza.x - plaza.w / 2}
      y={plaza.z - plaza.d / 2}
      width={plaza.w}
      height={plaza.d}
      fill="#fff"
    />
    {piers.map((p) => (
      <path
        key={p.key}
        d={
          `M${p.x} ${p.from}V${p.to}` +
          (p.tee ? `M${p.x - p.tee / 2} ${p.to - 1.5}h${p.tee}` : "")
        }
        stroke="#8a6b4c"
        strokeWidth={p.w}
      />
    ))}
    <path
      d={path([cable.from, cable.to])}
      stroke="#1d2a30"
      strokeWidth="1"
      opacity=".65"
    />
    {[cable.from, cable.to].map(([x, z]) => (
      <rect key={z} x={x - 3} y={z - 3} width="6" height="6" fill="#1d2a30" />
    ))}
    <circle
      cx={pool.x}
      cy={pool.z}
      r="4"
      fill="#7fb3c2"
      stroke="#1d2a30"
      strokeWidth="1"
    />
    {checkpoints.map((k) => (
      <path
        key={k}
        transform={`translate(${spots[k][0]} ${spots[k][1]})`}
        d="M0 -6L5.4 3.6H-5.4Z"
        fill={k === "summit" ? "#1d2a30" : "#ffc917"}
        stroke="#1d2a30"
        strokeWidth="1.2"
      />
    ))}
    {[...blocks, ...cabins, { ...hut, key: "hut", kind: "shop" }].map((b) => (
      <rect
        key={b.key}
        x={-b.w / 2}
        y={-b.d / 2}
        width={b.w}
        height={b.d}
        transform={`translate(${b.x} ${b.z}) rotate(${(-b.a * 180) / Math.PI})`}
        fill={b.kind === "home" ? "#a8937d" : "#5d4a3a"}
      />
    ))}
  </>
));
export function MapInset({ s, world }) {
  const visitor = s.people[visitorId],
    room = rooms[world.displayRoom],
    ferry = ferryAt(s.time),
    focus = !s.inside
      ? world.camera || [0, 0]
      : visitor.room === "ferry"
        ? toWorld(ferry, visitor.pos)
        : location(visitor),
    // Out on the lake, unfold a map of the whole of it. Farther still, the
    // map follows you, with the town always marked.
    far = focus[1] > 88 || focus[1] < bounds.north || Math.abs(focus[0]) > 152,
    // Always with room for both you and the town.
    size = Math.max(980, Math.abs(focus[0]) * 1.4, Math.abs(focus[1]) * 1.8),
    wide = !far
      ? null
      : Math.abs(focus[0]) < 440 && focus[1] > -60 && focus[1] < 620
        ? water
        : [
            focus[0] / 2 - size / 2,
            focus[1] / 2 - size * 0.39,
            size,
            size * 0.78,
          ];
  // Everyone from town, and whoever else is visiting.
  const seen = [
    ...about(s),
    ...s.people.flatMap((p, i) =>
      p.guest && p.room !== "away" ? [[p, i]] : [],
    ),
  ];
  const dot = (i) =>
    s.people[i].guest
      ? "#a02c6d"
      : world.selected === i
        ? "#ffc917"
        : folk[i].tourist
          ? "#b4532a"
          : "#1f6f86";
  function navigate(e) {
    const svg = e.currentTarget,
      { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(
        svg.getScreenCTM().inverse(),
      );
    if (room)
      return s.inside && visitor.room === room.key
        ? world.ground([x, y])
        : world.roomCenter([x, y]);
    if (s.inside) world.ground([x, y], true);
    else {
      world.unfollow();
      world.goto([x, y], 60);
    }
  }
  const arrow = ([x, y], size) => (
    <path
      transform={`translate(${x} ${y}) scale(${size}) rotate(${(-world.heading() * 180) / Math.PI})`}
      d="M0 -2.4L1.5 1.8L0 .9L-1.5 1.8Z"
      fill="#ffc917"
      stroke="#1d2a30"
      strokeLinejoin="round"
      strokeWidth=".4"
    />
  );
  if (room) {
    const { w, d, items, key } = room,
      big = key === "cave" ? 4 : 1;
    return (
      <svg
        aria-label="Floor plan"
        role="img"
        onClick={navigate}
        viewBox={[-w / 2 - 0.6, -d / 2 - 0.6, w + 1.2, d + 1.4].join(" ")}
      >
        {key === "cave" && <Cave known={s.delved} />}
        <rect
          x={-w / 2}
          y={-d / 2}
          width={w}
          height={d}
          fill={key === "cave" ? "none" : "#fff"}
          stroke="#5d4a3a"
          strokeWidth=".25"
        />
        {items.map((o, i) => (
          <rect
            key={i}
            x={-o.w / 2}
            y={-o.d / 2}
            width={o.w}
            height={o.d}
            transform={`translate(${o.x} ${o.z}) rotate(${(-o.a * 180) / Math.PI})`}
            fill={o.flat ? "#eee4d4" : "#cdbca6"}
          />
        ))}
        <rect
          x={-0.8 * big}
          y={d / 2 - 0.15 * big}
          width={1.6 * big}
          height={0.4 * big}
          fill="#ffc917"
        />
        {seen.map(
          ([p, i]) =>
            p.room === key && (
              <circle
                key={i}
                cx={p.at?.[0] ?? p.pos[0]}
                cy={p.at?.[1] ?? p.pos[1]}
                r={0.32 * big}
                fill={dot(i)}
                stroke="#fff"
                strokeWidth={0.1 * big}
              />
            ),
        )}
        {s.inside &&
          visitor.room === key &&
          arrow(visitor.pos, big > 1 ? 1.9 : 0.36)}
      </svg>
    );
  }
  return (
    <svg
      viewBox={(wide || (focus[1] < -140 ? upper : view)).join(" ")}
      onClick={navigate}
      role="img"
      aria-label="Town map. Select a point to go there."
    >
      {far && (
        <>
          <rect
            x={wide[0]}
            y={wide[1]}
            width={wide[2]}
            height={wide[3]}
            fill="#c9d9b8"
          />
          <ellipse
            cx={lake.x}
            cy={lake.z}
            rx={lake.rx}
            ry={lake.rz}
            fill="#9cc4cf"
          />
        </>
      )}
      <Plan />
      {s.craft?.map(
        (c, i) =>
          i !== visitor.craft && (
            <circle
              key={i}
              cx={c.x}
              cy={c.z}
              r="2.4"
              fill="#c8472b"
              stroke="#fff"
              strokeWidth="1"
            />
          ),
      )}
      <path
        transform={`translate(${ferry.x} ${ferry.z}) rotate(${180 - (ferry.a * 180) / Math.PI})`}
        d="M0 -9.5L2.8 -5V8H-2.8V-5Z"
        fill="#fff"
        stroke="#1d2a30"
        strokeWidth="1.2"
      />
      {(far ? seen.filter(([p]) => p.guest) : seen)
        .map(([p, i]) => [
          ...(p.room === "ferry" ? toWorld(ferry, p.pos) : location(p)).slice(
            0,
            2,
          ),
          i,
        ])
        .map(([x, z, i]) => (
          <circle
            key={i}
            cx={x}
            cy={z}
            r={world.selected === i || s.people[i].guest ? 5 : 2.6}
            fill={dot(i)}
            stroke="#fff"
            strokeWidth="1"
          />
        ))}
      {s.inside && !visitor.room && visitor.path?.length > 0 && (
        <path
          fill="none"
          stroke="#1d2a30"
          strokeWidth="2"
          strokeDasharray="4 3"
          d={path([visitor.pos, ...visitor.path])}
        />
      )}
      {far && (
        <g>
          <circle
            cx={plaza.x}
            cy={plaza.z}
            r="13"
            fill="#c8472b"
            stroke="#fff"
            strokeWidth="5"
          />
          <text
            x={plaza.x}
            y={plaza.z - 26}
            textAnchor="middle"
            fontSize="38"
            fontWeight="700"
            fill="#1d2a30"
            stroke="#fff"
            strokeWidth="8"
            paintOrder="stroke"
          >
            Town
          </text>
        </g>
      )}
      {arrow(focus, far ? 14 : 4)}
    </svg>
  );
}
