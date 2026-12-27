import {
  canAttend,
  closeGap,
  working,
  here,
  fits,
  travel,
  departure,
  preparing,
  prepareTravel,
  finishTravel,
} from "./commitments.mjs";
import { community } from "./community.mjs";
import { seatNear } from "../src/seats.js";
import { archivedSpeech } from "./recall.mjs";
import { draw } from "./entropy.mjs";
import { routine, visitMinutes, affordable } from "./routine.mjs";
import { conversations } from "./encounters.mjs";
import {
  assemble,
  audience,
  budget,
  contextFor,
  hydrate,
  promptBook,
  promptParts,
  recentLimit,
  remember,
  recallVisitor,
} from "./mind.mjs";
import {
  profiles,
  spots,
  first,
  clock,
  distance,
  visitorId,
} from "../src/map.js";
import { location, nearPerson } from "../src/rooms.js";
import { rooms, adrift } from "../src/rooms.js";
import { feasible, minutes } from "../src/hikes.js";
import { wetOut, weekday, dayName } from "../src/almanac.js";
import { asleep, dayOff, log, purchaseText } from "./simulation.mjs";
import { pilot, routeFor } from "../src/pilot.js";
import { initialize, checkpoint, policy } from "./control.mjs";
import { reviews } from "./reviews.mjs";
import { gateway } from "./models.mjs";
import { screen, policyText, permittedText } from "./boundaries.mjs";
import { credentials } from "./credentials.mjs";
import { attention } from "./attention.mjs";
import {
  milestone,
  ambitions,
  readChoice,
  deliberate,
  observe,
  alternatives,
} from "./pursuits.mjs";

import { ground, disposition, experience, preference } from "./bonds.mjs";
import { familiar } from "./guests.mjs";

const names = profiles.map((p) => p.name),
  identities = profiles.map((p) => p.id);
export function discussionFacts(i, t) {
  const p = profiles[i];
  function schedule(when) {
    const closed = p.work === "school" && [0, 6].includes(weekday(when));
    return {
      day: dayName(when),
      duty: closed
        ? "school closed"
        : !p.work || dayOff(p, i, when)
          ? "day off"
          : spots[p.work][2] +
            " " +
            clock(p.shift) +
            " to " +
            clock(p.shift + p.hours),
    };
  }
  return {
    today: schedule(t),
    tomorrow: schedule(t + 1440),
    verifiedPlaces: [
      "plaza",
      "pitch",
      "park",
      "trailhead",
      "lookout",
      "coffee",
      "gym",
    ].map((k) => spots[k][2]),
    speakers: pilot.map((k) => ({ name: first(k), role: profiles[k].job })),
  };
}
const venues = [
  "park",
  "pitch",
  "plaza",
  "garden",
  "dock",
  "orchard",
  "pier",
  "trailhead",
];
const active = (p) =>
  ["invited", "confirmed", "travelling", "walking"].includes(p.status);
const freeAfter = (i, t) =>
  profiles[i].work &&
  !dayOff(profiles[i], i, t) &&
  !(profiles[i].work === "school" && [0, 6].includes(weekday(t)))
    ? profiles[i].shift + profiles[i].hours + 10
    : 480;
const related = (i, j) =>
  profiles[i].family.includes(j) || profiles[i].ties.some((t) => t.i === j);
function allowed(i, j) {
  const a = profiles[i],
    b = profiles[j];
  if (a.child || b.child) return a.home === b.home && a.minor !== b.minor;
  return a.minor === b.minor || related(i, j);
}
const link = (m, i, j) => m.people[i].links[j] ?? 0;
const shared = (i, j) =>
  profiles[i].likes.filter((k) => profiles[j].likes.includes(k));
const venue = (i, j, day) => {
  if (profiles[i].child || profiles[j].child) return "park";
  const likes = [
    ...shared(i, j),
    ...profiles[i].likes,
    ...profiles[j].likes,
  ].filter((k) => venues.includes(k));
  return (
    likes[day % likes.length] ?? ["park", "plaza", "garden"][(day + i + j) % 3]
  );
};
const roster = () => ({
  names: identities,
  called: names,
  people: profiles.map(() => ({ links: {}, memory: [], next: 0 })),
  plans: [],
  next: 0,
  sequence: 0,
  feed: [],
});

