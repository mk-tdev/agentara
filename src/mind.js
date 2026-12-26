// What the owner's picture says about a resident. A journal of hundreds of
// lines becomes a few dozen thoughts, sorted into the parts of one brain.
import { profiles, spots, first } from "./map.js";

export const lobes = {
  people: { name: "People", color: "#ff9b85", home: [0.52, -0.4] },
  memories: { name: "Memories", color: "#ffd666", home: [-0.46, -0.44] },
  places: { name: "Places", color: "#9fd68a", home: [-0.58, 0.42] },
  wants: { name: "Wishes", color: "#7cc4ea", home: [0.56, 0.42] },
  private: { name: "Never said aloud", color: "#c9a7ec", home: [0, 0.68] },
};
export const feeling = (n = 0) =>
  n >= 60
    ? "very close"
    : n >= 30
      ? "close"
      : n >= 10
        ? "friendly"
        : n > -5
          ? "neutral"
          : n > -20
            ? "wary"
            : "at odds";
const blend = (a, b, k) =>
  "rgb(" + a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(" ") + ")";
export const warmth = (n = 0) =>
  blend(
    [190, 186, 204],
    n < 0 ? [38, 82, 190] : [240, 78, 52],
    Math.min(1, Math.abs(n) / 45),
  );
export const clock = (t) =>
  String(Math.floor(t / 60) % 24).padStart(2, "0") +
  ":" +
  String(Math.floor(t) % 60).padStart(2, "0");
export function when(at, now) {
  const ago = Math.floor(now) - at,
    days = Math.floor(now / 1440) - Math.floor(at / 1440);
  if (ago >= 0 && ago < 2) return "just now";
  if (ago >= 0 && ago < 60) return Math.round(ago) + " min ago";
  return (
    (days === 0
      ? "today "
      : days === 1
        ? "yesterday "
        : days === -1
          ? "tomorrow "
          : "day " + (Math.floor(at / 1440) + 1) + ", ") + clock(at)
  );
}
export const placeName = (k) => spots[k]?.[2] ?? "";
const cap = (s) => s && s[0].toUpperCase() + s.slice(1);
const byName = new Map(profiles.map((p, i) => [p.name, i]));
// A thread between two people ended for a reason only a machine cares about.
const dull =
  /withheld|Model unavailable|commitment intervened|Safety check|Budget|provider|interrupted during restart|reply\.$|chose to leave the conversation|ended the conversation/i;

// "Arrived", "Came home" and "Started work" all say the same thing: was here.
export function whereabouts(note, home) {
  if (note === "Came home") return placeName(home);
  return (
    /^Arrived at (.+?)\.?$/.exec(note)?.[1] ??
    /^Started work at (.+?)\.?$/.exec(note)?.[1] ??
    null
  );
}
export function entries(journal) {
  const seen = new Map();
  for (const [channel, s] of Object.entries(journal?.summaries ?? {}))
    for (const h of s.highlights ?? [])
      seen.set(h.id, { id: h.id, at: h.at, channel, note: h.line });
  for (const e of [...(journal?.evidence ?? []), ...(journal?.recent ?? [])])
    seen.set(e.id, {
      id: e.id,
      at: e.at,
      channel: e.channel,
      kind: e.kind,
      note: e.note,
    });
  return [...seen.values()].sort((a, b) => a.at - b.at || a.id - b.id);
}
const spoken = (note) => {
  const m = /^([^:]{3,40}): (.+)$/s.exec(note);
  return m && byName.has(m[1])
    ? { speaker: byName.get(m[1]), text: m[2] }
    : null;
};
const longest = (list) =>
  list.reduce((a, b) => (b.text.length > a.text.length ? b : a)).text;

