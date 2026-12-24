// Private deliberation. Only verified time at a chosen place can advance an
// effort target. Nothing here awards money, skills, attendance or friendships.
import { profiles, spots } from "../src/map.js";
import { rooms } from "../src/rooms.js";
import { visitMinutes } from "./routine.mjs";
import { permittedText } from "./boundaries.mjs";

export function readChoice(text) {
  if (typeof text !== "string") return {};
  const line = /^([a-z]+)(?:\s+(\d{1,3}))?$/i.exec(text.trim());
  let v;
  try {
    v = line
      ? { place: line[1], minutes: Number(line[2] ?? 60) }
      : JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/gi, ""));
  } catch {
    return {};
  }
  if (typeof v?.place !== "string" || !Number.isInteger(v.minutes)) return {};
  return {
    key: v.place.toLowerCase(),
    requested: Math.max(20, Math.min(180, v.minutes)),
    project: v.project,
    social: v.social,
  };
}

const brief = (s) =>
  typeof s === "string" &&
  s.trim().length > 0 &&
  s.length <= 120 &&
  permittedText(s);
export function ambitions(i, mind) {
  return {
    goal: profiles[i].goal,
    project: mind.project
      ? Object.fromEntries(
          Object.entries(mind.project).sort(([a], [b]) =>
            a < b ? -1 : a > b ? 1 : 0,
          ),
        )
      : null,
    alternatives: mind.alternatives ?? [],
  };
}

export function deliberate(i, mind, t, place, option, record, local = false) {
  const p = mind.project;
  const open = p?.status === "active";
  const log = (text) =>
    record(i, "reflection", text, { place, progress: option?.action });
  if (open && option?.action === "drop" && brief(option.why)) {
    p.status = "abandoned";
    p.reason = option.why.trim();
    p.ended = t;
    log(
      "Set aside “" +
        p.title +
        "” after " +
        p.minutes +
        " minutes. " +
        p.reason,
    );
    return;
  }
  if (!place || !spots[place]) return;
  // In local mode infer an interest only after the resident actually chose
  // to return to it. No assignment from a name, job or day number.
  if (local) {
    const last = mind.visits?.[place];
    if (
      open ||
      last == null ||
      t - last < 120 ||
      !profiles[i].likes.includes(place) ||
      mind.project?.ended >= t - 1440
    )
      return;
    option = {
      action: "start",
      title: spots[place][2] + " · recurring interest",
      why:
        "Returned voluntarily to a favorite place after " +
        (t - last) +
        " minutes.",
      target: 2 * visitMinutes(place, 60, false),
      days: 2,
      priority: t - last < 720 ? 3 : t - last < 1440 ? 2 : 1,
    };
  }
  if (
    !brief(option?.why) ||
    !Number.isInteger(option.target) ||
    option.target < 20 ||
    option.target > 480 ||
    ![1, 2, 3].includes(option.priority)
  )
    return;
  if (open) {
    if (option.action !== "revise" || option.target <= p.minutes) return;
    p.reason = option.why.trim();
    if (p.place !== place) delete p.observed;
  } else {
    if (option.action !== "start" || !brief(option.title)) return;
    mind.project = {
      title: option.title.trim(),
      motivation: option.why.trim(),
      status: "active",
      source: local ? "interest" : "resident",
      started: t,
      minutes: 0,
    };
  }
  const q = mind.project;
  if (q.place !== place) {
    q.days = [];
    q.purchases = 0;
    q.since = t;
  }
  if (Number.isInteger(option.days) && option.days >= 1 && option.days <= 14)
    q.targetDays = option.days;
  else q.targetDays ??= 1;
  Object.assign(q, {
    place,
    target: option.target,
    priority: option.priority,
    milestones: [Math.ceil(option.target / 2), option.target],
    review: t + 1440,
  });
  log(
    (open ? "Revised" : "Started") +
      " “" +
      q.title +
      "” · " +
      q.target +
      " minutes at " +
      spots[place][2] +
      ". " +
      option.why,
  );
}