// The social layer never adds private messages or provider settings to the
// valley object. Only an agreed destination can influence navigation.
export async function society(
  s,
  db,
  store,
  small = false,
  env = process.env,
  post = fetch,
) {
  const m = (await initialize(db)) ?? roster();
  if (JSON.stringify(m.names) !== JSON.stringify(identities))
    throw Error(
      "Roster changed. Migrate identities before opening this world.",
    );
  await hydrate(db, m);
  ground(m);
  const book = await promptBook(db);
  const reviewed = await reviews(db);
  const generation = crypto.randomUUID();
  function state(i) {
    return contextFor(i, s, m, discussionFacts(i, s.time));
  }
  function build(i, task, turn, other, archive) {
    const life = state(i);
    const trip = commons?.calendar.active(i);
    const booking = current(i);
    if (
      booking &&
      task === "leisure" &&
      ["confirmed", "travelling"].includes(booking.status)
    ) {
      life.commitment = {
        meeting: spots[booking.where][2],
        minute: booking.at,
        now: now(),
        leaveBy: departure(s, booking, i),
      };
    }
    if (trip && task === "leisure")
      life.calendar = {
        route: trip.route,
        at: trip.at,
        status: trip.status,
        revision: trip.revision,
      };
    // The town's primary visitor counter does not belong to a guest.
    if (task === "visitor")
      life.visitorEncounters = turn.visitor?.timesMet ?? 0;
    const view = reviewed.context(
      i,
      m.people[i].journal,
      archive ?? [],
      turn,
      task === "visitor" ? audience(task, other) : null,
    );
    return assemble(
      book,
      i,
      task,
      life,
      view.j,
      view.turn,
      other,
      view.archive,
    );
  }
  function ask(i, task, turn, topic, other) {
    const sent = now();
    const run = async () => {
      const archive =
        task !== "leisure" && m.people[i].journal.count > 112
          ? await archivedSpeech(
              db,
              i,
              audience(task, other),
              turn.message || turn.heard || turn.topic || turn.with || "",
            ).catch(() => [])
          : [];
      if (closing || skipping || now() - sent > 15)
        return { via: "local", reason: "Stale request" };
      const req = build(i, task, turn, other, archive);
      if (req.bytes > budget)
        return Promise.resolve({ via: "local", reason: "Context above limit" });
      return model.ask(
        i,
        req.instructions,
        req.input,
        topic,
        task === "visitor" ? (other ?? 0) : null,
      );
    };
    return task === "visitor" ? run() : queue.dispatch(i, run);
  }
  const ids = Array.isArray(small)
    ? [...small]
    : small
      ? pilot
      : [
          ...pilot,
          ...profiles.map((_, i) => i).filter((i) => !pilot.includes(i)),
        ];
  const enabled = new Set(ids);
  if (
    ![5, 10, 25, 50].includes(ids.length) ||
    enabled.size !== ids.length ||
    ids.some((i) => !Number.isInteger(i) || !profiles[i])
  )
    throw Error("Invalid resident cohort");
  const routes = await policy(db),
    vault = await credentials(db, env),
    model = gateway(db, routes.settings, env, post, vault);
  await model.loadUsage();
  const jobs = new Set(),
    events = [],
    heads = [];
  const now = () => Math.floor(s.time);
  const queue = attention(m, ids, now);
  let last = s.randomState?.lastSocial ?? -1,
    skipping = false,
    closing = false;
  function record(actor, kind, text, detail = {}, minute = now()) {
    const item = { actor, minute, detail: { kind, text, ...detail } };
    remember(m.people[actor].journal, minute, item.detail);
    if (kind === "visitor") {
      const visitors = (m.people[actor].visitors ??= {});
      const id = detail.guest ?? 0;
      const v = (visitors[id] ??= { exchanges: 0 });
      v.exchanges++;
      v.last = minute;
      if (Object.keys(visitors).length > 48) {
        const oldest = Object.keys(visitors).sort(
          (a, b) => visitors[a].last - visitors[b].last,
        )[0];
        delete visitors[oldest];
      }
    }
    events.push(item);
    m.feed.unshift(item);
    m.feed.length = Math.min(60, m.feed.length);
  }
  function both(p, kind, text, detail = {}) {
    for (const actor of p.pair) {
      const other = p.pair.find((j) => j !== actor);
      const event = {
        plan: p.id,
        revision: p.revision,
        conversation: p.conversation,
        other,
        ...detail,
      };
      record(actor, kind, text, event);
      if (kind === "outcome" || kind === "message") {
        const person = m.people[actor];
        person.memory.unshift({ minute: now(), text, kind, ...event });
        person.memory.length = Math.min(12, person.memory.length);
      }
    }
  }
  function activity() {
    profiles.forEach((_, i) => {
      const log = s.people[i].log;
      if (log[0] === heads[i]) return;
      const start = log.indexOf(heads[i]);
      for (const e of log.slice(0, start < 0 ? log.length : start).reverse()) {
        record(i, "activity", e.text, {}, e.t);
      }
      heads[i] = log[0];
    });
  }
  // On restart the existing logs have already been indexed with the checkpoint.
  if (m.started) profiles.forEach((_, i) => (heads[i] = s.people[i].log[0]));
  // A crash after the cashier committed can leave the diary and daily
  // purchase limit behind. Never run the transaction again or move the actor.
  let commons;
  const appliedOrders = [];
  function purchased({ id, actor, place, minute }) {
    const purchases = (s.people[actor].purchases ??= {});
    purchases[place] = Math.max(
      purchases[place] ?? -1,
      Math.floor(minute / 1440),
    );
    log(s, actor, purchaseText(place), { minute });
    milestone(actor, m.people[actor], place, minute, "purchase", record);
    commons?.receipt({ actor, id, place, minute });
    appliedOrders.push(id);
  }

  activity();
  m.started = true;
  function current(i) {
    return (
      m.plans.find((p) => p.pair.includes(i) && active(p)) ??
      commons?.calendar.active(i)
    );
  }
  function slot(i, t) {
    const a = profiles[i],
      midnight = t - (t % 1440),
      earliest = t + 100;
    // Late shifts leave room for a walk and a return before work.
    if (a.work && earliest + 100 < midnight + a.shift) return earliest;
    return Math.max(earliest, midnight + freeAfter(i, t) + 75);
  }
  function mark(p, status, reason, witnessed = true) {
    p.status = status;
    p.ended = now();
    p.reason = reason;
    if (status === "met" || status === "cancelled" || status === "missed") {
      if (witnessed && !skipping && !closing)
        finishTravel(s, p, now(), occupied);
    }
    if (status === "met") {
      p.metAt = now();
      for (const i of p.pair) {
        const j = p.pair.find((v) => v !== i);
        m.people[i].links[j] = Math.min(
          100,
          link(m, i, j) + (i === p.pair[0] ? 2 : 1),
        );
        s.people[i].links[j]++;
        experience(m.people[i], j, now(), "meeting", p.id, 2);
      }
    }
    both(p, "outcome", reason, {
      result: status,
      ...(status === "met" ? { attendance: true } : {}),
    });
    if (
      witnessed &&
      ["met", "missed"].includes(status) &&
      !skipping &&
      !closing &&
      p.progress
    ) {
      for (const i of p.pair) {
        const j = p.pair.find((k) => k !== i),
          row = p.progress[i];
        if (!row) continue;
        const mind = m.people[i];
        const bond = (mind.bonds[j] ??= { spoken: 0, friend: false });
        // Only what I witnessed is available in my next conversation with this person.
        const outcome =
          status === "met"
            ? "met"
            : row.waited > 0
              ? "waited without meeting"
              : "did not meet";
        bond.lastMeeting = {
          at: p.at,
          place: spots[p.where][2],
          outcome,
          waited: row.waited ?? 0,
        };
        if (status === "missed" && row.waited > 0) {
          record(
            i,
            "reflection",
            "Waited " +
              row.waited +
              " min at " +
              spots[p.where][2] +
              " without meeting " +
              first(j) +
              ".",
            { private: true, plan: p.id, other: j },
          );
        }
        // A late journey changes my own planning buffer. No inference about the other person's motives.
        if (
          (status === "missed" &&
            row.arrived == null &&
            p.departed?.[i] != null &&
            !row.delay) ||
          row.arrived > p.at + 5
        ) {
          mind.margin = Math.min(30, (mind.margin ?? 0) + 8);
          record(
            i,
            "reflection",
            "Allow more travel time for the next appointment.",
            { private: true, plan: p.id, margin: mind.margin },
          );
        } else if (status === "met" && mind.margin && row.arrived <= p.at)
          mind.margin = Math.max(0, mind.margin - 2);
      }
    }
  }
  // Only the offline simulator uses a calculated invitation. Live residents choose their own terms.
  function localInvite(i, j) {
    const a = now(),
      day = Math.floor(a / 1440),
      where = venue(i, j, day);
    const at =
      Math.ceil(
        Math.max(
          ...[i, j].map((k) =>
            Math.max(slot(k, a), a + travel(k, location(s.people[k]), where)),
          ),
        ) / 10,
      ) * 10;
    if (at - day * 1440 > 1190) return;
    const p = {
      id: ++m.sequence,
      pair: [i, j],
      where,
      at,
      revision: 1,
      status: "invited",
      sent: a,
    };
    m.plans.unshift(p);
    for (const k of p.pair) m.people[k].next = a + 230;
    record(
      i,
      "decision",
      related(i, j)
        ? "Reached out to a familiar face"
        : shared(i, j).length
          ? "Found a common interest"
          : "Wanted to meet someone new",
      { plan: p.id, other: j },
    );
    both(
      p,
      "plan",
      names[i] +
        " proposed a walk at " +
        spots[where][2] +
        " at " +
        clock(at) +
        ".",
    );
  }
  function localResponse(p) {
    if (p.chatOnly || p.spoken || !p.pair.every((i) => local(i)))
      return mark(p, "expired", "The previous invitation is no longer active.");
    if (
      p.at % 1440 > 1160 ||
      p.at - now() < 60 ||
      !canAttend(s, p.pair, p.where, p.at, now())
    )
      return mark(
        p,
        "declined",
        "The invitation conflicted with the day's schedule.",
      );
    p.status = "confirmed";
    both(
      p,
      "plan",
      "Agreed to meet at " + spots[p.where][2] + " at " + clock(p.at) + ".",
    );
  }
  // A chance encounter can reveal a better opening for a local pair. Each
  // evaluates the change separately, while the original booking stays active.
  function reconsider(p, t) {
    if (
      p.status !== "confirmed" ||
      p.conversation ||
      p.route ||
      p.departed ||
      p.at - t <= 70 ||
      !p.pair.every((i) => local(i) && available(i, t)) ||
      !canHear(...p.pair)
    ) {
      delete p.suggestion;
      return;
    }
    const eligible = (i, at) => {
      const mind = m.people[i],
        extra = mind.margin ?? 0;
      const finish = Math.max(t, mind.leisure?.end ?? t);
      return (
        finish + travel(i, location(s.people[i]), p.where) + extra <= at &&
        canAttend(s, [i], p.where, at, t) &&
        at + 30 <= p.at
      );
    };
    if (p.suggestion) {
      const { at, by, revision } = p.suggestion;
      delete p.suggestion;
      if (revision !== p.revision || !eligible(by, at)) return;
      const other = p.pair.find((i) => i !== by);
      if (!eligible(other, at)) {
        both(
          p,
          "decision",
          "Kept the original time after comparing availability.",
          { by: other, via: "local" },
        );
        return;
      }
      p.revisions = [
        ...(p.revisions ?? []),
        {
          at: p.at,
          where: p.where,
          activity: p.activity,
          revision,
          changed: t,
        },
      ].slice(-12);
      p.at = at;
      p.revision++;
      both(
        p,
        "plan",
        "Moved the existing meeting to " + clock(at) + " by mutual agreement.",
        { by: other, via: "local", previous: revision },
      );
      return;
    }
    if (
      !p.revision ||
      !p.sent ||
      t - p.sent < 30 ||
      (p.reviewedAt != null && t - p.reviewedAt < 60) ||
      wetOut(t, s.sky)
    )
      return;
    p.reviewedAt = t;
    for (const i of p.pair) {
      const at =
        Math.ceil(
          (t +
            travel(i, location(s.people[i]), p.where) +
            (m.people[i].margin ?? 0) +
            10) /
            10,
        ) * 10;
      if (!eligible(i, at)) continue;
      p.suggestion = { by: i, at, revision: p.revision };
      both(
        p,
        "proposal",
        "Considered an earlier opening at " + clock(at) + ".",
        { by: i, via: "local", offeredAt: at },
      );
      return;
    }
  }
  function update(p) {
    const t = now(),
      [a, b] = p.pair;
    if (!p.pair.every((i) => enabled.has(i)))
      return mark(p, "cancelled", "This pair is outside the active cohort.");
    if (p.status === "walking") {
      if (t > p.until || wetOut(t, s.sky) || p.pair.some(occupied)) {
        mark(p, "interrupted", "The shared walk ended before both arrived.");
      } else if (
        p.pair.every(
          (i) =>
            !s.people[i].trip &&
            !s.people[i].room &&
            s.people[i].last === p.finish,
        ) &&
        nearPerson(s.people[a], s.people[b], 5)
      ) {
        mark(
          p,
          "completed",
          first(a) +
            " and " +
            first(b) +
            " finished their walk at " +
            spots[p.finish][2] +
            ".",
        );
      } else if (!p.pair.some((i) => working(i, t)))
        closeGap(s, p, p.finish, t);
      return;
    }
    if (t > p.at + 24)
      return mark(
        p,
        "missed",
        "Meeting window passed without a verified encounter.",
      );
    if (p.status === "invited") {
      if (p.pendingTurn && !jobs.has(p.id))
        return mark(p, "ended", "Conversation interrupted by restart.");
      if (t - p.sent > 20 || !canHear(a, b))
        return mark(p, "expired", "Conversation ended before agreement.");
      if (t >= p.at - 55)
        return mark(p, "expired", "No response before departure.");
      if (t >= p.sent + 2 && !jobs.has(p.id)) {
        localResponse(p);
      }
      return;
    }
    reconsider(p, t);
    p.margin ??= Object.fromEntries(
      p.pair.map((i) => [i, m.people[i].margin ?? 0]),
    );
    const due = p.pair.some(
      (i) =>
        p.departed?.[i] != null || (p.at - t <= 360 && t >= departure(s, p, i)),
    );
    if (t < p.at - 70 && !due) return;
    if (wetOut(t, s.sky)) {
      if (!due) return;
      return mark(
        p,
        "cancelled",
        "Called off the outdoor plan because of the weather.",
      );
    }
    p.status = "travelling";
    for (const i of p.pair) {
      if (prepareTravel(s, p, i, t, occupied, record)) {
        const mind = m.people[i];
        if (mind.leisure?.place !== p.where) mind.leisure = null;
      }
    }
    const arrived = p.pair.every((i) => {
      const person = s.people[i];
      return !occupied(i) && here(person, p.where) && person.last === p.where;
    });
    if (arrived && !p.pair.some((i) => working(i, t)))
      closeGap(s, p, p.where, t);
    if (
      arrived &&
      !p.pair.some((i) => working(i, t)) &&
      t >= p.at - 5 &&
      nearPerson(s.people[a], s.people[b], 5)
    ) {
      mark(
        p,
        "met",
        first(a) + " and " + first(b) + " met at " + spots[p.where][2] + ".",
      );
      if (p.activity === "meet") return;
      p.status = "walking";
      delete p.reason;
      delete p.ended;
      p.finish = p.where === "plaza" ? "park" : "plaza";
      p.until = t + 88;
      both(p, "plan", "Walking together to " + spots[p.finish][2] + ".");
    }
  }
  const canHear = (i, j) =>
    !occupied(i) && !occupied(j) && nearPerson(s.people[i], s.people[j], 3);
  // Taken up with any of the visitors.
  const visiting = () => (s.guests?.length ? s.guests.map((g) => g.s) : [s]);
  const occupied = (i) =>
    visiting().some((v) =>
      [v.companion, v.chat, v.walkingTo, v.passenger].includes(i),
    );
  // The same check a visitor's chat goes through. Nothing is spoken without it.
  async function vet(i, listeners, text, heard) {
    try {
      await screen(
        model,
        i,
        {
          message: heard ?? "",
          reply: text,
          minor: listeners.some((k) => profiles[k].minor),
        },
        "reply",
      );
      return null;
    } catch (e) {
      return e.status === 422
        ? "A line was withheld by the safety check."
        : "Safety check unavailable.";
    }
  }
  // An operator can arrange a meeting, never a response. Existing plans take priority.
  const gathering = (i) => m.circle && !m.circle.ended && pilot.includes(i);
  const present = (i) => {
    const p = s.people[i];
    return (
      !current(i) &&
      !occupied(i) &&
      !p.room &&
      !p.trip &&
      p.last === "plaza" &&
      distance(p.pos, spots.plaza) < 5
    );
  };
  const assembled = () =>
    pilot.every(present) &&
    pilot.every((i) =>
      pilot.every((j) => i === j || nearPerson(s.people[i], s.people[j], 8)),
    );
  function convene(topic) {
    if (m.circle && !m.circle.ended)
      return { error: "A discussion is already scheduled." };
    if (typeof topic !== "string" || !topic.trim() || topic.length > 240)
      return { error: "Enter a topic up to 240 characters." };
    if (!permittedText(topic)) return { error: "Choose a safe topic." };
    if (pilot.some((i) => !enabled.has(i) || !model.hasRoute(i, "discussion")))
      return { error: "Set a model and credential for all five first." };
    if (model.money.blocked || model.limit - model.used < 10)
      return { error: "This discussion needs ten remaining calls." };
    const t = now(),
      day = t - (t % 1440) + (t % 1440 > 1150 ? 1440 : 0),
      start = day + Math.max(...pilot.map((i) => freeAfter(i, day)));
    m.circle = {
      id: crypto.randomUUID(),
      topic: topic.trim(),
      start: Math.max(t, start),
      until: start - (start % 1440) + 1290,
      status: "scheduled",
      turns: [],
    };
    for (const i of pilot)
      record(
        i,
        "plan",
        "Invited to a group discussion at Market Square after work.",
        { thread: m.circle.id },
      );
    return { circle: m.circle };
  }
  function endCircle(c, reason) {
    c.status = reason;
    c.ended = now();
    for (const i of pilot)
      record(i, "outcome", "Market Square discussion · " + reason, {
        thread: c.id,
      });
  }
  function discuss(t) {
    const c = m.circle;
    if (!c || c.ended || t < c.start) return;
    if (t > c.until || t - c.began > 45)
      return endCircle(c, "meeting window closed");
    if (wetOut(t, s.sky)) return endCircle(c, "cancelled by weather");
    if (!assembled()) {
      if (c.began) return endCircle(c, "group separated");
      c.status = "gathering";
      return;
    }
    if (jobs.has(c.id) || closing) return;
    // A saved in-flight turn has uncertain billing. Never retry it automatically.
    if (c.pending) return endCircle(c, "interrupted by restart");
    c.began ??= t;
    const speaker = pilot[c.turns.length % pilot.length];
    c.pending = true;
    c.status = "speaking";
    jobs.add(c.id);
    ask(
      speaker,
      "discussion",
      {
        place: "Market Square",
        time: clock(t),
        facts: discussionFacts(speaker, t),
        topic: c.topic,
        turn: c.turns.length + 1,
        totalTurns: 10,
        said: c.turns.map((e) => ({ by: first(e.speaker), words: e.text })),
      },
      "circle:" + c.id,
    )
      .then(async (answer) => {
        const refused = answer.text
          ? await vet(speaker, pilot, answer.text, c.turns.at(-1)?.text)
          : null;
        if (closing || c.ended) return;
        c.pending = false;
        if (!assembled() || now() > c.until || now() - c.began > 45)
          return endCircle(c, "interrupted");
        if (refused) return endCircle(c, refused);
        if (!answer.text || !permittedText(answer.text))
          return endCircle(c, answer.reason || "Turn withheld");
        const { text, ...source } = answer;
        const detail = { speaker, thread: c.id, topic: c.topic, ...source };
        c.turns.push({ minute: now(), text, ...detail });
        for (const i of pilot) {
          record(i, "message", text, detail);
          const memory = m.people[i].memory;
          memory.unshift({ minute: now(), kind: "message", text, ...detail });
          memory.length = Math.min(12, memory.length);
        }
        if (c.turns.length === 10) endCircle(c, "completed");
      })
      .finally(() => jobs.delete(c.id));
  }
  const local = (i, task = "conversation") =>
    model.money.blocked || !model.hasRoute(i, task);
  if (ids.length > 5)
    commons = community({
      s,
      m,
      now,
      enabled,
      record,
      local,
      allowed,
      occupied,
      canHear,
      visiting,
      vet,
      available,
      paired: (i) =>
        m.plans.find((p) => p.pair.includes(i) && active(p)) || gathering(i),
      travelers: env.PHASE2_TOURISTS !== "0",
    });
  for (const receipt of (await store.pendingOrders?.()) ?? [])
    purchased(receipt);
  const dialogue = conversations({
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
    closing: () => closing,
    stale: queue.stale,
    vet: (i, c, text) => vet(i, c.pair, text, c.said.at(-1)?.text),
  });
  // Reconcile only stale work on startup. A paused valley must never
  // advance a route, accept an offer or start inference during recovery.
  dialogue.recover();
  if (
    m.circle &&
    !m.circle.ended &&
    (m.circle.pending || now() > m.circle.until)
  )
    endCircle(m.circle, "interrupted by restart");
  for (const p of m.plans.filter(active)) {
    if (
      p.status === "invited" &&
      (p.pendingTurn || now() - p.sent > 20 || now() >= p.at - 55)
    )
      mark(p, "expired", "Offer expired before restart.");
    else if (p.status === "walking" ? now() > p.until : now() > p.at + 24)
      mark(
        p,
        p.status === "walking" ? "interrupted" : "missed",
        "Window closed before restart.",
        false,
      );
  }
  function encounter(i, j) {
    if (
      skipping ||
      jobs.size >= 5 ||
      queue.busy(i) ||
      queue.busy(j) ||
      i === j ||
      ![i, j].every(
        (k) => enabled.has(k) && !local(k) && m.people[k].next <= now(),
      ) ||
      !allowed(i, j)
    )
      return;
    dialogue.open(i, j, "greeting");
  }
  // A resident considers their next activity when free, not at a town-wide
  // appointment. Movement, weather, the person's own time preference and
  // intervening obligations determine when they get another opportunity.
  const routineFor = (i) =>
    routine(s, i, m.people[i].visits, m.people[i].project);
  function arrived(i, key) {
    if (!enabled.has(i)) return;
    const mind = m.people[i],
      person = s.people[i],
      choice = mind.leisure;
    (mind.visits ??= {})[key] = now();
    if (commons && key === "spring") {
      const seat = seatNear(s, person);
      if (seat?.place === "spring")
        Object.assign(person, {
          at: [...seat.at, seat.y],
          angle: seat.angle,
          pose: seat.pose,
          status: "Resting in the hot spring",
        });
    }
    milestone(i, mind, key, now(), "arrival", record);
    if (!choice || choice.place !== key) return;
    // Old saves used an absolute end time. Adopt their remaining time once.
    const stay = visitMinutes(
      key,
      choice.duration ?? Math.max(0, choice.end - now()),
      false,
    );
    person.wait = 2 * stay;
    mind.nextChoice = now() + stay + 20;
    mind.leisure = null;
  }
  function routineChoice(i) {
    if (!enabled.has(i)) return;
    const suggestion = routineFor(i);
    if (["commute", "break", "home"].includes(suggestion.kind))
      return suggestion.place;
    if (
      suggestion.kind === "project" &&
      draw(s) < 0.35 + 0.15 * m.people[i].project.priority
    )
      return suggestion.place;
    if (suggestion.kind === "interest" && draw(s) < 0.6)
      return suggestion.place;
  }
  function attendDuties(i, t) {
    const person = s.people[i],
      mind = m.people[i];
    if (person.trip || occupied(i) || visits?.keeping(i)) return;
    const a = profiles[i],
      minute = t % 1440;
    if (mind.leisure?.place === person.last) arrived(i, person.last);
    const needSleep = asleep(a, minute);
    const shift =
      a.work && minute >= a.shift - 70 && minute < a.shift + a.hours;
    if (needSleep || shift) {
      const need = routineFor(i);
      if (
        ["commute", "duty", "sleep"].includes(need.kind) &&
        person.last !== need.place &&
        !(
          need.kind === "duty" &&
          minute > a.shift + 220 &&
          minute < a.shift + 280 &&
          person.wait > 0
        )
      ) {
        mind.leisure = null;
        person.wait = 0;
      }
    }
    if (!needSleep && person.pose === "sleep")
      person.wait = Math.min(person.wait, 2);
  }
  const whose = (v) => v.guest?.id ?? 0,
    visits = commons?.calendar.visits;
  function available(i, t) {
    const p = profiles[i],
      minute = t % 1440;
    if (
      dialogue.active(i) ||
      asleep(p, minute) ||
      occupied(i) ||
      gathering(i) ||
      preparing(current(i), i, t) ||
      s.people[i].trip ||
      s.people[i].pose === "sleep"
    )
      return false;
    if (p.child && minute > 1140) return false;
    const onDuty =
      p.work &&
      !dayOff(p, i, t) &&
      !(p.work === "school" && [0, 6].includes(weekday(t)));
    if (onDuty && minute >= p.shift - 45 && minute < p.shift + p.hours)
      return false;
    return true;
  }
  const publicPlaces = [
    ...venues,
    "coffee",
    "gym",
    "library",
    "bakery",
    "lunch",
    "books",
    "florist",
    "beach",
    "sea",
    "grocer",
    "cinema",
    "bridge",
    "overlook",
    "clearing",
    "stage",
    "jetty",
    "linden",
    "playground",
    "church",
    "churchyard",
    "lookout",
    "falls",
    "eagle",
    "hut",
    "summit",
    "spring",
    "cablecar",
    "cabletop",
    "campfire",
    "stables",
  ];
  const forChildren = new Set([
    "library",
    "park",
    "pitch",
    "playground",
    "books",
    "plaza",
    "garden",
    "linden",
  ]);
  function leisureQueue(t) {
    if (model.money.blocked || (m.circle && !m.circle.ended))
      return queue.ready([]);
    return queue.ready(
      ids.filter((i) => {
        const mind = m.people[i];
        return (
          !queue.busy(i) &&
          !local(i, "leisure") &&
          available(i, t) &&
          ((commons?.pending(i) && !(mind.choiceAt > t - 6)) ||
            (!(mind.nextChoice > t) &&
              !(mind.leisure?.end > t) &&
              (mind.choiceAt == null ||
                s.people[i].wait <= 15 ||
                mind.choiceAt + 210 <= t)))
        );
      }),
    );
  }
  function consider(i, t) {
    const mind = m.people[i],
      who = profiles[i],
      person = s.people[i],
      here = location(person),
      lastPlace = person.last;
    const choices = Object.fromEntries(
      publicPlaces
        .filter(
          (k) =>
            k !== who.work &&
            fits(s, current(i), i, k) &&
            affordable(s, i, k) &&
            k !== lastPlace &&
            (!who.child || forChildren.has(k)) &&
            (!wetOut(t, s.sky) || rooms[k]) &&
            feasible(who, here, k, t % 1440),
        )
        .map((k) => [k, spots[k][2]]),
    );
    const id = "leisure:" + t + ":" + i;
    mind.choiceAt = t;
    mind.nextChoice = t + 90;
    jobs.add(id);
    const suggestion = routineFor(i);
    ask(
      i,
      "leisure",
      {
        choices,
        routine: suggestion,
        ...ambitions(i, mind),
        community: commons?.view(i),
      },
      id,
    )
      .then(async (answer) => {
        if (
          closing ||
          !available(i, now()) ||
          person.last !== lastPlace ||
          now() - t > 15
        )
          return queue.stale(i);
        const { key, requested, project, social } = readChoice(answer.text);
        if (social && commons && key) {
          const valid = () =>
            !closing &&
            !skipping &&
            now() - t <= 15 &&
            person.last === lastPlace &&
            available(i, now());
          await commons.decide(i, social, valid);
          if (!valid()) return;
        }
        const source = {
          via: answer.via,
          call: answer.call,
          model: answer.model,
        };
        const place =
          key === "home"
            ? who.home
            : key === "stay"
              ? lastPlace
              : Object.hasOwn(choices, key)
                ? key
                : null;
        if (
          place &&
          place !== who.home &&
          place !== lastPlace &&
          ((wetOut(now(), s.sky) && !rooms[place]) ||
            !feasible(who, location(person), place, now() % 1440) ||
            !affordable(s, i, place))
        ) {
          mind.nextChoice = now() + 1;
          return queue.stale(i);
        }
        if (
          place &&
          spots[place] &&
          !fits(
            s,
            current(i),
            i,
            place,
            visitMinutes(place, requested, place === lastPlace),
          )
        ) {
          record(
            i,
            "decision",
            "Set aside a visit to " +
              spots[place][2] +
              " to keep a commitment.",
            { ...source, private: true, plan: current(i).id },
          );
          return;
        }
        if (place || key === "free") {
          deliberate(i, mind, now(), place, project, record);
          if (mind.project) delete mind.project.reviewDue;
          alternatives(mind, suggestion, place);
          source.alternatives = mind.alternatives;
        }
        if (key === "free") {
          mind.leisure = null;
          const duration = requested;
          mind.nextChoice = t + duration + Math.ceil(person.wait / 2);
          record(i, "decision", "Left free time open.", {
            ...source,
            duration,
          });
        } else if (place && spots[place]) {
          const duration = visitMinutes(place, requested, place === lastPlace);
          const start = now(),
            eta =
              place === lastPlace
                ? 0
                : Math.ceil(minutes(here, spots[place], who.pace));
          const end = start + eta + duration;
          mind.leisure = { place, start, end, duration, voluntary: true };
          mind.nextChoice = end;
          if (place === lastPlace) {
            mind.leisure = null;
            person.wait = duration * 2;
            mind.nextChoice = end + 45;
          }
          record(
            i,
            "decision",
            (place === lastPlace ? "Stayed at " : "Chose ") +
              spots[place][2] +
              " for about " +
              duration +
              " minutes.",
            { ...source, place, duration, requested },
          );
        } else
          record(i, "decision", "Continued independently.", {
            ...source,
            reason: answer.reason || "Unrecognized choice",
          });
      })
      .finally(() => {
        jobs.delete(id);
      });
  }
  function localChoice(i, place) {
    if (!enabled.has(i)) return;
    const mind = m.people[i],
      suggestion = routineFor(i);
    mind.leisure = null;
    const reason = suggestion.place === place ? suggestion.reason : null;
    if (
      reason &&
      suggestion.kind === "interest" &&
      available(i, now()) &&
      local(i, "leisure")
    )
      deliberate(i, mind, now(), place, null, record, true);
    alternatives(mind, suggestion, place);
    record(
      i,
      "decision",
      "Heading to " +
        spots[place][2] +
        "." +
        (reason ? " " + reason + "." : ""),
      {
        place,
        alternatives: mind.alternatives,
        via: "local",
      },
    );
  }
  function step() {
    const t = now(),
      minute = t % 1440;
    if (t === last || closing) return;
    last = t;
    if (s.randomState) s.randomState.lastSocial = t;
    activity();
    for (const p of m.plans) if (active(p)) update(p);
    commons?.step();
    for (const i of ids) {
      attendDuties(i, t);
      const mind = m.people[i];
      if (mind.project?.status === "active") {
        const need = routineFor(i);
        const constraint = occupied(i)
          ? "With a visitor"
          : ["commute", "duty", "sleep", "home"].includes(need.kind)
            ? need.reason
            : dialogue.active(i) || gathering(i) || preparing(current(i), i, t)
              ? "Social commitment"
              : wetOut(t, s.sky) && !rooms[mind.project.place]
                ? "Weather changed"
                : null;
        observe(i, mind, s.people[i], t, constraint, record);
      }
    }
    if (skipping) {
      if (m.circle && !m.circle.ended && t > m.circle.until)
        endCircle(m.circle, "window elapsed");
      return;
    }
    const before = jobs.size;
    dialogue.step();
    discuss(t);
    m.plans = m.plans.filter((p, k) => active(p) || k < 60);
    const day = Math.floor(t / 1440);
    const ready = leisureQueue(t);
    if (
      t < m.next ||
      jobs.size >= 5 ||
      (jobs.size > before && !(ready.length && queue.age(ready[0]) >= 3))
    )
      return;
    const serve = () => {
      for (const i of ready.slice(0, 5 - jobs.size)) consider(i, t);
    };
    // Alternate opportunities when co-located pairs would otherwise consume
    // every free minute. Ongoing conversations retain their own turns.
    if (ready.length && (m.lastOpening === t - 1 || queue.age(ready[0]) >= 3))
      return serve();
    const localWindow = minute >= 450 && minute <= 1080;
    m.next = t + 1;
    const free = ids.filter(
      (i) =>
        !queue.busy(i) &&
        !dialogue.active(i) &&
        !occupied(i) &&
        !gathering(i) &&
        (!current(i) || (!local(i) && !preparing(current(i), i, t))) &&
        !asleep(profiles[i], minute) &&
        m.people[i].next <= t &&
        !s.people[i].trip &&
        s.people[i].pose !== "sleep" &&
        (!local(i) || (localWindow && slot(i, t) - day * 1440 <= 1190)),
    );
    for (const i of free.sort(queue.order)) {
      const candidates = free.filter(
        (j) =>
          i !== j && local(i) === local(j) && allowed(i, j) && canHear(i, j),
      );
      if (!candidates.length) continue;
      const score = (j) =>
        Number(related(i, j)) * 4 +
        shared(i, j).length * 2 +
        Math.tanh(link(m, i, j) / 5) +
        Number(!!m.people[i].bonds[j]?.friend) +
        preference(m.people[i].bonds[j], t) +
        draw(s);
      const best = candidates
        .map((j) => [j, score(j)])
        .sort((a, b) => b[1] - a[1])[0][0];
      if (!local(i)) {
        if (!dialogue.open(i, best, "opening")) continue;
      } else {
        commons?.initiative(i, best);
        if (!commons?.localGroup(i, best, candidates)) localInvite(i, best);
      }
      m.lastOpening = t;
      return;
    }
    serve();
  }
  function commitment(i) {
    if (!enabled.has(i)) return;
    const target = commons?.calendar.target(i);
    if (target) return target;
    const p = current(i);
    if (
      p?.status === "travelling" &&
      p.departed?.[i] != null &&
      !working(i, now()) &&
      !occupied(i)
    )
      return p.where;
    if (commons?.pending(i) && available(i, now())) return s.people[i].last;
    if (dialogue.active(i)?.count) return s.people[i].last;
    if (p?.status === "invited") return s.people[i].last;
    const wet = wetOut(s.time, s.sky);
    if (!p && gathering(i) && now() >= m.circle.start && !wet) return "plaza";
    if (
      !p ||
      (["confirmed", "travelling"].includes(p.status) &&
        !preparing(p, i, now()))
    ) {
      const mind = m.people[i],
        l = mind.leisure;
      if (!available(i, now())) return;
      if (l && now() >= l.start && now() < l.end) {
        if ((!wet || rooms[l.place]) && fits(s, p, i, l.place, l.duration))
          return l.place;
        mind.leisure = null;
        mind.nextChoice = now();
      }
      return;
    }
    if (wet) return;
    if (p.status === "walking") return p.finish;
  }
  function overview() {
    return {
      time: s.time,
      speed: s.speed,
      ids,
      plans: m.plans,
      community: commons?.state,
      // Only the owner reads this. The last words are what the map shows.
      dialogues: m.dialogues.map(({ id, pair, count, start, said, offer }) => ({
        id,
        pair,
        count,
        start,
        said,
        offer,
      })),
      feed: m.feed,
      limit: model.limit,
      used: model.used,
      money: model.money,
      attention: queue.summary(),
      credentials: vault.status(),
      generation,
      guestWorld: !!env.guestWorld,
      circle: m.circle,
      suggestedModel:
        env.OPENAI_MODEL && /^gpt-[a-z0-9.-]+$/.test(env.OPENAI_MODEL)
          ? env.OPENAI_MODEL
          : "gpt-6-luna",
      ...routes,
      people: profiles.map((_, i) => {
        const p = s.people[i],
          { links, memory, bonds } = m.people[i];
        return {
          pos: location(p).slice(0, 2),
          target: p.trip ? p.target : null,
          place: p.room || (!p.trip ? p.last : null),
          status: p.status,
          routine: routineFor(i),
          project: m.people[i].project,
          wallet: s.wallets[i],
          links,
          bonds,
          memory,
        };
      }),
    };
  }
  function applyRoutes(next) {
    // Keep in-flight work valid when only somebody else's route changed.
    const toggle = routes.settings.localOnly !== next.settings.localOnly;
    for (const k of Object.keys(routes.settings))
      if (!Object.hasOwn(next.settings, k)) delete routes.settings[k];
    for (const [k, v] of Object.entries(next.settings))
      if (toggle || JSON.stringify(routes.settings[k]) !== JSON.stringify(v))
        routes.settings[k] = v;
    routes.version = next.version;
  }
  let writing = Promise.resolve(),
    queued = 0;
  function save(extra) {
    if (queued >= 128) return Promise.reject(Error("Checkpoint queue full"));
    queued++;
    activity();
    const state = structuredClone(s),
      minds = structuredClone(m),
      batch = events.splice(0),
      orders = appliedOrders.splice(0);
    const view = { time: s.time, ids };
    const commit = writing.then(() =>
      db.transaction(async (tx) => {
        await store.save(state, tx, orders);
        await checkpoint(tx, minds, view, batch);
        if (extra) await extra(tx);
      }),
    );
    writing = commit.finally(() => {
      queued--;
    });
    return writing;
  }
  return {
    overview,
    convene,
    generation,
    editPrompt: book.edit,
    probe: (i, task) => model.probe(i, task),
    reviewMemory: (d) => reviewed.edit(d, m.people[d.actor].journal, save),
    inspect(i) {
      const journal = m.people[i].journal;
      return {
        actor: i,
        fields: book.fields(i),
        ...promptParts,
        safety: policyText,
        life: state(i),
        ambitions: ambitions(i, m.people[i]),
        attention: m.people[i].attention,
        relationships: Object.entries(m.people[i].bonds).map(([other, b]) => ({
          other: Number(other),
          ...disposition(b, now()),
          evidence: b.evidence ?? [],
        })),
        journal,
        reviews: reviewed.inspect(i),
        recentLimit,
        budget,
        preview: build(i, "visitor", {}),
      };
    },
    async drain() {
      await writing;
    },
    get busy() {
      return jobs.size > 0;
    },
    changeCredential: (...args) => vault.change(...args),
    step,
    visible: commons?.visible,
    appointment: (v, data) =>
      commons ? commons.appointment(v, data) : "Meetings unavailable.",
    ride: commons?.calendar.ride,
    advice: commons?.advice,
    crossesPlan(to) {
      return (
        commons?.state.trips.some(
          (p) => commons.calendar.open(p) && p.at <= to,
        ) ||
        m.plans.some((p) => active(p) && p.status !== "invited" && p.at <= to)
      );
    },
    async advance(to, run) {
      skipping = true;
      try {
        dialogue.interrupt();
        queue.ready([]);
        for (const i of ids) {
          const person = m.people[i];
          if (to - now() > 1440 && person.leisure?.end <= to)
            person.leisure = null;
        }
        await run();
        commons?.calendar.jump();
        for (const p of m.plans.filter(active)) {
          if (p.status === "walking" ? p.until < to : p.at < to)
            mark(
              p,
              p.status === "walking" ? "interrupted" : "missed",
              "Time advanced without a verified encounter.",
            );
        }
        if (m.circle && !m.circle.ended && to > m.circle.until)
          endCircle(m.circle, "window elapsed");
        activity();
      } finally {
        skipping = false;
      }
    },
    commitment,
    permits(i, k) {
      const p = current(i);
      if (!p || k === profiles[i].work || k === profiles[i].home) return true;
      if (fits(s, p, i, k)) return true;
      if ((p.deferred ??= {})[i] == null) {
        p.deferred[i] = k;
        record(
          i,
          "decision",
          "Deferred " +
            spots[k][2] +
            " to leave time for " +
            spots[p.where][2] +
            ".",
          { private: true, plan: p.id, alternatives: [spots[k][2]] },
        );
      }
      return false;
    },
    canYield(i) {
      return (
        !working(i, now()) &&
        !current(i) &&
        !occupied(i) &&
        !dialogue.active(i) &&
        !gathering(i)
      );
    },
    rendezvous(i, k) {
      const p = current(i);
      return (
        !!p &&
        !rooms[k] &&
        (p.where === k || p.finish === k || p.route?.includes(k)) &&
        (p.departed?.[i] != null ||
          p.status === "walking" ||
          p.status === "meeting")
      );
    },
    localChoice,
    routineChoice,
    purchased,
    forget(actor, guest) {
      const channel = guest ? "visitor-" + guest : "visitor";
      reviewed.forget(actor, channel);
      const journal = m.people[actor]?.journal;
      if (journal) {
        journal.recent = journal.recent.filter((e) => e.channel !== channel);
        journal.size = journal.recent.reduce(
          (n, e) => n + Buffer.byteLength(JSON.stringify(e)),
          0,
        );
        delete journal.summaries[channel];
        journal.evidence = journal.evidence.filter(
          (e) => e.channel !== channel,
        );
      }
      if (m.people[actor]?.visitors) delete m.people[actor].visitors[guest];
      const p = commons?.state.trips.find(
        (p) => p.visitor === guest && p.organizer === actor && p.ended == null,
      );
      if (p) commons.calendar.end(p, "cancelled", "Forgotten with the chat.");
      m.feed = m.feed.filter(
        (e) =>
          !(
            e.actor === actor &&
            e.detail.kind === "visitor" &&
            (e.detail.guest ?? 0) === guest
          ),
      );
      return save(async (tx) => {
        const args = [actor, guest];
        await tx.query(
          "DELETE FROM pilot_reviews WHERE actor=$1 AND channel=$2",
          [actor, channel],
        );
        await tx.query(
          `UPDATE pilot_calls SET request=NULL WHERE actor=$1 AND topic='visitor' AND
          (visitor_id=$2 OR id::text IN (SELECT detail->>'call' FROM pilot_events WHERE actor=$1
            AND detail->>'kind'='visitor' AND coalesce((detail->>'guest')::int,0)=$2))`,
          args,
        );
        await tx.query(
          "WITH removed AS (DELETE FROM pilot_events WHERE actor=$1 AND detail->>'kind'='visitor' AND coalesce((detail->>'guest')::int,0)=$2 RETURNING id) DELETE FROM pilot_annotations WHERE event IN (SELECT id FROM removed)",
          args,
        );
        await tx.query(
          "DELETE FROM chats WHERE resident=$1 AND guest=$2",
          args,
        );
      });
    },
    arrived,
    encounter,
    save,
    applyRoutes,
    enabled,
    waitForPartner(i) {
      if (commons?.calendar.active(i)) return commons.calendar.wait(i);
      const p = current(i);
      if (p?.status !== "walking") return false;
      const self = s.people[i],
        other = s.people[p.pair.find((k) => k !== i)];
      return (
        !self.room &&
        !other.room &&
        distance(self.pos, other.pos) > 2.5 &&
        distance(self.pos, spots[p.finish]) + 1 <
          distance(other.pos, spots[p.finish])
      );
    },
    schoolClosed: (info) =>
      info.work === "school" && [0, 6].includes(weekday(s.time)),
    stop: () => {
      closing = true;
    },
    useSimulation(i) {
      return local(i, "visitor");
    },
    localChat(i, message, reply, v = s) {
      const guest = whose(v),
        who = v.guest?.name || v.called;
      reply = visits?.scripted(i, v, message) ?? reply;
      record(i, "visitor", reply, {
        question: message,
        ...(guest ? { guest } : {}),
        ...(who ? { who } : {}),
        via: "local",
      });
      return reply;
    },
    async touristChat(i, message, history, minor, generate) {
      const turn = { message, recent: history.slice(-3), minor };
      await screen(model, i, turn, "message");
      const reply = await generate();
      await screen(model, i, { ...turn, reply }, "reply");
      return reply;
    },
    // Ready to set off with this visitor, right now.
    walkOffer(i, v = s) {
      const p = visits?.promised(v),
        me = v.people[visitorId];
      return p?.organizer === i &&
        p.status === "meeting" &&
        v.inside &&
        v.chat === i &&
        !adrift(me) &&
        nearPerson(s.people[i], me) &&
        !here(s.people[i], p.route[p.index])
        ? String(p.id)
        : null;
    },
    headed(i, v) {
      const p = visits?.promised(v);
      return p?.organizer === i && p.status === "meeting"
        ? p.route[p.index]
        : null;
    },
    async chat(i, message, history, offline, v = s) {
      const guest = whose(v),
        who = v.guest?.name || v.called;
      const turn = {
        message,
        recent: history
          .slice(-3)
          .map(({ message, reply }) => ({ message, reply })),
        minor: !!profiles[i]?.minor,
      };
      if (!offline) await screen(model, i, turn, "message");
      const recalled =
        routeFor(routes.settings, i, "visitor").provider !== "local" &&
        m.people[i].journal.summaries["visitor" + (guest ? "-" + guest : "")]
          ? await recallVisitor(db, i, message, guest)
          : [];
      const context = () => ({
          visitor: {
            name: who || "not given",
            timesMet: familiar(v, i),
            ...m.people[i].visitors?.[guest],
          },
          history: history.slice(-4),
          message,
          recalled,
          ...(visits ? { together: visits.outlook(i, v) } : {}),
        }),
        consult = (more) =>
          ask(
            i,
            "visitor",
            { ...context(), ...more },
            "visitor",
            guest || undefined,
          );
      let answer = await consult();
      // The live valley never supplies an offline dialogue adapter.
      if (!answer.text && !offline) return null;
      const past = m.people[i].memory.find(
        (e) =>
          e.kind === "outcome" &&
          e.text.includes(" met at ") &&
          (!/yesterday/i.test(message) ||
            Math.floor(e.minute / 1440) === Math.floor(s.time / 1440) - 1),
      );
      const recall = past && /walk|meet|met |yesterday|outing/i.test(message);
      const raw = answer.text ?? (recall ? past.text : await offline());
      // Hold their words against what they can really do. One more try to put
      // it right, then plain honesty.
      let plan = visits ? visits.weigh(i, v, raw) : { text: raw };
      if (plan.broken && !offline) {
        const again = await consult({
          draft: plan.text,
          problem: plan.broken,
        });
        const second = again.text && visits.weigh(i, v, again.text);
        if (second) answer = again;
        const last = second || plan;
        plan = !last.broken
          ? last
          : last.guess && !last.guess.error
            ? { act: "GO", slot: last.guess, text: last.text }
            : {
                text:
                  last.excuse ??
                  (last.guess?.error
                    ? "I’m sorry, I can’t. " + last.guess.error + "."
                    : "I can’t promise that just now."),
              };
      }
      let reply = plan.text;
      if (!reply) return null;
      if (!offline) await screen(model, i, { ...turn, reply }, "reply");
      // The visitor may have left, or the hour may have passed, meanwhile.
      if (
        plan.act === "DROP"
          ? !visits.carry(i, v, plan)
          : plan.act &&
            !(
              v.inside &&
              v.chat === i &&
              nearPerson(s.people[i], v.people[visitorId]) &&
              visits.carry(i, v, plan)
            )
      )
        reply = "Sorry, I can’t after all.";
      record(i, "visitor", reply, {
        question: message,
        ...(guest ? { guest } : {}),
        ...(who ? { who } : {}),
        via: answer.via,
        reason: answer.reason,
        model: answer.model,
        call: answer.call,
      });
      return reply;
    },
  };
}
