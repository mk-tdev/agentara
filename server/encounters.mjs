import { draw } from "./entropy.mjs";
import { profiles, spots, clock, first } from "../src/map.js";
import { dayOff, asleep } from "./simulation.mjs";
import { weekday } from "../src/almanac.js";
import { permittedText } from "./boundaries.mjs";
import { canAttend, preparing } from "./commitments.mjs";
import {
  shift,
  standing,
  onTheirMind,
  disposition,
  experience,
} from "./bonds.mjs";

export const turnFormat = [
  'Return one JSON object only: {"action":"talk","say":"your spoken words","feeling":"same","friend":"unsure","impression":""}.',
  "Choose action talk to continue, end for your last words, pass for silence, propose to suggest or change a meeting, accept or decline to answer the other person’s open offer. Only a spoken acceptance of that offer books it. Do not claim a booking in ordinary talk.",
  'To make a plan, use action propose with "slot" set to a letter from openings, and say that same day, time and place aloud in your own way. You may set your own terms instead with "where" (a key from places), "when" (24-hour HH:MM) and "day" (valley day number, today or tomorrow). Add "activity": "meet" or "walk". If openings is empty, do not propose.',
  "When existingAgreement is present you can propose a replacement. The original remains until both agree. To withdraw in person choose action withdraw and include its exact id and revision. lastMeeting is your own experience. You do not know why someone was absent unless they told you. Decide for yourself whether to discuss it or make another plan.",
  "feeling is how hearing this person changed your opinion of them in this conversation: much warmer, warmer, same, cooler or much cooler. Kindness, a shared joke, being remembered or real help warms people. Being brushed off, nagged, contradicted or let down cools them. Plain small talk is same. friend is yes only if you personally count them as a friend, no if you do not, unsure to leave it as it is. impression is at most 12 words you would never say aloud about how you see them now, or empty. All three are private. Omit say only for pass. Plain speech, no stage directions or speaker prefix.",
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
    ![
      "pass",
      "end",
      "talk",
      "propose",
      "accept",
      "decline",
      "invite",
      "withdraw",
    ].includes(action)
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
  if (!canAttend(s, pair, v.where, at, t)) return;
  return { where: v.where, at, activity: v.activity };
}

// What was said aloud is what gets booked. The fields fill in whatever the
// sentence leaves out, and a field that makes no sense is never guessed at.
export function spokenTerms(v, picked, t, choices) {
  const say = v.say ?? "",
    out = {
      where: picked?.where ?? v.where,
      when: picked?.when ?? v.when,
      day: picked?.day ?? v.day,
      activity: v.activity === "walk" ? "walk" : "meet",
    };
  const heard = Object.keys(choices)
    .filter((k) => say.toLowerCase().includes(plainPlace(k)))
    .sort((a, b) => plainPlace(b).length - plainPlace(a).length)[0];
  if (out.where == null || (picked && heard)) out.where = heard ?? out.where;
  const clockwise = (text) => {
    const c = /\b(1[0-2]|0?[1-9])(?::([0-5]\d))?\s*([ap])\.?m\b/i.exec(text);
    if (!c) return;
    const h = (Number(c[1]) % 12) + (c[3].toLowerCase() === "p" ? 12 : 0);
    return String(h).padStart(2, "0") + ":" + (c[2] ?? "00");
  };
  out.when =
    clockwise(say) ??
    (typeof out.when === "string"
      ? (clockwise(out.when) ?? out.when)
      : out.when);
  // "3:30" is the afternoon. Nobody here means the middle of the night.
  const bare = /^(\d{1,2}):([0-5]\d)$/.exec(out.when ?? "");
  if (bare?.[1].length === 1)
    out.when =
      String(Number(bare[1]) + (bare[1] < 7 ? 12 : 0)).padStart(2, "0") +
      ":" +
      bare[2];
  if (/\btomorrow\b/i.test(say)) out.day = dayOf(t) + 1;
  else if (/\b(today|tonight|this (?:morning|afternoon|evening))\b/i.test(say))
    out.day = dayOf(t);
  else if (out.day == null && /^\d\d:\d\d$/.test(out.when ?? "")) {
    const [h, m] = out.when.split(":").map(Number);
    out.day = dayOf(t) + (h * 60 + m > (t % 1440) + 20 ? 0 : 1);
  }
  return out;
}
const plainPlace = (k) => spots[k][2].toLowerCase().replace(/^the /, "");