// Every bubble: { key, lobe, label, weight 0..1, who, face, at, entries }.
export function thoughts(i, mind, data) {
  const me = profiles[i],
    p = data.people[i],
    now = data.time,
    out = [],
    fresh = (at) => Math.max(0, 1 - (now - at) / 2880);
  const add = (lobe, key, v) => out.push({ lobe, key, entries: [], ...v });

  // People. Closer hearts and longer histories take up more room.
  const known = new Set([
    ...me.family,
    ...me.ties.map((t) => t.i),
    ...Object.keys(p.links ?? {}).map(Number),
  ]);
  known.delete(i);
  const ranked = [...known]
    .map((k) => {
      const link = p.links?.[k] ?? 0,
        bond = p.bonds?.[k] ?? {},
        talks = bond.spoken ?? 0;
      return {
        k,
        link,
        bond,
        weight: Math.min(
          1,
          0.3 +
            Math.abs(link) / 90 +
            Math.min(0.25, talks * 0.05) +
            (me.family.includes(k) ? 0.12 : 0),
        ),
      };
    })
    .filter((v) => v.link || v.bond.spoken || known.size < 8)
    .sort((a, b) => b.weight - a.weight || a.k - b.k)
    .slice(0, 15);
  for (const { k, link, bond, weight } of ranked)
    add("people", "p" + k, {
      who: k,
      face: k,
      label: first(k),
      weight,
      link,
      bond,
    });
  for (const { k, bond } of ranked)
    if (bond.impression)
      add("private", "i" + k, {
        who: k,
        label: "“" + bond.impression + "”",
        weight: 0.45,
        entries: [{ at: bond.updated, text: bond.impression }],
      });

  // The journal, with one conversation as one memory.
  const places = new Map(),
    talks = new Map(),
    met = new Map(),
    projects = new Map(),
    project = p.project ?? mind?.ambitions?.project;
  for (const e of entries(mind?.journal)) {
    const other = /^pair-(\d+)$/.exec(e.channel)?.[1];
    if (other != null) {
      const k = Number(other),
        list = talks.get(k) ?? [];
      talks.set(k, list);
      let talk = list.at(-1);
      if (!talk || e.at - talk.until > 45)
        list.push((talk = { from: e.at, lines: [], notes: [] }));
      talk.until = e.at;
      const line = spoken(e.note);
      if (line) talk.lines.push({ at: e.at, ...line });
      else if (!dull.test(e.note))
        talk.notes.push({
          at: e.at,
          text: cap(e.note.replace(/^With [^·]+ · /, "")),
        });
      continue;
    }
    if (e.channel.startsWith("visitor")) {
      add("memories", "v" + e.id, {
        label: "A visitor: “" + e.note.replace(/^[^:]*: /, "") + "”",
        at: e.at,
        weight: 0.35 + fresh(e.at) * 0.35,
        entries: [{ at: e.at, text: e.note }],
        kind: "visitor",
      });
      continue;
    }
    const here = whereabouts(e.note, me.home);
    if (here) {
      const v = places.get(here) ?? { count: 0, entries: [] };
      v.count++;
      v.entries.push({ at: e.at, text: cap(e.note) });
      places.set(here, v);
      continue;
    }
    const friend = /^Caught up with (\S+)/.exec(e.note)?.[1];
    if (friend) {
      const v = met.get(friend) ?? [];
      v.push({ at: e.at, text: e.note });
      met.set(friend, v);
      continue;
    }
    // Feelings show as people, and setting out shows as the place itself.
    if (
      ["decision", "relationship"].includes(e.kind) ||
      /^(Heading|Chose|Left free|Stayed|Set out)| → .* · affinity /.test(e.note)
    )
      continue;
    const title = /“(.+?)”/.exec(e.note)?.[1];
    if (e.channel === "private" && title) {
      const v = projects.get(title) ?? [];
      v.push({ at: e.at, text: e.note });
      projects.set(title, v);
      continue;
    }
    add(e.kind === "reflection" ? "private" : "memories", "e" + e.id, {
      label: cap(e.note),
      at: e.at,
      weight: 0.25 + fresh(e.at) * 0.35,
      entries: [{ at: e.at, text: cap(e.note) }],
      kind: /^Bought/.test(e.note) ? "bought" : e.kind,
    });
  }
  for (const [k, list] of talks)
    for (const talk of list) {
      if (!talk.lines.length && !talk.notes.length) continue;
      add("memories", "t" + k + "-" + talk.from, {
        who: k,
        kind: "talk",
        at: talk.until,
        label: talk.lines.length
          ? "“" + longest(talk.lines) + "”"
          : talk.notes.at(-1).text,
        weight: Math.min(
          1,
          0.4 + talk.lines.length * 0.05 + fresh(talk.until) * 0.3,
        ),
        entries: [...talk.lines, ...talk.notes].sort((a, b) => a.at - b.at),
      });
    }
  for (const [name, list] of met) {
    const who = profiles.findIndex(
      (v, k) => known.has(k) && v.name.split(" ")[0] === name,
    );
    const guess =
      who < 0 ? profiles.findIndex((v) => v.name.split(" ")[0] === name) : who;
    add("memories", "m" + name, {
      who: guess < 0 ? undefined : guess,
      kind: "met",
      at: list.at(-1).at,
      label:
        "Ran into " +
        name +
        (list.length > 1 ? ", " + list.length + " times" : ""),
      weight:
        0.08 + Math.min(0.2, list.length * 0.05) + fresh(list.at(-1).at) * 0.12,
      entries: list,
    });
  }
  const most = Math.max(1, ...[...places.values()].map((v) => v.count));
  for (const [name, v] of [...places]
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 8))
    add("places", "w" + name, {
      label: cap(name),
      count: v.count,
      weight: 0.3 + (0.55 * v.count) / most,
      entries: v.entries,
    });

  // What they are after.
  if (me.goal)
    add("wants", "goal", {
      label: me.goal,
      kind: "goal",
      weight: 0.85,
      entries: [],
    });
  if (project?.title && !/abandoned/.test(project.status))
    add("wants", "project", {
      label: project.title,
      kind: "project",
      project,
      weight: 0.8,
      entries: projects.get(project.title) ?? [],
    });
  for (const [title, list] of projects)
    if (title !== project?.title)
      add("private", "o" + title, {
        label: "An old idea: " + title,
        at: list.at(-1).at,
        weight: 0.35,
        entries: list,
      });
  for (const plan of data.plans ?? [])
    if (plan.pair.includes(i) && plan.ended == null)
      add("wants", "plan" + plan.id, {
        who: plan.pair.find((k) => k !== i),
        kind: "plan",
        plan,
        at: plan.at,
        label:
          (plan.activity === "walk" ? "Walk with " : "Meet ") +
          first(plan.pair.find((k) => k !== i)),
        weight: 0.65,
      });
  for (const plan of data.community?.trips ?? [])
    if (plan.visitor != null && plan.organizer === i && plan.ended == null)
      add("wants", "trip" + plan.id, {
        kind: "plan",
        plan,
        at: plan.at,
        label: plan.status === "together" ? "With a visitor" : "Meet a visitor",
        weight: 0.75,
      });

  const keep = { memories: 20, private: 8, wants: 8 };
  return Object.keys(lobes).flatMap((k) => {
    const mine = out.filter((v) => v.lobe === k);
    return keep[k]
      ? mine
          .sort((a, b) => b.weight - a.weight || (a.key < b.key ? -1 : 1))
          .slice(0, keep[k])
      : mine;
  });
}

