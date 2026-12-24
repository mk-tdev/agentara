import { visitorId } from "./residents.js";
// Everybody who takes up room. On the server other visitors live beside the
// roster in `guests`. In the browser they are already in the list of people.
const lists = new WeakMap();
export function everyone(s) {
  const g = s.guests;
  if (!g || g.length < 2) return s.people;
  if (!lists.has(g)) {
    const roster = g[0].s.people;
    lists.set(g, [...roster, ...g.slice(1).map((v) => v.me)]);
  }
  return lists.get(g);
}
// A visitor who is looking on from above is not standing in anyone's way.
export function absent(s, q) {
  if (!s.guests) return q === s.people[visitorId] && !s.inside;
  const v = s.guests.find((v) => v.me === q);
  return !!v && !v.s.inside;
}
// Is another visitor out in this boat?
export const crewed = (s, k) =>
  everyone(s).some(
    (q) => q !== s.people[visitorId] && q.room === "lake" && q.craft === k,
  );