// Two or three times that would really work for both of them. A model picks
// from these far more reliably than it does the arithmetic of two diaries.
export function openings(pair, t, choices, s) {
  const [a, b] = pair.map((i) => profiles[i].likes),
    liked = Object.keys(choices).filter((k) => a.includes(k) || b.includes(k)),
    keys = [
      ...liked,
      ...Object.keys(choices)
        .filter((k) => !liked.includes(k))
        .sort(() => draw(s) - 0.5),
    ].slice(0, 6);
  if (!keys.length) return [];
  const found = [];
  let last = 0;
  for (let at = Math.ceil((t + 40) / 30) * 30; at < t + 2160; at += 30) {
    if (at - last < 180) continue;
    const m = at % 1440;
    if (m < 420 || m > 1260) continue;
    const where = keys[found.length % keys.length],
      day = dayOf(at),
      when =
        String(Math.floor(m / 60)).padStart(2, "0") +
        ":" +
        String(m % 60).padStart(2, "0");
    if (!meeting(pair, { where, when, day, activity: "meet" }, t, choices, s))
      continue;
    found.push({
      slot: "ABC"[found.length],
      where,
      when,
      day,
      place: spots[where][2],
      said: (day === dayOf(t) ? "today" : "tomorrow") + " at " + clock(at),
    });
    last = at;
    if (found.length === 3) break;
  }
  return found;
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
  // Every spoken line is checked before anyone hears it.
  stale = () => {},
  vet = async () => null,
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
        !preparing(plan, i, t) &&
        (!onDuty(i, t) || onDuty(i, c.start))
      );
    });
  function close(c, reason) {
    if (!m.dialogues.includes(c)) return;
    m.dialogues = m.dialogues.filter((x) => x !== c);
    for (const i of c.pair) {
      const other = c.pair.find((j) => i !== j);
      if (c.said.some((x) => x.speaker === other)) {
        experience(
          m.people[i],
          other,
          now(),
          "conversation",
          c.id,
          (c.delta[i] ?? 0) / 2,
        );
      }
      // Time spent together counts for something, unless it went badly.
      if (c.count >= 4 && (c.delta[i] ?? 0) >= 0)
        m.people[i].links[other] = Math.min(
          100,
          (m.people[i].links[other] ?? 0) + 1,
        );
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
    const change = shift(v.feeling);
    // A long chat is one encounter. Revisions replace, never stack, its effect.
    const previous = c.delta[i] ?? 0;
    if (change !== 0) {
      self.links[j] = Math.min(100, Math.max(-100, before + change - previous));
      c.delta[i] = change;
    }
    if (v.friend === "yes" || v.friend === "no") b.friend = v.friend === "yes";
    if (
      typeof v.impression === "string" &&
      v.impression.trim() &&
      v.impression.length < 160 &&
      permittedText(v.impression)
    )
      b.impression = v.impression.trim();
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
          impression: b.impression,
          before,
          after: self.links[j],
          call,
        },
      );
  }
  function open(i, j, task) {
    if (active(i) || active(j) || i === j || local(i) || local(j)) return;
    const c = {
      id:
        "social:" +
        (s.randomState
          ? [
              s.randomState.seed,
              s.randomState.tick,
              (m.threadNumber = (m.threadNumber ?? 0) + 1),
            ].join("-")
          : crypto.randomUUID()),
      pair: [i, j],
      task,
      start: now(),
      due: now(),
      speaker: i,
      count: 0,
      said: [],
      delta: {},
      mind: onTheirMind(i, j, s, m),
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
    const shared = () => {
      const p = current(i);
      return p &&
        p === current(j) &&
        p.status === "confirmed" &&
        !p.route &&
        p.pair.length === 2
        ? p
        : null;
    };
    const prior = shared(),
      revision = prior?.revision ?? 1;
    const choices =
      !prior && c.pair.some(current)
        ? {}
        : Object.fromEntries(venuesForPair.map((k) => [k, spots[k][2]]));
    const slots =
      Object.keys(choices).length && c.count
        ? openings(c.pair, now(), choices, s)
        : [];
    const last = c.said.at(-1);
    const offer = c.offer;
    const turnData = {
      existingAgreement: prior
        ? {
            id: prior.id,
            revision,
            day: dayOf(prior.at),
            time: clock(prior.at),
            where: spots[prior.where][2],
          }
        : undefined,
      with: profiles[j].name,
      heard: last?.text,
      said: c.said.map((e) => ({
        by: profiles[e.speaker].name,
        words: e.text,
      })),
      relationship: {
        ...disposition(m.people[i].bonds[j], now()),
        lastMeeting: m.people[i].bonds[j]?.lastMeeting,
        affinity: m.people[i].links[j] ?? 0,
        standing: standing(m.people[i].links[j] ?? 0),
        friend: m.people[i].bonds[j]?.friend ?? false,
        impression: m.people[i].bonds[j]?.impression,
        priorConversations:
          (m.people[i].bonds[j]?.spoken ?? 0) -
          Number(m.people[i].bonds[j]?.last === c.id),
      },
      // Only the one who opens needs something to open with.
      onYourMind: c.count < 2 && i === c.pair[0] ? c.mind : undefined,
      openersToAvoid: c.count ? undefined : m.people[i].openers?.[j],
      places: choices,
      openings: slots.map(({ slot, place, said }) => ({ slot, place, said })),
      elapsedMinutes: now() - c.start,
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
    const sent = now();
    jobs.add(c.id);
    ask(i, c.count ? "reply" : c.task, turnData, c.id, j)
      .then(async (answer) => {
        if (!m.dialogues.includes(c)) return stale(i);
        if (!valid(c) || now() - sent > 15) {
          stale(i);
          return close(c, "Circumstances changed before the reply.");
        }
        const v = parseTurn(answer.text);
        const refused = v?.say ? await vet(i, c, v.say) : null;
        if (!m.dialogues.includes(c)) return stale(i);
        c.pending = false;
        if (!valid(c) || now() - sent > 15) {
          stale(i);
          return close(
            c,
            "The residents parted or another commitment intervened.",
          );
        }
        if (refused) return close(c, refused);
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
        if (!c.count) {
          const self = m.people[i];
          self.openers ??= {};
          self.openers[j] = [v.say, ...(self.openers[j] ?? [])].slice(0, 3);
        }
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
          const picked = slots.find(
            (o) => o.slot === String(v.slot ?? "").toUpperCase(),
          );
          const proposal = meeting(
            c.pair,
            spokenTerms(v, picked, now(), choices),
            now(),
            choices,
            s,
          );
          c.offer = proposal
            ? { ...proposal, by: i, replaces: prior?.id, revision }
            : null;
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
              {
                conversation: c.id,
                plan: prior?.id,
                revision: prior ? revision + 1 : undefined,
              },
            );
          else {
            c.feedback = {
              [i]: "That proposal was not schedulable. Existing agreements are unchanged.",
              [j]: "That proposal did not fit both schedules. Any previous agreement still stands.",
            };
            both(
              { pair: c.pair },
              "outcome",
              first(i) +
                " suggested a time or place that does not fit both their days, so nothing was booked.",
              { conversation: c.id },
            );
          }
        } else if (
          v.action === "withdraw" &&
          prior &&
          prior === shared() &&
          v.id === prior.id &&
          v.revision === revision &&
          (prior.revision ?? 1) === revision
        ) {
          c.offer = null;
          prior.status = "cancelled";
          prior.ended = now();
          prior.reason = first(i) + " withdrew in person.";
          both(prior, "outcome", prior.reason, {
            conversation: c.id,
            by: i,
            result: "cancelled",
          });
        } else if (v.action === "accept" || v.action === "decline") {
          if (offer?.by === j) {
            const ok =
              v.action === "accept" &&
              offer.at > now() &&
              (offer.replaces != null
                ? prior &&
                  prior === shared() &&
                  prior.id === offer.replaces &&
                  (prior.revision ?? 1) === offer.revision
                : !c.pair.some(current)) &&
              meeting(
                c.pair,
                {
                  where: offer.where,
                  when: [Math.floor(offer.at / 60) % 24, offer.at % 60]
                    .map((x) => String(x).padStart(2, "0"))
                    .join(":"),
                  day: dayOf(offer.at),
                  activity: offer.activity,
                },
                now(),
                choices,
                s,
              );
            if (ok) {
              const p = {
                id: prior?.id ?? ++m.sequence,
                revision: prior ? revision + 1 : 1,
                pair: [j, i],
                sent: c.start,
                status: "confirmed",
                where: offer.where,
                at: offer.at,
                activity: offer.activity,
                conversation: c.id,
              };
              if (prior) {
                p.revisions = [
                  ...(prior.revisions ?? []),
                  {
                    at: prior.at,
                    where: prior.where,
                    activity: prior.activity,
                    revision,
                    changed: now(),
                  },
                ].slice(-12);
                m.plans[m.plans.indexOf(prior)] = p;
              } else m.plans.unshift(p);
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
    recover() {
      for (const c of [...m.dialogues])
        if (c.pending || !valid(c))
          close(c, "Conversation interrupted during restart.");
    },
    interrupt: () => {
      for (const c of [...m.dialogues])
        close(c, "Time advanced during the conversation.");
    },
    step: () => {
      for (const c of [...m.dialogues]) turn(c);
    },
  };
}