// The whole brain, seen from the side. Flatter underneath, as they are.
export function skull(w, h) {
  const rx = Math.min(w * 0.46, h * 0.56),
    ry = Math.min(h * 0.41, Math.max(rx * 0.76, Math.min(rx * 1.3, h * 0.36)));
  return { x: w / 2, y: h * 0.485, rx, ry };
}
const out = (s, x, y) =>
  Math.hypot((x - s.x) / s.rx, (y - s.y) / (y > s.y ? s.ry * 0.92 : s.ry));

// Settle the bubbles inside it. A bubble that was there a moment ago starts
// from where it was, so the picture grows rather than reshuffles.
export function pack(list, s, hole, before = {}, still = true) {
  const room = Math.PI * s.rx * s.ry * 0.57 - Math.PI * hole * hole,
    ask = list.reduce((n, v) => n + Math.PI * (0.35 + v.weight) ** 2, 0),
    unit = Math.min(Math.sqrt(room / Math.max(ask, 0.1)), s.ry * 0.21),
    turn = {};
  const nodes = list.map((v) => {
    const r = Math.max(12, unit * (0.35 + v.weight)),
      n = (turn[v.lobe] = (turn[v.lobe] ?? -1) + 1),
      [hx, hy] = lobes[v.lobe].home,
      home = [s.x + hx * s.rx, s.y + hy * s.ry],
      old = before[v.key];
    return {
      ...v,
      r,
      home,
      x: old?.x ?? home[0] + Math.cos(n * 2.4) * Math.sqrt(n) * unit * 0.7,
      y: old?.y ?? home[1] + Math.sin(n * 2.4) * Math.sqrt(n) * unit * 0.7,
    };
  });
  // A brain that has already settled only makes room for what is new.
  const settled =
      still && nodes.filter((v) => before[v.key]).length > nodes.length / 2,
    turns = settled ? 120 : 320;
  for (let k = 0; k < turns; k++) {
    const pull = (settled ? 0.003 : 0.03) * (1 - k / turns);
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      a.x += (a.home[0] - a.x) * pull;
      a.y += (a.home[1] - a.y) * pull;
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j],
          gap = a.r + b.r + (a.lobe === b.lobe ? 5 : 12),
          dx = b.x - a.x || 0.01 * (i - j),
          dy = b.y - a.y || 0.013,
          d = Math.hypot(dx, dy);
        if (d >= gap) continue;
        const f = (gap - d) / d / 2;
        a.x -= dx * f;
        a.y -= dy * f;
        b.x += dx * f;
        b.y += dy * f;
      }
      const dx = a.x - s.x || 0.1,
        dy = a.y - s.y || 0.1,
        d = Math.hypot(dx, dy),
        clear = hole + a.r + 10;
      if (d < clear) {
        a.x = s.x + (dx / d) * clear;
        a.y = s.y + (dy / d) * clear;
      }
      const inner = { ...s, rx: s.rx - a.r - 2, ry: s.ry - a.r - 2 },
        far = out(inner, a.x, a.y);
      if (far > 1) {
        a.x = s.x + (a.x - s.x) / far;
        a.y = s.y + (a.y - s.y) / far;
      }
    }
  }
  return nodes;
}
// The folds underneath. Each belongs to whichever thought lies nearest, so a
// lobe spreads as there is more in it. Bare folds are room to grow.
export function folds(nodes, s) {
  const step = s.rx / 9.5,
    list = [];
  for (let q = -8; q <= 8; q++)
    for (let c = -11; c <= 11; c++) {
      const x = s.x + (c + (q & 1) / 2) * step,
        y = s.y + q * step * 0.87;
      if (out(s, x, y) > 1) continue;
      let lobe = "memories",
        best = Infinity;
      for (const v of nodes) {
        const d = Math.hypot(v.x - x, v.y - y) - v.r;
        if (d < best) ((best = d), (lobe = v.lobe));
      }
      if (!nodes.length)
        for (const [k, l] of Object.entries(lobes)) {
          const d = Math.hypot(
            s.x + l.home[0] * s.rx - x,
            s.y + l.home[1] * s.ry - y,
          );
          if (d < best) ((best = d), (lobe = k));
        }
      list.push({
        x,
        y,
        r: step * 0.74,
        lobe,
        bare: best > step * 0.42,
        turn: (q * 7 + c * 13) & 3,
      });
    }
  return list;
}

