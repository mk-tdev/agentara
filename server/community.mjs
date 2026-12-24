import {
  profiles,
  spots,
  visitorId,
  folk,
  distance,
  clock,
} from "../src/map.js";
import { minutes } from "../src/hikes.js";
import { journey } from "./movement.mjs";
import { nearPerson, rooms, location } from "../src/rooms.js";
import { wetOut } from "../src/almanac.js";
import { permittedText } from "./boundaries.mjs";
import { experience, preference } from "./bonds.mjs";
import { outings, stops, schedule } from "./outings.mjs";
import { draw } from "./entropy.mjs";

const day = (t) => Math.floor(t / 1440);
const board = (p) => !p.room && distance(p.pos, spots.plaza) < 5;
const awake = (p) => p && p.pose !== "sleep" && p.room !== "cable";
const name = (i) => profiles[i].name;
const noteTypes = ["letter", "relay", "notice"];
// Private state is part of pilot_state, atomically committed with town,
// pending purchase receipts, and the per-observer event rows.
export function community(options) {
  const {
    s,
    m,
    enabled,
    now,
    canHear,
    record,
    local,
    allowed,
    occupied,
    paired,
    vet,
    travelers,
    available,
  } = options;
  const state = (m.community ??= {
    next: 0,
    trips: [],
    messages: [],
    favors: [],
    visits: {},
    items: [],
  });
  const { messages, favors, items, trips } = state;
  const calendar = outings({ ...options, state });
  const next = () => ++state.next;
  const nearby = (i, j) =>
    enabled.has(i) &&
    enabled.has(j) &&
    i !== j &&
    awake(s.people[i]) &&
    awake(s.people[j]) &&
    canHear(i, j) &&
    allowed(i, j);
  const familiar = (i, j) =>
    nearby(i, j) ||
    (enabled.has(j) &&
      i !== j &&
      allowed(i, j) &&
      (m.people[i].bonds[j] ||
        profiles[i].family.includes(j) ||
        profiles[i].ties.some((t) => t.i === j)));
  const free = (i) => !calendar.active(i) && !paired(i) && !occupied(i);
  const atDoor = (p, key) =>
    (!p.room && distance(p.pos, spots[key]) <= 2) ||
    (p.room === key && distance(p.pos, rooms[key].entry) < 3);
  const note = (i, x, text) =>
    record(i, "correspondence", text, {
      message: x.id,
      author: x.author,
      medium: x.medium,
      other: i === x.author ? x.to : x.author,
      private: true,
      correction: x.correction,
    });
  function write(i, { kind, to, via, text, correction }) {
    if (
      !enabled.has(i) ||
      !noteTypes.includes(kind) ||
      !permittedText(text) ||
      text.length > 180 ||
      !text.trim()
    )
      return;
    if (kind === "notice") {
      if (!board(s.people[i])) return;
      to = via = undefined;
    } else if (!familiar(i, to)) return;
    if (kind === "relay" && via == null) return;
    if (via != null && (!nearby(i, via) || via === to || !allowed(via, to)))
      return;
    if (
      correction != null &&
      !messages.some(
        (x) =>
          x.id === correction &&
          x.author === i &&
          x.to === to &&
          x.medium === kind,
      )
    )
      return;
    if (messages.some((x) => x.author === i && now() - x.sent < 90)) return;
    const x = {
      id: next(),
      author: i,
      medium: kind,
      to,
      via,
      text,
      sent: now(),
      correction,
      read: {},
      expires: now() + (kind === "notice" ? 4320 : 1440),
    };
    messages.unshift(x);
    note(
      i,
      x,
      "Wrote " + kind + (to != null ? " for " + name(to) : "") + " · " + text,
    );
    if (via != null) {
      x.offered = now();
      record(
        via,
        "favor",
        "Asked to carry " +
          (kind === "relay" ? "word" : "a sealed letter") +
          " for " +
          name(to) +
          ".",
        { other: i, delivery: x.id },
      );
    } else if (kind === "notice") {
      x.delivered = now();
      x.read[i] = now();
    } else x.carrier = i;
    return x;
  }
  function carry(x, i, yes) {
    if (
      !x ||
      x.via !== i ||
      x.carrier != null ||
      x.ended != null ||
      x.expires <= now() ||
      !nearby(i, x.author)
    )
      return;
    if (!yes) {
      x.ended = now();
      x.status = "declined";
      note(x.author, x, "Delivery declined.");
      return;
    }
    x.carrier = i;
    x.collected = now();
    note(
      i,
      x,
      x.medium === "relay"
        ? "Heard from " + name(x.author) + " · " + x.text
        : "Collected a sealed letter.",
    );
  }
  function read(x, i) {
    if (
      x.read[i] != null ||
      x.delivered == null ||
      x.ended != null ||
      x.expires <= now()
    )
      return;
    if (x.medium === "notice" ? !board(s.people[i]) : x.to !== i) return;
    x.read[i] = now();
    if (x.medium !== "notice") {
      x.ended = now();
      x.status = "read";
    }
    const source =
      x.medium === "relay"
        ? "Via " + name(x.via) + " from "
        : x.medium === "notice"
          ? "Notice from "
          : "Letter from ";
    note(
      i,
      x,
      (x.correction != null ? "Correction to #" + x.correction + " · " : "") +
        source +
        name(x.author) +
        " · " +
        (x.retelling ?? x.text),
    );
    if (x.via != null)
      experience(m.people[i], x.via, now(), "delivery", x.id, 1);
  }
  function deliver(x) {
    if (x.ended != null) return;
    const t = now();
    if (t >= x.expires) {
      x.ended = t;
      x.status = x.medium === "relay" ? "forgotten" : "expired";
      return;
    }
    if (x.medium === "notice") {
      for (const i of enabled)
        if (awake(s.people[i]) && !s.people[i].trip) read(x, i);
      return;
    }
    if (x.carrier == null) {
      if (local(x.via) && t > x.sent)
        carry(x, x.via, preference(m.people[x.via].bonds[x.author], t) >= 0);
      return;
    }
    const carrier = s.people[x.carrier],
      dest = s.people[x.to];
    if (x.medium === "relay") {
      if (nearby(x.via, x.to) && local(x.via)) relay(x, x.via);
      return;
    }
    if (
      x.delivered == null &&
      awake(carrier) &&
      atDoor(carrier, profiles[x.to].home)
    ) {
      x.delivered = t;
      x.status = "at door";
      note(x.carrier, x, "Left the sealed letter at its destination.");
    }
    if (
      x.delivered != null &&
      t > x.delivered &&
      awake(dest) &&
      (dest.room === profiles[x.to].home || atDoor(dest, profiles[x.to].home))
    )
      read(x, x.to);
    // A willing carrier can make a short detour. Never send a courier
    // through the recipient's door or reveal that person's location.
    if (
      x.delivered == null &&
      t >= (x.retry ?? x.sent + 1) &&
      available?.(x.carrier, t) &&
      free(x.carrier) &&
      !carrier.trip &&
      !wetOut(t, s.sky)
    ) {
      x.retry = t + 40;
      const address = spots[profiles[x.to].home];
      const duration = minutes(
        location(carrier),
        address,
        profiles[x.carrier].pace,
      );
      if (
        duration < 45 &&
        t + duration < x.expires &&
        available(x.carrier, t + Math.ceil(duration) + 10)
      ) {
        journey(carrier, null, address);
        if (carrier.trip) {
          carrier.trip.errand = true;
          carrier.target = null;
          carrier.status = "Running an errand";
        }
      }
    }
  }
  function relay(x, i, text) {
    if (
      !x ||
      x.medium !== "relay" ||
      x.carrier !== i ||
      x.ended != null ||
      now() >= x.expires ||
      !nearby(i, x.to)
    )
      return;
    x.retelling = text ?? x.text;
    x.delivered = now();
    read(x, x.to);
    note(i, x, "Passed word to " + name(x.to) + ".");
  }
  // Only a paid, durable bakery receipt creates transferable custody. A
  // purchase already consumed by a hand-off cannot be reissued on retry.
  function receipt({ actor, place, minute }) {
    // One resident purchase per counter per day. The random payment receipt
    // stays in the cashier ledger and never becomes part of a memory or replay.
    const id = actor + "-" + day(minute);
    if (
      place !== "bakery" ||
      !enabled.has(actor) ||
      items.some((x) => x.id === id)
    )
      return;
    items.push({ id, owner: actor, day: day(minute) });
  }
  const loaf = (i) =>
    items.find((x) => x.owner === i && !x.used && x.day === day(now()));
  function offer(i, j) {
    const item = loaf(i);
    if (!item || !nearby(i, j) || item.offered) return;
    const f = {
      id: next(),
      from: i,
      to: j,
      at: now(),
      item: "Walnut loaf",
      status: "offered",
    };
    item.offered = f.id;
    favors.unshift(f);
    for (const k of [i, j])
      record(
        k,
        "favor",
        name(i) + " offered a walnut loaf to " + name(j) + ".",
        { favor: f.id, other: k === i ? j : i },
      );
    return f;
  }
  function acknowledge(f, i, yes) {
    if (
      !f ||
      f.status !== "offered" ||
      i !== f.to ||
      day(f.at) !== day(now()) ||
      !nearby(f.from, i)
    )
      return false;
    const item = loaf(f.from);
    if (!item || item.offered !== f.id) return false;
    f.status = yes ? "received" : "declined";
    f.ended = now();
    if (yes) {
      item.owner = i;
      item.used = true;
      experience(m.people[i], f.from, now(), "help", f.id, 1);
    }
    for (const k of [f.from, i])
      record(
        k,
        "favor",
        name(i) +
          (yes ? " received" : " declined") +
          " the loaf from " +
          name(f.from) +
          ".",
        { favor: f.id, other: k === i ? f.from : i },
      );
    return true;
  }
  function view(i) {
    const mailbox = messages
      .filter(
        (x) =>
          x.ended == null &&
          (x.author === i || x.via === i || x.read[i] != null),
      )
      .slice(0, 4)
      .map((x) => ({
        id: x.id,
        kind: x.medium,
        to: x.to,
        via: x.via,
        carrier: x.carrier,
        text:
          x.medium === "letter" && x.via === i
            ? undefined
            : (x.retelling ?? x.text),
      }));
    return {
      minute: now(),
      near: [...enabled]
        .filter((j) => nearby(i, j))
        .map((j) => ({ i: j, name: name(j) })),
      board: board(s.people[i]),
      stops,
      mailbox,
      loaf: !!loaf(i),
      offers: favors.filter((f) => f.to === i && f.status === "offered"),
      trips: trips
        .filter(
          (p) => calendar.open(p) && p.pair.includes(i) && p.visitor == null,
        )
        .slice(0, 3)
        .map(
          ({ id, revision, route, at, pair, optional, status, answers }) => ({
            id,
            revision,
            route,
            at,
            pair,
            optional,
            status,
            answer: answers[i],
          }),
        ),
    };
  }
  async function decide(i, a, valid) {
    if (!a || typeof a.kind !== "string" || !enabled.has(i)) return;
    const { kind, id, revision, route, at } = a;
    if (noteTypes.includes(kind) || kind === "retell") {
      if (
        typeof a.text !== "string" ||
        !permittedText(a.text) ||
        a.text.length > 180 ||
        !a.text.trim()
      )
        return;
      const listeners =
        kind === "notice"
          ? [...enabled]
          : [a.to, a.via, messages.find((x) => x.id === id)?.to].filter((j) =>
              enabled.has(j),
            );
      if ((await vet(i, listeners, a.text)) || !valid()) return;
      if (kind === "retell")
        return relay(
          messages.find((x) => x.id === id),
          i,
          a.text,
        );
      return write(i, a);
    }
    if (!valid()) return;
    if (kind === "carry" || kind === "refuse")
      return carry(
        messages.find((x) => x.id === id),
        i,
        kind === "carry",
      );
    if (kind === "give") return offer(i, a.to);
    if (kind === "receive" || kind === "reject")
      return acknowledge(
        favors.find((f) => f.id === id),
        i,
        kind === "receive",
      );
    if (kind === "propose" && Array.isArray(a.required) && a.required.length) {
      const p = calendar.propose(i, a.required, a.optional ?? [], route, at);
      if (p)
        for (const j of p.pair)
          m.people[j].next = Math.max(m.people[j].next, now() + 20);
      return p;
    }
    const p = trips.find((x) => x.id === id && x.visitor == null);
    return calendar.respond(p, i, kind, revision, at, route);
  }
  function localGroup(i, j, candidates) {
    // A third person's friendship with our partner is not ours to know.
    // Consult the organizer's own ties, impressions and shared interests.
    const others = candidates.filter(
      (k) =>
        k !== j &&
        nearby(j, k) &&
        free(k) &&
        preference(m.people[i].bonds[k], now()) >= 0 &&
        (m.people[i].bonds[k] ||
          profiles[i].likes.some((place) => profiles[k].likes.includes(place))),
    );
    if (!others.length) return false;
    const third = others[0],
      party = [i, j, third];
    const likes = [...new Set(party.flatMap((k) => profiles[k].likes))].filter(
      (k) => stops.includes(k) && k !== "cabletop",
    );
    if (!likes.length) return false;
    const interest = (place) =>
      party.filter((k) => profiles[k].likes.includes(place)).length;

    likes.sort((a, b) => interest(b) - interest(a));
    // Try a shorter outing if the longer route leaves no time to get home.
    for (let count = Math.min(3, likes.length); count > 0; count--) {
      const route = likes.slice(0, count);
      for (
        let at = Math.ceil((now() + 90) / 30) * 30;
        at <= now() + 2880;
        at += 60
      ) {
        if (!schedule(s, party, route, at)) continue;
        const optional = draw(s) < 0.5;
        const p = calendar.propose(
          i,
          optional ? [j] : [j, third],
          optional ? [third] : [],
          route,
          at,
        );
        if (p) {
          for (const k of party) m.people[k].next = now() + 230;
          return true;
        }
      }
    }
    return false;
  }
  // Advice uses a nearby resident's personally visited places. Only the
  // travelling party retains it. The ferry planner has the final veto.
  function advice(i, choices) {
    if (!travelers) return;
    const p = s.people[i],
      id = folk[i].party;
    const diary = (state.visits[id] ??= { visits: 0, history: [] });
    if (diary.until !== p.until) {
      diary.until = p.until;
      diary.visits++;
      diary.asked = [];
    }
    const resident = [...enabled].find(
      (j) =>
        !diary.asked.includes(j) &&
        awake(s.people[j]) &&
        !occupied(j) &&
        nearPerson(p, s.people[j], 3) &&
        choices.some((k) => m.people[j].visits?.[k] != null),
    );
    if (resident != null) {
      diary.asked.push(resident);
      const best = choices
        .filter((k) => m.people[resident].visits?.[k] != null)
        .sort(
          (a, b) => m.people[resident].visits[b] - m.people[resident].visits[a],
        )[0];
      diary.history.unshift({
        at: now(),
        from: resident,
        place: best,
        visit: diary.visits,
      });
      diary.history.length = Math.min(12, diary.history.length);
      record(
        resident,
        "advice",
        "Shared a recent destination with " +
          folk[i].name +
          " · " +
          spots[best][2] +
          ".",
        { private: true },
      );
    }
    const tip = diary.history.find(
      (h) => choices.includes(h.place) && !p.seen.includes(h.place),
    );
    if (!tip) return;
    diary.choice = { at: now(), fromVisit: tip.visit, place: tip.place };
    return tip.place;
  }
  function step() {
    calendar.step();
    for (const x of messages) deliver(x);
    for (const f of favors)
      if (f.status === "offered") {
        if (day(now()) !== day(f.at) || now() - f.at > 15) {
          f.status = "expired";
          f.ended = now();
        } else if (local(f.to) && now() > f.at)
          acknowledge(
            f,
            f.to,
            preference(m.people[f.to].bonds[f.from], now()) >= 0,
          );
      }
    for (let n = items.length - 1; n >= 0; n--)
      if (items[n].day !== day(now())) items.splice(n, 1);
    for (const list of [favors, messages])
      for (let n = list.length - 1; n >= 60; n--)
        if (list[n].ended != null) list.splice(n, 1);
  }
  // Deliberation in local mode is based on actual purchases, shared interests
  // and observed destinations. It never inserts a line into a conversation.
  function initiative(i, j) {
    if (loaf(i) && preference(m.people[i].bonds[j], now()) > 0 && draw(s) < 0.5)
      offer(i, j);
    const person = s.people[i],
      visits = m.people[i].visits ?? {};
    const key = profiles[j].likes.find((k) => visits[k] != null && spots[k]);
    if (!key || draw(s) > 0.25) return;
    const text =
      spots[key][2] +
      " · visited day " +
      (day(visits[key]) + 1) +
      " at " +
      clock(visits[key]);
    if (board(person)) write(i, { kind: "notice", text });
    else {
      const k = profiles[i].family.find(
        (k) =>
          k !== j &&
          enabled.has(k) &&
          allowed(j, k) &&
          profiles[k].likes.includes(key),
      );
      if (k != null) write(i, { kind: "relay", text, to: k, via: j });
      else {
        const relative = [
          ...profiles[i].family,
          ...profiles[i].ties.map((t) => t.i),
        ].find(
          (k) =>
            enabled.has(k) &&
            k !== i &&
            allowed(i, k) &&
            !nearby(i, k) &&
            profiles[k].likes.includes(key),
        );
        if (relative != null) write(i, { kind: "letter", to: relative, text });
      }
    }
  }
  function pending(i) {
    return (
      trips.some(
        (p) =>
          p.status === "inviting" &&
          p.pair.includes(i) &&
          !p.answers[i] &&
          now() < p.deadline &&
          nearby(i, p.organizer),
      ) ||
      favors.some(
        (f) => f.status === "offered" && f.to === i && nearby(f.from, i),
      ) ||
      messages.some(
        (x) =>
          x.via === i &&
          x.ended == null &&
          (x.carrier == null
            ? nearby(i, x.author)
            : x.medium === "relay" && nearby(i, x.to)),
      )
    );
  }
  function appointmentFor(v) {
    return trips.find(
      (p) => calendar.open(p) && p.visitor === calendar.guest(v),
    );
  }
  function later(i, v) {
    if (
      appointmentFor(v) ||
      profiles[i]?.minor ||
      !enabled.has(i) ||
      calendar.active(i) ||
      paired(i)
    )
      return;
    for (
      let at = Math.ceil((now() + 100) / 30) * 30;
      at < now() + 1440;
      at += 30
    ) {
      const slot = schedule(s, [i], ["plaza"], at);
      if (slot && slot.start > now() + 20)
        return {
          at,
          where: "plaza",
          day: day(at) + 1,
          time: clock(at),
          alternative: schedule(s, [i], ["plaza"], at + 60)
            ? at + 60
            : undefined,
        };
    }
  }
  function invite(i, v, option) {
    if (
      !option ||
      v.chat !== i ||
      !v.inside ||
      appointmentFor(v) ||
      !nearPerson(v.people[visitorId], s.people[i])
    )
      return;
    const p = calendar.propose(
      i,
      [],
      [],
      ["plaza"],
      option.at,
      calendar.guest(v),
    );
    if (
      p &&
      option.alternative &&
      schedule(s, [i], p.route, option.alternative)
    )
      p.alternative = option.alternative;
    return p;
  }
  function appointment(v, { id, revision, reply }) {
    const p = appointmentFor(v);
    if (!v.inside || !p || id !== p.id || revision !== p.revision)
      return "This invitation has changed.";
    if (reply === "withdraw") {
      calendar.end(
        p,
        p.consent ? "cancelled" : "declined",
        "Visitor declined or withdrew.",
      );
      return;
    }
    if (
      p.status !== "inviting" ||
      now() >= p.deadline ||
      v.chat !== p.organizer ||
      !nearPerson(s.people[p.organizer], v.people[visitorId])
    )
      return "Confirm in person before the invitation expires.";
    if (reply === "later" && p.revision === 1 && p.alternative) {
      const slot = schedule(s, p.pair, p.route, p.alternative);
      if (!slot) return "The later time is unavailable.";
      Object.assign(p, slot, { revision: 2, alternative: null });
      record(
        p.organizer,
        "counter",
        "Visitor requested the later offered time.",
        { private: true, plan: p.id },
      );
      return;
    }
    if (reply !== "accept") return "Choose whether to confirm.";
    p.consent = true;
    p.status = "confirmed";
    p.members = [p.organizer];
    record(
      p.organizer,
      "plan",
      "Visitor confirmed the meeting at " + clock(p.at) + ".",
      { private: true, plan: p.id },
    );
    return;
  }
  function visible(v) {
    if (!v.inside) return;
    const me = v.people[visitorId],
      p = appointmentFor(v);
    const waiting = trips
      .filter((q) => q.status === "meeting" && !q.shelter)
      .flatMap((q) =>
        q.members.filter(
          (i) =>
            !s.people[i].trip &&
            nearPerson(me, s.people[i], 4) &&
            distance(s.people[i].pos, spots[q.where]) < 5,
        ),
      );
    const speaking = m.dialogues
      ?.filter(
        (c) =>
          c.count &&
          c.pair.every((i) => nearPerson(me, s.people[i], 3)) &&
          canHear(...c.pair),
      )
      .map((c) => c.pair);
    return {
      speaking,
      waiting,
      notices: board(me)
        ? messages
            .filter((x) => x.medium === "notice" && x.ended == null)
            .slice(0, 8)
            .map(({ id, author, text, correction }) => ({
              id,
              author,
              text,
              correction,
            }))
        : [],
      appointment: p
        ? {
            id: p.id,
            revision: p.revision,
            i: p.organizer,
            at: p.at,
            where: p.where,
            alternative: p.alternative,
            status: p.status,
          }
        : undefined,
    };
  }
  return {
    pending,
    later,
    invite,
    appointment,
    visible,
    state,
    calendar,
    write,
    carry,
    read,
    deliver,
    receipt,
    offer,
    acknowledge,
    view,
    decide,
    localGroup,
    initiative,
    advice,
    step,
  };
}