// Distinct days require real arrivals. Spending is optional and can only be
// credited by the cashier, never by a spoken claim, intent or route request.
export function milestone(i, mind, place, t, kind, record) {
  const p = mind?.project;
  if (p?.status !== "active" || p.place !== place || t < (p.since ?? p.started))
    return;
  const day = Math.floor(t / 1440);
  p.days ??= [];
  if (kind === "arrival") {
    if (p.days.includes(day) || p.days.length >= (p.targetDays ?? 1)) return;
    p.days.push(day);
    record(
      i,
      "reflection",
      "Visited " +
        spots[place][2] +
        " on " +
        p.days.length +
        (p.days.length === 1 ? " day" : " distinct days") +
        " for “" +
        p.title +
        "”.",
      { place, progress: "arrival" },
      t,
    );
    if (p.minutes >= p.target && p.days.length >= (p.targetDays ?? 1)) {
      p.status = "complete";
      p.ended = t;
      record(
        i,
        "reflection",
        "Reached the time and visit targets for “" + p.title + "”.",
        { place, progress: "complete" },
        t,
      );
    }
  } else if (kind === "purchase") {
    p.purchases = (p.purchases ?? 0) + 1;
    record(
      i,
      "reflection",
      "Confirmed purchase at " + spots[place][2] + " during “" + p.title + "”.",
      { place, progress: "purchase" },
      t,
    );
  }
}

export function observe(i, mind, person, t, constraint, record) {
  const p = mind.project;
  if (p?.status !== "active") return;
  const log = (text) =>
    record(i, "reflection", text, {
      place: p.place,
      progress:
        p.status === "abandoned"
          ? "drop"
          : p.status === "complete"
            ? "complete"
            : p.interruption
              ? "interruption"
              : "effort",
      interruption: p.interruption,
    });
  const present =
    !constraint &&
    !person.trip &&
    person.last === p.place &&
    (rooms[p.place] ? person.room === p.place : !person.room) &&
    person.pose !== "sleep";
  if (p.observed === t) return;
  if (!present || (p.observed != null && p.observed !== t - 1)) {
    if (p.observed != null) {
      p.interruption =
        constraint || (present ? "Time skipped" : "Left " + spots[p.place][2]);
      log(
        "Paused “" +
          p.title +
          "” at " +
          p.minutes +
          " minutes. " +
          p.interruption +
          ".",
      );
      delete p.observed;
    }
  }
  if (t >= p.review) {
    p.review = t + 1440;
    if (
      p.source === "interest" &&
      t - (p.lastProgress ?? p.started) >= 3 * 1440
    ) {
      p.status = "abandoned";
      p.reason = "Other priorities took precedence for three days.";
      p.ended = t;
      log("Set aside “" + p.title + "”. " + p.reason);
      return;
    }
    p.reviewDue = p.source === "resident";
  }
  if (!present) return;
  // Starting a project while already there also requires a verified minute.
  if (p.observed === t - 1 && !p.days?.length && p.targetDays)
    milestone(i, mind, p.place, t, "arrival", record);
  if (p.observed === t - 1) {
    if (p.minutes >= p.target) {
      p.observed = t;
      return;
    }
    p.minutes++;
    p.lastProgress = t;
    if (p.minutes >= p.target && (p.days?.length ?? 0) >= (p.targetDays ?? 0)) {
      p.status = "complete";
      p.ended = t;
    }
    if (p.milestones.includes(p.minutes))
      log(
        "Time invested in “" +
          p.title +
          "” · " +
          p.minutes +
          " of " +
          p.target +
          " minutes at " +
          spots[p.place][2] +
          ".",
      );
  }
  p.observed = t;
  delete p.interruption;
}

export function alternatives(mind, suggestion, chosen) {
  const p = mind.project;
  mind.alternatives = [
    ...new Set([suggestion.place, p?.status === "active" && p.place]),
  ]
    .filter((k) => k && k !== chosen)
    .map((k) => spots[k][2]);
}