// Faces step aside for each other but stay near where they really stand.
export function settle(points, size, w, h, top = 0) {
  const at = points.map(([x, y]) => [
    Math.max(size * 0.7, Math.min(w - size * 0.7, x)),
    Math.max(top + size * 0.7, Math.min(h - size * 0.7, y)),
  ]);
  const home = at.map((p) => [...p]);
  for (let k = 0; k < 60; k++)
    for (let i = 0; i < at.length; i++) {
      const a = at[i];
      a[0] += (home[i][0] - a[0]) * 0.05;
      a[1] += (home[i][1] - a[1]) * 0.05;
      for (let j = i + 1; j < at.length; j++) {
        const b = at[j],
          dx = b[0] - a[0] || Math.cos(i * 2.4 + j) * 0.1,
          dy = b[1] - a[1] || Math.sin(i * 2.4 + j) * 0.1,
          d = Math.hypot(dx, dy);
        if (d >= size) continue;
        const f = ((size - d) / d) * 0.5;
        a[0] -= dx * f;
        a[1] -= dy * f;
        b[0] += dx * f;
        b[1] += dy * f;
      }
    }
  return at;
}

export const doing = (p) =>
  /asleep|going up to bed/i.test(p.status) ||
  (p.routine?.kind === "sleep" && p.place && p.place === p.routine.place)
    ? "asleep"
    : /ferry|rowing|crossing the lake/i.test(p.status)
      ? "afloat"
      : /^riding to/i.test(p.status)
        ? "riding"
        : p.target
          ? "walking"
          : "there";

