// What visitors say to one another, privately or to everyone here. Lines are
// held in memory while the people in them are around, and never saved.
import { guestName } from "./guests.mjs";

const longest = 300,
  kept = 60,
  burst = 8,
  within = 15000;
const muted = (v, id) => !!v.muted?.includes(id);

export function voices(online) {
  const threads = new Map(),
    pace = new Map();
  let n = 0;
  const key = (a, b) =>
    b === "all" ? "all" : Math.min(a, b) + "-" + Math.max(a, b);
  const hears = (g, line) =>
    line.from === g.id ||
    ((line.to === g.id || (line.to === "all" && line.at >= (g.since ?? 0))) &&
      !muted(g.v, line.from));
  // Returns the line and who should hear it, or the reason it was not said.
  function say(g, to, text, now = Date.now()) {
    if (to !== "all" && !Number.isInteger(to))
      return { error: "Choose who to talk to." };
    if (typeof text !== "string" || !text.isWellFormed())
      return { error: "Write something first." };
    const said = text
      .replace(/[\p{Cc}\p{Cf}\s]+/gu, (m) => (m === "\u200d" ? m : " "))
      .trim();
    if (!said) return { error: "Write something first." };
    if (said.length > longest)
      return { error: "Keep it under " + longest + " letters." };
    const others = online().filter((q) => q !== g);
    if (to !== "all" && !others.some((q) => q.id === to))
      return { error: "They have left the valley." };
    if (muted(g.v, to)) return { error: "Unmute them to talk." };
    const recent = (pace.get(g.id) ?? []).filter((t) => now - t < within);
    if (recent.length >= burst)
      return { error: "That was a lot at once. Wait a moment." };
    pace.set(g.id, [...recent, now]);
    const line = {
        n: ++n,
        from: g.id,
        name: guestName(g.v),
        to,
        text: said,
        at: now,
      },
      k = key(g.id, to);
    threads.set(k, [...(threads.get(k) ?? []), line].slice(-kept));
    return { line, to: [g, ...others.filter((q) => hears(q, line))] };
  }
  // Everything one visitor may still read, oldest first.
  const heard = (g) =>
    [...threads.values()]
      .flat()
      .filter((l) => hears(g, l))
      .sort((a, b) => a.n - b.n);
  function mute(g, id, on) {
    if (!Number.isInteger(id) || id < 0 || id === g.id) return false;
    const list = (g.v.muted ?? []).filter((q) => q !== id);
    g.v.muted = on ? [...list, id].slice(-200) : list;
    return true;
  }
  // Private words go when either person does.
  function forget(id) {
    pace.delete(id);
    for (const k of threads.keys())
      if (k !== "all" && k.split("-").includes(String(id))) threads.delete(k);
    if (!online().length) threads.clear();
  }
  return { say, heard, mute, forget };
}
