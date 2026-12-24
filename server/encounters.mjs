import { profiles, spots, clock, first } from "../src/map.js";
import { dayOff, asleep } from "./simulation.mjs";
import { weekday } from "../src/almanac.js";
import { permittedText } from "./boundaries.mjs";
import { location } from "../src/rooms.js";
import { minutes } from "../src/hikes.js";

export const turnFormat = [
  'Return one JSON object only: {"action":"talk","say":"your spoken words","feeling":"same","friend":"unsure"}.',
  "Choose action talk to continue, end for your last words, pass for silence, propose to suggest or revise a future meeting, accept or decline to answer the other person’s open offer. Only a spoken acceptance of that offer books it. Do not claim a booking in ordinary talk.",
  'For propose also include "where" (an exact key from places), "when" (24-hour HH:MM), "day" (valley day number, today or tomorrow), and "activity" ("meet" or "walk"). Say the same time and place aloud. Pick your own terms. Leave travel time.',
  "Use feeling warmer, same or cooler for how hearing this person changed your opinion in this conversation. Use friend yes only if you personally consider them a friend, no if you do not, unsure to leave unchanged. These are private. A polite greeting alone need not change anything. Omit say only for pass. Use plain speech, no stage directions or speaker prefix.",
].join(" ");

const normalized = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
export function parseTurn(text) {
  if (typeof text !== "string") return;
  // Older saved prompt overrides may still produce a single command line.
  const legacy = /^(TALK|END|PASS|INVITE|ACCEPT|DECLINE)(?:\s+(.+))?$/is.exec(
    text.trim(),
  );
  let v;
  try {
    v = legacy
      ? { action: legacy[1].toLowerCase(), say: legacy[2] }
      : JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/gi, ""));
  } catch {
    return;
  }
  if (!v || typeof v.action !== "string") return;
  const action = v.action.toLowerCase();
  if (
    !["pass", "end", "talk", "propose", "accept", "decline", "invite"].includes(
      action,
    )
  )
    return;
  if (action !== "pass" && (!permittedText(v.say) || !normalized(v.say)))
    return;
  return { ...v, action, say: action === "pass" ? "" : v.say.trim() };
}
const venues = [
  "park",
  "plaza",
  "pitch",
  "dock",
  "garden",
  "pier",
  "orchard",
  "trailhead",
  "linden",
  "sea",
  "stage",
  "bridge",
  "playground",
  "beach",
  "overlook",
  "jetty",
];
const dayOf = (t) => Math.floor(t / 1440) + 1;
function onDuty(i, t) {
  const p = profiles[i],
    m = t % 1440;
  return (
    p.work &&
    !dayOff(p, i, t) &&
    !(p.work === "school" && [0, 6].includes(weekday(t))) &&
    m >= p.shift - 20 &&
    m < p.shift + p.hours
  );
}
export function meeting(pair, v, t, choices, s) {
  if (
    typeof v.where !== "string" ||
    !Object.hasOwn(choices, v.where) ||
    !Number.isInteger(v.day) ||
    v.day < dayOf(t) ||
    v.day > dayOf(t) + 1 ||
    typeof v.when !== "string" ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(v.when) ||
    !["walk", "meet"].includes(v.activity)
  )
    return;
  const [h, m] = v.when.split(":").map(Number);
  const at = (v.day - 1) * 1440 + h * 60 + m;
  if (
    at <= t ||
    pair.some((i) => {
      const p = profiles[i];
      const lead = minutes(location(s.people[i]), spots[v.where], p.pace);
      if (at - t < Math.ceil(lead) + 5) return true;
      for (let u = at - Math.min(70, Math.ceil(lead)); u <= at + 30; u++)
        if (asleep(p, u % 1440) || onDuty(i, u) || (p.child && u % 1440 > 1140))
          return true;
      return false;
    })
  )
    return;
  return { where: v.where, at, activity: v.activity };
}