// The town in one breath, for the top of the picture.
export function soon(data) {
  return (data.plans ?? []).filter(
    (p) =>
      p.ended == null &&
      !["invited", "declined"].includes(p.status) &&
      p.at - data.time < 60,
  );
}
export function headline(data) {
  const talking = data.dialogues.length,
    meeting = soon(data).length,
    asleep = data.people.filter((p) => doing(p) === "asleep").length;
  if (asleep >= 30 && !talking) return "Nearly everyone is asleep.";
  const parts = [];
  if (talking === 1)
    parts.push(
      data.dialogues[0].pair.map(first).join(" and ") + " are talking",
    );
  if (talking > 1) parts.push(talking + " conversations are going on");
  if (meeting)
    parts.push(
      (meeting === 1 ? "one meeting is" : meeting + " meetings are") +
        " coming together",
    );
  if (!parts.length)
    return data.speed
      ? "A quiet moment. Everyone is getting on with their day."
      : "The valley is paused.";
  return cap(parts.join(", and ")) + ".";
}

// Only what somebody would tell a friend about. Footsteps are left out.
export function stories(data, limit = 4) {
  const told = new Set(),
    out = [];
  for (const { actor, minute, detail: d } of data.feed) {
    let text;
    const other = d.other;
    if (d.kind === "plan") text = d.text;
    else if (d.kind === "outcome" && !dull.test(d.text)) text = d.text;
    else if (d.kind === "relationship" && d.after !== d.before)
      text =
        first(actor) +
        (d.after > d.before ? " warmed to " : " cooled toward ") +
        first(other) +
        (d.impression ? ": “" + d.impression + "”" : ".");
    else if (d.kind === "reflection") text = first(actor) + ": " + d.text;
    else if (d.kind === "activity" && /^(Bought|Caught up with)/.test(d.text))
      text = first(actor) + " " + d.text[0].toLowerCase() + d.text.slice(1);
    else if (["letter", "notice", "relay", "visitor"].includes(d.kind))
      text = first(actor) + ": " + d.text;
    if (!text) continue;
    // "Agreed to meet" says nothing about who.
    if (["plan", "outcome"].includes(d.kind) && !text.includes(first(actor)))
      text =
        [actor, other]
          .filter((k) => k != null)
          .map(first)
          .join(" and ") +
        ": " +
        text;
    const key = d.plan ? "plan" + d.plan + d.kind : text;
    if (told.has(key)) continue;
    told.add(key);
    out.push({
      key: key + minute,
      minute,
      text,
      who: other == null ? [actor] : [actor, other],
    });
    if (out.length === limit) break;
  }
  return out;
}

// Ready-made groups. Live ones first, since they will not wait.
export function circles(data) {
  const out = data.dialogues.map((c) => ({
    name: "Talking now",
    who: c.pair,
    live: true,
  }));
  for (const p of soon(data))
    out.push({
      name: "Meeting at " + placeName(p.where),
      who: p.members ?? p.pair,
      live: true,
    });
  const homes = new Map(),
    jobs = new Map();
  profiles.forEach((p, i) => {
    for (const [map, key] of [
      [homes, p.home],
      [jobs, p.work],
    ])
      if (key) map.set(key, [...(map.get(key) ?? []), i]);
  });
  for (const [k, who] of homes)
    if (who.length > 1) out.push({ name: cap(placeName(k)), who, home: true });
  for (const [k, who] of jobs)
    if (who.length > 1)
      out.push({ name: cap(placeName(k)) || cap(k), who, work: true });
  return out;
}
// Everybody a group could have between them, strongest first.
export function ties(who, people) {
  const out = [];
  who.forEach((a, x) =>
    who.slice(x + 1).forEach((b) => {
      const there = people[a].links?.[b] ?? 0,
        back = people[b].links?.[a] ?? 0,
        met = people[a].bonds?.[b]?.spoken || people[b].bonds?.[a]?.spoken;
      if (there || back || met)
        out.push({ a, b, there, back, n: (there + back) / 2 });
    }),
  );
  return out.sort((x, y) => Math.abs(y.n) - Math.abs(x.n));
}
