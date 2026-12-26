// What a resident promises a visitor. Speech alone moves nobody, so every
// agreement becomes a booking here, and the booking is what their feet follow.
import { profiles, spots, distance, visitorId, clock } from "../src/map.js";
import { rooms, location, nearPerson } from "../src/rooms.js";
import { minutes, feasible } from "../src/hikes.js";
import { wetOut, weekday, dayName, week } from "../src/almanac.js";
import { asleep } from "./simulation.mjs";
import { resetMotion } from "./movement.mjs";
import { affordable } from "./routine.mjs";
import { here, working, prepareTravel } from "./commitments.mjs";

export const patience = 40;
const abroad = new Set([
  "water",
  "sea",
  "race",
  "mycabin",
  "ferrata",
  "canyon",
  "balloon",
  "cabletop",
  "cave",
  "sledding",
  "rink",
  "market",
  "concert",
  "bonfire",
]);
const shelters = ["library", "coffee", "church", "lunch"];
const simple = (text) =>
  text
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[’'`]s\b/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
const vague = new Set(
  "the a an of to at in on by old village lakeside lakeview heron town public huber house hall walk meet field spring your some".split(
    " ",
  ),
);
const nicknames = {
  cafe: "coffee",
  "coffee shop": "coffee",
  square: "plaza",
  plaza: "plaza",
  park: "park",
  beach: "beach",
  pier: "pier",
  inn: "lunch",
  "long bench": "supper",
  bookshop: "books",
  bookstore: "books",
  church: "church",
  school: "school",
  waterfall: "falls",
  waterfalls: "falls",
  summit: "summit",
  forest: "clearing",
  bridge: "bridge",
  garden: "garden",
  gardens: "garden",
  "hot spring": "spring",
  stables: "stables",
  sauna: "sauna",
  lake: "overlook",
  lakeside: "overlook",
  lakefront: "overlook",
};
const known = Object.keys(spots).filter(
  (k) => !k.startsWith("house") && !abroad.has(k),
);
// Longest names first, so Lakeside Park is not taken for the lakeside.
const names = [
  ...known.flatMap((k) => {
    const full = simple(spots[k][2]).replace(/^the /, "");
    return [
      [full, k],
      ...full
        .split(" ")
        .filter((w) => w.length > 4 && !vague.has(w))
        .map((w) => [w, k]),
    ];
  }),
  ...Object.entries(nicknames),
].sort((a, b) => b[0].length - a[0].length);
// Every known place the words mention, in the order they were said.
export function placesIn(text, i) {
  let rest = " " + simple(text ?? "") + " ";
  const found = [];
  for (const [name, k] of names) {
    const at = rest.indexOf(" " + name + " ");
    if (at < 0) continue;
    found.push([at, k]);
    rest =
      rest.slice(0, at + 1) +
      "#".repeat(name.length) +
      rest.slice(at + 1 + name.length);
  }
  if (i != null) {
    const home = simple(spots[profiles[i].home][2]),
      at = rest.indexOf(" " + home + " ");
    if (at >= 0) found.push([at, profiles[i].home]);
  }
  return [...new Set(found.sort((a, b) => a[0] - b[0]).map(([, k]) => k))];
}
// A day and a time, as people write them. Undefined when neither is there.
export function timeIn(text, now) {
  const line = (text ?? "").toLowerCase();
  const soon = line.match(/\bin (?:about )?(\d+|an|half an) ?(min\w*|hours?)/);
  if (soon) {
    const n =
      soon[1] === "half an" ? 0.5 : soon[1] === "an" ? 1 : Number(soon[1]);
    return Math.ceil(now + n * (soon[2].startsWith("h") ? 60 : 1));
  }
  const midnight = Math.floor(now / 1440) * 1440;
  let day = /\btomorrow\b/.test(line)
    ? 1
    : /\btoday|tonight\b/.test(line)
      ? 0
      : null;
  if (day == null) {
    const k = week.findIndex((d) =>
      new RegExp("\\b" + d.toLowerCase() + "\\b").test(line),
    );
    if (k >= 0) day = (k - weekday(now) + 7) % 7;
  }
  const at = line.match(
    /\b(\d{1,2})(?:[:.](\d{2}))? ?([ap])\.?m\b|\b(\d{1,2}):(\d{2})\b|\b(?:at|around|by) (\d{1,2})\b(?! ?(?:min|hour))|\b(noon|midday)\b/,
  );
  if (!at) return;
  let hour = Number(at[1] ?? at[4] ?? at[6] ?? 12);
  const minute = Number(at[2] ?? at[5] ?? 0);
  if (hour > 23 || minute > 59) return;
  if (at[3]) hour = (hour % 12) + (at[3] === "p" ? 12 : 0);
  // "At four" is the next four o'clock anyone is up for.
  if (at[6] && hour < 8) hour += 12;
  const t = midnight + (day ?? 0) * 1440 + hour * 60 + minute;
  return day == null && t <= now ? t + 1440 : t;
}
export const moment = (t, now) => {
  const days = Math.floor(t / 1440) - Math.floor(now / 1440);
  return (
    (days === 0 ? "today" : days === 1 ? "tomorrow" : dayName(t)) +
    " at " +
    clock(t)
  );
};
const spot = (k) => spots[k][2];
// The tag a resident puts before their words says what they are about to do.
export function readTag(raw) {
  const m = raw?.match(/\[\s*(GO|MEET|OFFER|DROP)\b\s*:?\s*([^\]]*)\]/i);
  const text = (raw ?? "")
    .replace(/\[\s*(?:GO|MEET|OFFER|DROP)\b[^\]]*\]/gi, "")
    .trim();
  return { act: m?.[1].toUpperCase() ?? null, terms: m?.[2] ?? "", text };
}
const vow =
  /\b(?:let['’]?s (?:go|head|walk|stroll|meet|wander|get going)|i['’]?(?:ll| will) (?:come (?:along|with|over|to)|walk (?:you|with)|meet you|join you|be there|see you (?:there|at)|take you|follow you|go (?:there )?with you|show you the way|wait for you)|come with me|follow me|see you (?:there|at)|i['’]?m (?:coming|on my way))\b/i;

// Only while they are on duty. A lunch hour is their own.
function tied(i, t) {
  const p = profiles[i],
    minute = t % 1440;
  return (
    working(i, t) &&
    !(p.work && !p.minor && minute > p.shift + 220 && minute < p.shift + 280)
  );
}
export function promises({
  s,
  m,
  now,
  record,
  occupied,
  paired,
  visiting,
  enabled,
  trips,
  open,
  log,
  end,
}) {
  const guest = (v) => v.guest?.id ?? 0;
  const viewer = (p) =>
    visiting().find((v) => guest(v) === p.visitor && v.inside);
  const promised = (v) => trips.find((p) => open(p) && p.visitor === guest(v));
  function duty(i, t) {
    const p = profiles[i],
      minute = t % 1440;
    if (asleep(p, minute)) return "I need to be home and asleep by then";
    if (p.child && minute > 1140) return "I have to be home by evening";
    return (
      "I’m " +
      (p.minor ? "in school" : "working at " + spot(p.work)) +
      " until " +
      clock(p.shift + p.hours)
    );
  }
  // Would this work? Returns the hours to keep free, or the reason why not.
  function check(i, v, route, when) {
    const who = profiles[i],
      q = s.people[i],
      t = now(),
      why = (error) => ({ error });
    if (!who || !enabled.has(i)) return why("I can’t get away");
    if (who.minor) return why("I’m not allowed to go off with visitors");
    if (!route?.length) return why("I don’t know that place");
    route = route.slice(0, 3);
    if (
      route.some(
        (k) =>
          !spots[k] ||
          abroad.has(k) ||
          (k.startsWith("house") && k !== who.home),
      )
    )
      return why("That isn’t somewhere I can take you");
    if (q.pose === "sleep") return why("I’m half asleep");
    if (["cable", "race"].includes(q.room)) return why("I can’t get off here");
    const going = when == null,
      from = location(q),
      pay = route.find((k) => !affordable(s, i, k));
    if (pay) return why("I can’t afford " + spot(pay) + " today");
    if (going) {
      if (wetOut(t, s.sky) && route.some((k) => !rooms[k]))
        return why(
          "It’s raining, and " +
            spot(route.find((k) => !rooms[k])) +
            " is out in the open",
        );
      if (tied(i, t)) return why(duty(i, t));
    }
    const lead = Math.ceil(minutes(from, spots[route[0]], who.pace) * 1.15) + 2;
    if (!going && (!Number.isInteger(when) || when > t + 7 * 1440))
      return why("I can’t plan that far ahead");
    if (!going && when < t + lead)
      return why(
        "I need about " + lead + " minutes to get to " + spot(route[0]),
      );
    const at = going ? t + lead : when,
      start = going ? t : Math.max(t, at - lead - 12);
    let reason;
    for (const stay of route.length > 1 ? [20, 10] : [45, 25, 10]) {
      reason = null;
      let until = at,
        last = from;
      for (const [n, k] of route.entries()) {
        const walk = n
          ? Math.ceil(minutes(last, spots[k], who.pace) * 1.15) + 2
          : 0;
        if (!feasible(who, last, k, (n ? until : start) % 1440)) {
          reason =
            who.age > 72
              ? spot(k) + " is too much of a climb for me"
              : "It’s too late in the day to get up to " +
                spot(k) +
                " and back";
          break;
        }
        until += walk + stay;
        last = spots[k];
      }
      if (reason) return why(reason);
      for (let u = start; u <= until; u += 5)
        if (tied(i, u)) {
          reason = duty(i, u);
          break;
        }
      const other =
        !reason &&
        [
          paired(i),
          ...trips.filter(
            (p) =>
              open(p) && p.answers[i] === "yes" && !(p.visitor === guest(v)),
          ),
        ].find((p) => {
          if (!p) return;
          const from = (p.start ?? p.at) - 30,
            to = p.until ?? p.at + 45;
          return p.status === "walking" || (start < to && until > from);
        });
      if (other)
        reason =
          "I’ve already promised to be at " +
          spot(other.where ?? "plaza") +
          " " +
          moment(other.at ?? other.start, t);
      if (!reason) return { start, at, until, stay, route, going };
    }
    return why(reason);
  }
  // The first half hour that suits them, today or tomorrow.
  function soonest(i, v, where = "plaza") {
    const t = now();
    for (let at = Math.ceil((t + 20) / 30) * 30; at < t + 2160; at += 30) {
      const slot = check(i, v, [where], at);
      if (!slot.error) return slot;
    }
  }
  // The truth of it, as they would tell this visitor.
  function remember(p, text) {
    const mind = m.people[p.organizer];
    const about = ((mind.visitors ??= {})[p.visitor] ??= {
      exchanges: 0,
      last: now(),
    });
    about.lastAgreement = text;
  }
  function finish(p, status, why, memory, word) {
    end(p, status, why);
    remember(p, memory);
    if (word) p.word = { text: word, at: now() };
  }
  function make(i, v, slot, offered) {
    const t = now(),
      old = promised(v);
    if (old) end(old, "replaced", "Changed the plan with the visitor.");
    const p = {
      ...slot,
      id: ++m.sequence,
      pair: [i],
      visitor: guest(v),
      optional: [],
      where: slot.route[0],
      index: 0,
      revision: 1,
      organizer: i,
      answers: { [i]: "yes" },
      sent: t,
      deadline: Math.max(t + 5, Math.min(slot.start - 1, t + 60)),
      history: [],
      actual: [],
      status: "inviting",
    };
    trips.unshift(p);
    log(
      p,
      "proposal",
      "Suggested " +
        slot.route.map(spot).join(", then ") +
        " to a visitor, " +
        moment(slot.at, t) +
        ".",
      i,
    );
    if (!offered) settle(p);
    return p;
  }
  // Both agree. Whatever they had in mind for that time gives way.
  function settle(p) {
    const i = p.organizer,
      mind = m.people[i];
    p.consent = true;
    p.members = [i];
    p.margin = { [i]: mind.margin ?? 0 };
    p.status = "confirmed";
    const l = mind.leisure;
    if (l && (p.going || l.end > p.start)) {
      record(
        i,
        "decision",
        "Gave up " +
          (spots[l.place]?.[2] ?? "other plans") +
          " to keep a promise to a visitor.",
        { private: true, plan: p.id },
      );
      mind.leisure = null;
    }
    log(
      p,
      "plan",
      "Promised a visitor: " +
        p.route.map(spot).join(", then ") +
        ", " +
        moment(p.at, now()) +
        ".",
    );
    if (p.going) {
      p.status = "meeting";
      (p.departed ??= {})[i] = now();
      turn(p);
    }
  }
  // Drop the walk they were on and face the right way.
  function turn(p) {
    const q = s.people[p.organizer],
      stop = p.route[p.index];
    if (q.trip && q.target !== stop && !["cable", "race"].includes(q.room)) {
      resetMotion(q);
      q.last = "";
    }
  }
  function drop(v, why = "Called it off in conversation.") {
    const p = promised(v);
    if (!p) return;
    finish(p, "cancelled", why, "We called off " + spot(p.where) + ".");
    return p;
  }
  function accompany(p) {
    const t = now(),
      i = p.organizer,
      q = s.people[i],
      v = viewer(p),
      me = v?.people[visitorId],
      withMe = v && [v.chat, v.companion].includes(i);
    if (p.status === "inviting") {
      if (t >= p.deadline && !withMe)
        finish(
          p,
          "expired",
          "The visitor never answered.",
          "I suggested " + spot(p.where) + ", and you never answered.",
        );
      return;
    }
    if (!["confirmed", "meeting", "together"].includes(p.status))
      return end(p, "completed", "Went their own way.");
    const met = p.metAt != null,
      stop = p.route[p.index ?? 0],
      goodbye =
        "We spent time together at " +
        spot(p.actual.at(-1)?.place ?? stop) +
        ".";
    if (t >= p.start && tied(i, t) && !withMe)
      return met
        ? finish(p, "completed", "Had to get back.", goodbye)
        : finish(
            p,
            "cancelled",
            "Duty called before the visitor came.",
            "I had to leave " +
              spot(stop) +
              " before you came. " +
              duty(i, t) +
              ".",
            "I have to go, " + duty(i, t) + ". Sorry we missed each other.",
          );
    if (p.status === "confirmed") {
      prepareTravel(s, p, i, t, occupied, record);
      if (p.departed?.[i] != null) p.status = "meeting";
      return;
    }
    // Rain moves the meeting under a roof, and they send word.
    if (wetOut(t, s.sky) && !rooms[stop]) {
      const roof = shelters
        .filter((k) => affordable(s, i, k))
        .sort(
          (a, b) =>
            distance(spots[a], location(q)) - distance(spots[b], location(q)),
        )[0];
      p.route = [roof];
      p.where = roof;
      p.index = 0;
      p.status = "meeting";
      p.at = Math.max(
        p.at,
        t + Math.ceil(minutes(location(q), spots[roof], profiles[i].pace)) + 2,
      );
      p.word = {
        text: "It’s raining. I’ll be at " + spot(roof) + " instead.",
        at: t,
      };
      log(p, "plan", "Rain. Moved to " + spot(roof) + ".");
      if (!withMe) turn(p);
      return;
    }
    const arrived = here(q, stop),
      near = me && (rooms[stop] ? me.room === stop : nearPerson(me, q, 8));
    if (p.status === "meeting") {
      if (!withMe) turn(p);
      const row = ((p.progress ??= {})[i] ??= {});
      if (arrived) row.arrived ??= t;
      // Early is fine, as long as both are there.
      if (arrived && near) {
        p.metAt ??= t;
        p.status = "together";
        p.leave = t + p.stay;
        p.apart = null;
        delete p.word;
        p.actual.push({ place: stop, at: t, members: [i] });
        log(
          p,
          "attendance",
          "Together with the visitor at " + spot(stop) + ".",
        );
        remember(p, "We met at " + spot(stop) + ", as agreed.");
        return;
      }
      if (!arrived && !occupied(i) && t > p.at + 10 && !p.late) {
        p.late = true;
        p.word = {
          text: "I’m running late for " + spot(stop) + ", but I’m on my way.",
          at: t,
        };
      }
      const since = Math.max(p.at, row.arrived ?? 0);
      if (!occupied(i) && t > since + patience) {
        if (arrived)
          return met
            ? finish(p, "completed", "Went their own way.", goodbye)
            : finish(
                p,
                "missed",
                "Waited, and the visitor did not come.",
                "I waited at " +
                  spot(stop) +
                  " until " +
                  clock(t) +
                  ", and you did not come.",
                "I waited at " +
                  spot(stop) +
                  " until " +
                  clock(t) +
                  ". Come and find me.",
              );
        finish(
          p,
          "missed",
          "Never got there.",
          "I promised to be at " +
            spot(stop) +
            " and did not get there. That was my fault.",
          "I couldn’t get to " + spot(stop) + ". I’m sorry.",
        );
      }
      return;
    }
    if (withMe) {
      p.apart = null;
      p.leave = Math.max(p.leave, t + 5);
      return;
    }
    if (near) p.apart = null;
    else p.apart ??= t;
    const alone = p.apart != null && t - p.apart > 10;
    if (t < p.leave && !alone) return;
    if (!alone && p.index < p.route.length - 1) {
      p.index++;
      p.where = p.route[p.index];
      p.status = "meeting";
      p.at =
        t +
        Math.ceil(
          minutes(location(q), spots[p.where], profiles[i].pace) * 1.15,
        ) +
        2;
      p.progress = {};
      log(p, "plan", "On to " + spot(p.where) + ".");
      return;
    }
    finish(p, "completed", "Time together came to an end.", goodbye);
  }
  // They look back, and slow down for whoever they are walking with.
  function wait(p) {
    const v = viewer(p),
      me = v?.people[visitorId],
      q = s.people[p.organizer];
    if (!me || p.status !== "meeting" || !p.consent || me.room || q.room)
      return false;
    const gap = distance(me.pos, q.pos),
      goal = spots[p.route[p.index]];
    if (gap <= 6) p.held = null;
    if (
      !(p.going || p.index > 0) ||
      gap <= 6 ||
      gap > 30 ||
      distance(me.pos, goal) < distance(q.pos, goal)
    )
      return false;
    p.held ??= now();
    return now() - p.held < 5;
  }
  // What a resident knows before answering, in their own terms.
  function outlook(i, v) {
    const t = now(),
      p = promised(v),
      mine = p?.organizer === i ? p : null,
      free = check(i, v, ["coffee"], null).error,
      next = profiles[i].minor ? null : soonest(i, v);
    const status = {
      inviting: "suggested, not agreed yet",
      confirmed: "agreed",
      meeting:
        mine && here(s.people[i], mine.where)
          ? "agreed, you are there"
          : "agreed, you should be on your way there now",
      together: "you are there together now",
    };
    return {
      freeNow: free ? "No. " + free + "." : "Yes",
      ...(next ? { soonestToMeet: moment(next.at, t) } : {}),
      ...(mine
        ? {
            promise: {
              place: mine.route.map(spot).join(", then "),
              when: moment(mine.at, t),
              status: status[mine.status],
            },
          }
        : p
          ? {
              visitorIsBusy: "They already have a plan with somebody else.",
            }
          : {}),
    };
  }
  // Turn a tagged reply into something that can be done, or say what is wrong.
  function weigh(i, v, raw) {
    const { act, terms, text } = readTag(raw),
      t = now(),
      p = promised(v),
      mine = p?.organizer === i ? p : null;
    if (!act) {
      const named = placesIn(text, i);
      const kept =
        mine && (!named.length || named.some((k) => mine.route.includes(k)));
      if (!text || kept || !vow.test(text)) return { text };
      return {
        text,
        broken:
          "You said you would go or meet, but gave no tag, so you would not have moved. Add the tag, or do not promise it.",
        guess: named.length ? check(i, v, named, timeIn(text, t)) : null,
      };
    }
    if (act === "DROP") return { act, text };
    if (p && !mine)
      return {
        text,
        broken: "This visitor already has a plan with somebody else.",
        excuse:
          "You already have a plan with " +
          profiles[p.organizer].name.split(" ")[0] +
          ". Call that off first, and I’m happy to.",
      };
    const [where, when] = terms.split("|"),
      route = placesIn(where, i),
      at = act === "GO" ? null : timeIn(when ?? terms, t);
    if (act !== "GO" && at == null)
      return {
        text,
        broken: "The time was missing. Write it as today 17:30.",
        excuse: "Tell me a time, and I’ll see if I can.",
      };
    const slot = check(i, v, route, at);
    if (slot.error)
      return {
        text,
        broken: slot.error + ".",
        excuse: "I’m sorry, I can’t. " + slot.error + ".",
      };
    return { act, slot, text };
  }
  function carry(i, v, plan) {
    if (plan.act === "DROP") {
      if (promised(v)?.organizer === i) drop(v);
      return true;
    }
    if (!plan.slot) return true;
    const slot = check(
      i,
      v,
      plan.slot.route,
      plan.slot.going ? null : plan.slot.at,
    );
    if (slot.error) return false;
    make(i, v, slot, plan.act === "OFFER");
    return true;
  }
  // The same good sense without a model. Null leaves the ordinary reply alone.
  function scripted(i, v, message) {
    const t = now(),
      p = promised(v),
      mine = p?.organizer === i ? p : null,
      about = m.people[i].visitors?.[guest(v)]?.lastAgreement;
    if (
      mine &&
      /\b(?:cancel|call it off|never ?mind|can['’]?t (?:make it|come))\b/i.test(
        message,
      )
    ) {
      drop(v);
      return "All right, another time then.";
    }
    if (
      about &&
      /\b(?:why|where were you|you (?:didn['’]?t|never)|forgot|forget)\b/i.test(
        message,
      )
    )
      return about;
    if (
      mine?.status === "inviting" &&
      /^\s*(?:yes|ok|okay|sure|great|deal|sounds good)\b/i.test(message)
    ) {
      settle(mine);
      return "Good. " + spot(mine.where) + ", " + moment(mine.at, t) + ".";
    }
    const asks =
      /\b(?:let['’]?s|shall we|(?:can|could|should|will) (?:we|you)|want to|would you like|do you want|come with me|join me|walk with me|meet)\b/i.test(
        message,
      );
    if (!asks) return null;
    const named = placesIn(message, i),
      at = timeIn(message, t),
      later =
        at != null || /\b(?:meet|later|tomorrow|tonight)\b/i.test(message);
    if (!named.length && !/\b(?:walk|stroll|hike|meet)\b/i.test(message))
      return null;
    const route = named.length
      ? named
      : [
          profiles[i].likes.find(
            (k) =>
              !rooms[k] &&
              distance(spots[k], location(s.people[i])) > 12 &&
              !check(i, v, [k], null).error,
          ) ?? "plaza",
        ];
    if (p && !mine)
      return "You already have a plan with somebody else. Call that off first, and I’m happy to.";
    if (!later) {
      const slot = check(i, v, route, null);
      if (!slot.error) {
        make(i, v, slot);
        return (
          "Yes, let’s. " +
          route.map(spot).join(", then ").replace(/^t/, "T") +
          " it is."
        );
      }
      return sorry(slot.error, route[0]);
    }
    if (at != null) {
      const slot = check(i, v, route, at);
      if (!slot.error) {
        make(i, v, slot);
        return (
          "I’ll be there. " +
          spot(slot.route[0]).replace(/^t/, "T") +
          ", " +
          moment(slot.at, t) +
          "."
        );
      }
      return sorry(slot.error, route[0]);
    }
    return sorry(null, route[0]);
    function sorry(error, where) {
      const next = soonest(i, v, where);
      if (next) make(i, v, next, true);
      return (
        (error ? "I can’t. " + error + "." : "I’d like that.") +
        (next
          ? " How about " + spot(where) + ", " + moment(next.at, t) + "?"
          : "")
      );
    }
  }
  const keeping = (i) =>
    trips.some(
      (p) =>
        open(p) &&
        p.visitor != null &&
        p.organizer === i &&
        ["meeting", "together"].includes(p.status) &&
        !tied(i, now()),
    );
  return {
    guest,
    promised,
    check,
    soonest,
    make,
    settle,
    drop,
    finish,
    accompany,
    wait,
    outlook,
    weigh,
    carry,
    scripted,
    keeping,
  };
}