// Each conversation has its own persisted shared transcript. Private appraisals
// are stored per observer and never forwarded in the other person's input.
export function conversations({
  m,
  s,
  now,
  jobs,
  ask,
  both,
  record,
  local,
  canHear,
  gathering,
  current,
  closing,
}) {
  m.dialogues ??= [];
  for (const p of m.people) p.bonds ??= {};
  const active = (i) => m.dialogues.find((c) => c.pair.includes(i));
  const valid = (c) =>
    !closing() &&
    canHear(...c.pair) &&
    c.pair.every((i) => {
      const p = s.people[i],
        t = now(),
        plan = current(i);
      return (
        !gathering(i) &&
        p.pose !== "sleep" &&
        !asleep(profiles[i], t % 1440) &&
        (!plan || plan.at - t > 70) &&
        (!onDuty(i, t) || onDuty(i, c.start))
      );
    });
  function close(c, reason) {
    if (!m.dialogues.includes(c)) return;
    m.dialogues = m.dialogues.filter((x) => x !== c);
    for (const i of c.pair) {
      const other = c.pair.find((j) => i !== j);
      m.people[i].next = Math.max(m.people[i].next, now() + 60);
      if (c.count)
        record(i, "outcome", reason, {
          other,
          conversation: c.id,
          turns: c.count,
        });
    }
  }
  function appraise(c, i, j, v, call) {
    if (!c.said.some((x) => x.speaker === j)) return;
    const self = m.people[i],
      b = (self.bonds[j] ??= { spoken: 0, friend: false });
    const before = self.links[j] ?? 0,
      old = b.friend;
    if (b.last !== c.id) {
      b.spoken++;
      b.last = c.id;
    }
    const change = v.feeling === "warmer" ? 1 : v.feeling === "cooler" ? -1 : 0;
    // A long chat is one encounter. Revisions replace, never stack, its effect.
    const previous = c.delta[i] ?? 0;
    if (change !== 0) {
      self.links[j] = Math.min(100, Math.max(-100, before + change - previous));
      c.delta[i] = change;
    }
    if (v.friend === "yes" || v.friend === "no") b.friend = v.friend === "yes";
    self.links[j] ??= before;
    if (self.links[j] !== before || b.friend !== old)
      record(
        i,
        "relationship",
        first(i) +
          " → " +
          profiles[j].name +
          " · affinity " +
          before +
          " → " +
          self.links[j] +
          (old !== b.friend
            ? b.friend
              ? " · considers a friend"
              : " · no longer considers a friend"
            : ""),
        {
          other: j,
          conversation: c.id,
          friend: b.friend,
          before,
          after: self.links[j],
          call,
        },
      );
  }
  function open(i, j, task) {
    if (active(i) || active(j) || i === j || local(i) || local(j)) return;
    const c = {
      id: "social:" + crypto.randomUUID(),
      pair: [i, j],
      task,
      start: now(),
      due: now(),
      speaker: i,
      count: 0,
      said: [],
      delta: {},
    };
    if (!valid(c)) return;
    m.dialogues.push(c);
    turn(c);
    return true;
  }
  function turn(c) {
    if (jobs.has(c.id)) return;
    if (c.pending) return close(c, "Conversation interrupted during restart.");
    if (!valid(c))
      return close(c, "The residents parted or another commitment intervened.");
    if (c.due > now() || jobs.size >= 5) return;
    const i = c.speaker,
      j = c.pair.find((k) => k !== i);
    if (local(i)) return close(c, "Model unavailable.");
    const venuesForPair = c.pair.some((k) => profiles[k].child)
      ? ["park", "playground", "linden"]
      : venues;
    const choices = c.pair.some(current)
      ? {}
      : Object.fromEntries(venuesForPair.map((k) => [k, spots[k][2]]));
    const last = c.said.at(-1);
    const offer = c.offer;
    const turnData = {
      with: profiles[j].name,
      heard: last?.text,
      said: c.said.map((e) => ({
        by: profiles[e.speaker].name,
        words: e.text,
      })),
      relationship: {
        affinity: m.people[i].links[j] ?? 0,
        friend: m.people[i].bonds[j]?.friend ?? false,
        priorConversations:
          (m.people[i].bonds[j]?.spoken ?? 0) -
          Number(m.people[i].bonds[j]?.last === c.id),
      },
      places: choices,
      offer: offer
        ? {
            from: profiles[offer.by].name,
            where: spots[offer.where][2],
            time: clock(offer.at),
            day: dayOf(offer.at),
            activity: offer.activity,
          }
        : null,
      feedback: c.feedback?.[i],
    };
    c.pending = true;
    jobs.add(c.id);
    ask(i, c.count ? "reply" : c.task, turnData, c.id, j)
      .then((answer) => {
        if (!m.dialogues.includes(c)) return;
        c.pending = false;
        if (!valid(c))
          return close(
            c,
            "The residents parted or another commitment intervened.",
          );
        const v = parseTurn(answer.text);
        if (!v) return close(c, answer.reason || "No valid spoken turn.");
        if (
          v.say &&
          c.said.some(
            (e) => e.speaker === i && normalized(e.text) === normalized(v.say),
          )
        )
          return close(c, "Repeated line withheld.");
        appraise(c, i, j, v, answer.call);
        if (v.action === "pass")
          return close(c, first(i) + " chose to leave the conversation.");
        c.count++;
        c.said.push({ speaker: i, text: v.say });
        // Bound only the working transcript. All turns remain in both journals.
        if (c.said.length > 32) c.said.shift();
        const detail = {
          speaker: i,
          conversation: c.id,
          via: answer.via,
          call: answer.call,
          model: answer.model,
          intent: v.action,
        };
        both({ pair: c.pair }, "message", v.say, detail);
        c.feedback = {};
        if (v.action === "propose") {
          const proposal = meeting(c.pair, v, now(), choices, s);
          c.offer = proposal ? { ...proposal, by: i } : null;
          if (proposal)
            both(
              { pair: c.pair },
              "proposal",
              first(i) +
                " proposed a " +
                (proposal.activity === "walk" ? "walk" : "meetup") +
                " at " +
                spots[proposal.where][2] +
                " on day " +
                dayOf(proposal.at) +
                " at " +
                clock(proposal.at) +
                ".",
              { conversation: c.id },
            );
          else
            c.feedback = {
              [i]: "That proposal was not schedulable. No commitment exists.",
              [j]: "The suggested arrangement cannot be booked. No commitment exists.",
            };
        } else if (v.action === "accept" || v.action === "decline") {
          if (offer?.by === j) {
            const ok =
              v.action === "accept" &&
              offer.at > now() &&
              !c.pair.some(current);
            if (ok) {
              const p = {
                id: ++m.sequence,
                pair: [j, i],
                sent: c.start,
                status: "confirmed",
                where: offer.where,
                at: offer.at,
                activity: offer.activity,
                conversation: c.id,
              };
              m.plans.unshift(p);
              both(
                p,
                "plan",
                "Agreed to " +
                  (p.activity === "walk" ? "walk" : "meet") +
                  " at " +
                  spots[p.where][2] +
                  " on day " +
                  dayOf(p.at) +
                  " at " +
                  clock(p.at) +
                  ".",
                { conversation: c.id },
              );
            } else
              both(
                { pair: c.pair },
                "outcome",
                v.action === "decline"
                  ? first(i) + " declined the invitation."
                  : "The offer expired.",
                { conversation: c.id },
              );
            c.offer = null;
          } else
            c.feedback[i] =
              "There was no valid offer from the other person. No booking was made.";
        }
        if (v.action === "end")
          return close(c, first(i) + " ended the conversation.");
        c.speaker = j;
        c.due = now() + 2;
      })
      .catch(() => close(c, "Conversation service interrupted."))
      .finally(() => jobs.delete(c.id));
  }
  return {
    open,
    active,
    step: () => {
      for (const c of [...m.dialogues]) turn(c);
    },
  };
}
