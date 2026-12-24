// Several people can visit at once. Each has a view of the town in which they
// are the visitor, with their own pockets, fishing rod and conversation. The
// clock, the residents, the shops and the boats are the same for everyone.
import { visitorId, folk } from "../src/map.js";

export const sharedKeys = new Set([
  "randomState",
  "world",
  "time",
  "people",
  "speed",
  "events",
  "sky",
  "cafe",
  "vendors",
  "wallets",
  "purses",
  "passes",
  "craft",
  "lift",
  "race",
  "snowmen",
  "lanterns",
  "tolls",
  "guests",
]);
// What belongs to one visitor in the original single-visitor record.
export const personal = (s) =>
  s.guest
    ? s.guest.own
    : Object.fromEntries(Object.entries(s).filter(([k]) => !sharedKeys.has(k)));
export function guestView(town, guest) {
  const people = town.people.slice();
  people[visitorId] = guest.me;
  let drawn, race;
  return new Proxy(town, {
    get(t, k) {
      if (typeof k !== "string") return t[k];
      if (k === "people") return people;
      if (k === "guest") return guest;
      if (k === "base") return t;
      if (k === "wallets")
        return t.wallets?.map((v, i) =>
          i === visitorId ? (t.purses?.[guest.id] ?? 0) : v,
        );
      if (k === "vendors" && t.vendors) {
        const mine = t.passes?.[guest.id] ?? {};
        return Object.fromEntries(
          Object.entries(t.vendors).map(([p, v]) => [
            p,
            { ...v, expires: mine[p] },
          ]),
        );
      }
      // Everyone races the same crew, each with a place of their own.
      if (k === "race") {
        if (!t.race) return null;
        if (drawn !== t.race) {
          drawn = t.race;
          race = Object.create(t.race, {
            me: { value: undefined, writable: true, configurable: true },
          });
        }
        return race;
      }
      return sharedKeys.has(k) ? t[k] : guest.own[k];
    },
    set(t, k, v) {
      if (k === "race" || k === "people") return true;
      if (sharedKeys.has(k)) t[k] = v;
      else guest.own[k] = v;
      return true;
    },
  });
}
const tail = (s) => (s.guest ? "g" + s.guest.id : visitorId);
export const familiar = (s, i) => s.people[i].links[tail(s)] || 0;
export function befriend(s, i) {
  s.people[i].links[tail(s)] = familiar(s, i) + 1;
}
export const guestName = (s) =>
  s.guest ? s.guest.name || "Guest " + s.guest.id : s.called || "A visitor";
// How a resident's own diary refers to whoever they were with.
export const you = (s) => (s.guest ? guestName(s) : s.called || "you");
const lower = (t) => t.charAt(0).toLowerCase() + t.slice(1);
export const publicEvent = ({ published, guest, i }) =>
  published === true && guest == null && i !== visitorId;
// Town news as one visitor reads it: "You" for themselves, a name for others.
export function newsFor(s, viewer, shared = false) {
  // Old saves mix personal diaries, guest purchases and town announcements.
  // Only explicitly public news or this visitor's own activity can cross.
  if (shared)
    return s.events.flatMap((event) => {
      const { i, t, text, guest, said } = event;
      if (viewer.guest && guest === viewer.guest.id)
        return [{ i: visitorId, text: said, t }];
      if (!viewer.guest && i === visitorId) return [{ i, text, t }];
      return publicEvent(event) ? [{ i, text, t }] : [];
    });
  return s.events.map(({ said, ...e }) =>
    viewer.guest
      ? e.guest === viewer.guest.id
        ? { ...e, i: visitorId, text: said }
        : e.i === visitorId
          ? { ...e, i: null, text: guestName(s) + " " + lower(e.text) }
          : e
      : e,
  );
}
export function tell(s, entry) {
  const town = s.base ?? s;
  const item =
    s.guest && entry.i === visitorId
      ? {
          ...entry,
          i: null,
          guest: s.guest.id,
          said: entry.text,
          text: guestName(s) + " " + lower(entry.text),
        }
      : entry;
  town.events = [item, ...town.events].slice(0, 45);
}
// A name other people will read. Nobody passes for a resident.
export function properName(text) {
  if (typeof text !== "string") return null;
  const name = text.normalize("NFKC").trim().replace(/\s+/g, " ");
  if (!/^[\p{L}\p{M}][\p{L}\p{M}'’. -]{1,23}$/u.test(name)) return null;
  const same = (a) => a.toLowerCase() === name.toLowerCase();
  return folk.some((p) => p && same(p.name)) ? null : name;
}
