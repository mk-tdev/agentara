import React, { useEffect, useState, useRef } from "react";
import { clock, profiles, spots } from "./map.js";
import { providers, routeFor } from "./pilot.js";
import "./agent-control.css";
import { PromptHistory, Review } from "./operations.jsx";

const titles = {
  identity: "Personal identity",
  world: "Valley and capabilities",
  voice: "Everyday voice",
  leisure: "Free time",
  greeting: "Chance encounter",
  visitor: "Visitor chat",
  opening: "Start a conversation",
  reply: "Reply or negotiate",
  discussion: "Group discussion",
};
const date = (t) => "Day " + (Math.floor(t / 1440) + 1) + " / " + clock(t);
const channel = (k) =>
  k === "private"
    ? "Private reflections"
    : k.startsWith("visitor-")
      ? "Visitor " + k.slice(8)
      : k === "life"
        ? "Daily life"
        : k === "group"
          ? "Group discussion"
          : k === "visitor"
            ? "Visitor"
            : profiles[Number(k.split("-")[1])]?.name;
const count = (s) => new TextEncoder().encode(s).length;
const pretty = (obj) => JSON.stringify(obj, null, 2);

function Editor({ mind, api, i, refresh, editing }) {
  const [part, select] = useState("identity"),
    [shared, scope] = useState(false),
    [draft, write] = useState(null),
    [status, say] = useState(""),
    [busy, wait] = useState(false);
  const field = mind.fields[part];
  const revision = shared ? field.sharedRevision : field.revision;
  const value = shared ? field.shared : field.body;
  const body = draft?.body ?? value,
    dirty = draft !== null && body !== value;
  const used = count(body);
  useEffect(() => {
    editing.current = dirty;
    return () => {
      editing.current = false;
    };
  }, [dirty, editing]);
  function change(newPart, all) {
    if (dirty && !window.confirm("Discard unsaved prompt changes?")) return;
    select(newPart);
    scope(all && newPart !== "identity");
    write(null);
    say("");
  }
  async function save(restore) {
    if (
      restore &&
      !window.confirm(
        shared
          ? "Restore the original prompt for all residents who inherit this layer?"
          : "Remove this resident’s override?",
      )
    )
      return;
    wait(true);
    try {
      const r = await api("savePrompt", {
        actor: shared ? -1 : i,
        part,
        revision: draft?.revision ?? revision,
        body: restore ? null : body,
      });
      await refresh();
      write(null);
      say("Saved revision " + r.revision + " · effective next turn");
    } catch (error) {
      say(error.message);
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <div className="prompt-controls">
        <label>
          Prompt layer
          <select
            disabled={busy}
            value={part}
            onChange={(e) => change(e.target.value, shared)}
          >
            {Object.entries(titles).map(([key, title]) => (
              <option key={key} value={key}>
                {title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Apply to
          <select
            disabled={part === "identity" || busy}
            value={shared ? "all" : "one"}
            onChange={(e) => change(part, e.target.value === "all")}
          >
            <option value="one">{mind.life.name}</option>
            {part !== "identity" && (
              <option value="all">Shared default · 50 residents</option>
            )}
          </select>
        </label>
      </div>
      <div className="line">
        <small>
          {shared
            ? "Town default"
            : field.custom
              ? "Personal override"
              : part === "identity"
                ? "From roster"
                : "Inherited default"}{" "}
          · Rev {revision}
        </small>
        <small>{used.toLocaleString()} / 3,000 bytes</small>
      </div>
      <textarea
        disabled={busy}
        className="prompt-body"
        aria-label="Prompt text"
        value={body}
        onChange={(e) => {
          write({
            body: e.target.value,
            revision: draft?.revision ?? revision,
          });
          say("");
        }}
      />
      {dirty && draft.revision !== revision && (
        <p role="alert">
          A new revision was published. Compare before proceeding.{" "}
          <button onClick={() => write(null)}>Discard draft</button>
        </p>
      )}
      <PromptHistory
        key={[i, shared, part, revision].join("/")}
        {...{ api, revision, value, part, refresh, dirty }}
        actor={shared ? -1 : i}
        activeDraft={body}
        base={shared ? field.defaultText : field.base}
      />
      <div className="save-actions">
        <button
          disabled={busy || (!shared && !field.custom) || (shared && !revision)}
          onClick={() => save(true)}
        >
          Restore default
        </button>
        <button
          className="primary"
          disabled={!dirty || !body.trim() || busy || used > 3000}
          onClick={() => save(false)}
        >
          {busy ? "Saving…" : shared ? "Save shared prompt" : "Save prompt"}
        </button>
      </div>
      <p role="status">
        {status ||
          (dirty
            ? "Unsaved changes"
            : shared
              ? "Affects everyone using this default. Personal overrides stay in effect."
              : "Used on model turns. The simulation still validates actions, schedules and proximity.")}
      </p>
      <details>
        <summary>Effective instructions · saved version</summary>
        {Object.entries(mind.fields)
          .filter(
            ([k]) =>
              ["world", "identity"].includes(k) ||
              (k === "voice" && part !== "leisure") ||
              part === k,
          )
          .map(([k, f]) => (
            <div key={k}>
              <small>{titles[k]}</small>
              <p className="verbatim">{f.body}</p>
            </div>
          ))}
        <small>Simulation rules · fixed</small>
        <p>{mind.rules}</p>
        <small>Visitor safety · fixed input and output checks</small>
        <p>{mind.safety}</p>
        {Object.entries(mind.contracts)
          .filter(
            ([k]) =>
              part === k ||
              ["identity", "world"].includes(part) ||
              (part === "voice" && k !== "leisure"),
          )
          .map(([k, text]) => (
            <p key={k}>
              <b>{titles[k]}</b> · {text}
            </p>
          ))}
      </details>
    </>
  );
}

function LivingMind({ mind }) {
  const { goal, project: p, alternatives = [] } = mind.ambitions;
  const q = mind.attention;
  return (
    <>
      <h2>Long-term goal</h2>
      <p>{goal}</p>
      <h2>Personal project</h2>
      {p ? (
        <>
          <div className="line">
            <h3>{p.title}</h3>
            <small>{p.status}</small>
          </div>
          <p>{p.motivation}</p>
          <progress
            aria-label="Time invested"
            max={p.target}
            value={p.minutes}
          />
          <p>
            {p.minutes} / {p.target} min · {spots[p.place][2]} · Priority{" "}
            {p.priority} / 3
          </p>
          <small>
            {p.source === "interest"
              ? "Inferred from voluntary visits"
              : "Resident choice"}{" "}
            ·{" "}
            {p.milestones
              .map((n) => (n <= p.minutes ? "✓ " : "") + n + " min")
              .join(" / ")}
          </small>
          {p.targetDays && (
            <p>
              {p.days?.length ?? 0} / {p.targetDays} days visited ·{" "}
              {p.purchases ?? 0} verified purchases
            </p>
          )}
          {p.reason && <p>{p.reason}</p>}
          {p.status === "active" && (
            <p>
              {p.interruption &&
                "Last interruption · " + p.interruption + " · "}
              {p.reviewDue ? "Ready for review" : "Review " + date(p.review)}
            </p>
          )}
        </>
      ) : (
        <p>No project chosen yet.</p>
      )}
      {!!alternatives.length && (
        <p>Last decision · other options included {alternatives.join(" / ")}</p>
      )}
      {q && (
        <p>
          {q.attempts} background requests · {q.stale} stale replies ·{" "}
          {q.maxWait} min longest wait
        </p>
      )}
      <h2>Relationship evidence</h2>
      {mind.relationships
        .filter((r) => r.evidence.length)
        .map((r) => (
          <details key={r.other}>
            <summary>
              {profiles[r.other].name} · Trust {r.trust} / Familiarity{" "}
              {r.familiarity} / Tension {r.tension}
            </summary>
            {r.evidence.map((e) => (
              <p key={e.kind + e.id}>
                {date(e.at)} · {e.kind} · {e.delta > 0 ? "+" : ""}
                {e.delta} trust
              </p>
            ))}
          </details>
        ))}
      {!mind.relationships.some((r) => r.evidence.length) && (
        <p>No observed exchanges yet.</p>
      )}
    </>
  );
}

function Context({ mind }) {
  const { life: l, preview } = mind;
  return (
    <>
      <h2>Here and now</h2>
      <div className="facts">
        {Object.entries({
          "Living in": l.home,
          Occupation: l.role,
          "Valley time": l.weekday + " · " + l.time,
          Season: l.season + " · " + l.weather,
          "Current place": l.location,
          Activity: l.activity,
          Destination: l.destination ?? "Stationary",
          Nearby: l.nearby.join(", ") || "Nobody in range",
          Today: l.schedule.today.duty,
          Tomorrow: l.schedule.tomorrow.duty,
          Wallet: l.wallet,
          "Visitor encounters": l.visitorEncounters,
        }).map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            <p>{v}</p>
          </div>
        ))}
      </div>
      <h2>Next commitment</h2>
      <p>
        {l.meeting
          ? l.meeting.with +
            " · " +
            l.meeting.where +
            " · " +
            l.meeting.when +
            " · " +
            l.meeting.status
          : "No current commitment."}
      </p>
      <h2>People known</h2>
      {l.contacts.map((c) => (
        <div className="contact" key={c.i}>
          <b>{c.name}</b>
          <p>{c.tie}</p>
          <small>
            {c.encounters} encounters / +{c.affinity} affinity
          </small>
        </div>
      ))}
      {!l.contacts.length && <p>No contacts recorded yet.</p>}
      <h2>Familiar places</h2>
      <p>{l.familiarPlaces.join(" · ")}</p>
      <details>
        <summary>
          Preview next visitor context · {preview.bytes.toLocaleString()} bytes
        </summary>
        <p>
          Includes instructions and audience-specific memories. The next
          incoming message and its recent exchanges will also be added.
        </p>
        <pre>{pretty(preview.input)}</pre>
      </details>
    </>
  );
}

function Memory({ mind, pick, i, api, refresh, generation }) {
  const j = mind.journal;
  return (
    <>
      <details>
        <summary>Recall index · {j.evidence?.length ?? 0} experiences</summary>
        {j.evidence?.map((e) => (
          <div key={e.id} className="contact">
            <small>
              #{e.id} · {date(e.at)} · {channel(e.channel)} · {e.source} /{" "}
              {e.confidence}
            </small>
            <p>{e.note}</p>
            {e.promise && <small>Spoken promise </small>}
            {e.correction && (
              <small>
                Possible correction{" "}
                {e.possibleRevisionOf && "of #" + e.possibleRevisionOf}
              </small>
            )}
            {e.correctedBy && <small>See also #{e.correctedBy}</small>}
            <Review
              {...{ api, generation, refresh }}
              actor={i}
              entry={e}
              prior={mind.reviews?.find((r) => r.experience === e.id)}
            />
          </div>
        ))}
      </details>
      {mind.reviews
        ?.filter(
          (r) =>
            r.mode !== "restore" &&
            !j.evidence.some((e) => e.id === r.experience),
        )
        .map((prior) => (
          <div key={prior.experience} className="contact">
            <small>
              #{prior.experience} · Archived experience ·{" "}
              {channel(prior.channel)}
            </small>
            <Review
              {...{ api, generation, refresh, prior }}
              actor={i}
              entry={{
                id: prior.experience,
                note: "Original archived experience",
              }}
            />
          </div>
        ))}
      <h2>Condensed memories</h2>
      <p>
        Older experiences are condensed locally when the recent buffer fills.
        Private conversations stay separate. The full history remains in the
        life record.
      </p>
      {Object.entries(j.summaries).map(([k, a]) => (
        <details key={k}>
          <summary>
            {channel(k)} · {a.count} entries
          </summary>
          <small>
            {date(a.from)} to {date(a.through)}
          </small>
          <p>
            {Object.entries(a.counts)
              .map(([kind, n]) => n + " " + kind)
              .join(" · ")}
          </p>
          {a.highlights.map((h, n) => (
            <p key={n}>
              <b>{date(h.at)}</b> · {h.line}
            </p>
          ))}
        </details>
      ))}
      {!j.compactions && <p>No compaction needed yet.</p>}
      <button className="row" onClick={() => pick(i, true)}>
        Open full life record ↗
      </button>
      <h2>Recent experience</h2>
      {[...j.recent].reverse().map((e, n) => (
        <div key={n} className="contact">
          <small>
            {date(e.at)} · {channel(e.channel)} / {e.kind}
          </small>
          <p>{e.note}</p>
        </div>
      ))}
    </>
  );
}

function Requests({ api, i, refId }) {
  const [rows, set] = useState([]),
    [error, say] = useState(""),
    [more, older] = useState(false);
  async function load(before) {
    try {
      const { calls } = await api("requests", { actor: i, before });
      set((v) => (before ? [...v, ...calls] : calls));
      older(calls.length === 10);
      say("");
    } catch (e) {
      say(e.message);
    }
  }
  useEffect(() => {
    load(refId ? (BigInt(refId) + 1n).toString() : undefined);
  }, [i, refId]);
  return (
    <>
      <div className="line">
        <h2>Provider requests</h2>
        <button onClick={() => load()}>Refresh ↻</button>
      </div>
      <p>
        Instructions and context sent on each turn. Safety checks redact the
        message being screened. Other requests can contain private
        conversations.
      </p>
      {error && <p role="alert">{error}</p>}
      {rows.map((c) => (
        <details key={c.ref} open={refId === c.ref}>
          <summary>
            #{c.ref} · {c.model} · {c.topic.split(":")[0]} / {c.status}
          </summary>
          <small>
            {providers[c.provider]} · {new Date(c.started).toLocaleString()}
          </small>
          {c.request ? (
            <>
              <h3>Instructions</h3>
              <p className="verbatim">{c.request.instructions}</p>
              <h3>Context</h3>
              <pre>{pretty(c.request.input)}</pre>
            </>
          ) : (
            <p>The original request was not retained.</p>
          )}
        </details>
      ))}
      {!rows.length && (
        <p>
          No provider requests yet. Local decisions appear in the life record.
        </p>
      )}
      {more && (
        <button className="row" onClick={() => load(rows.at(-1).ref)}>
          Earlier requests ↓
        </button>
      )}
    </>
  );
}

function Reset({ api, data }) {
  const dialog = useRef(null);
  const [mode, choose] = useState("all"),
    [text, type] = useState(""),
    [busy, setBusy] = useState(false),
    [error, say] = useState("");
  async function submit() {
    if (text !== "RESET VALLEY" || busy) return;
    setBusy(true);
    try {
      await api("reset", {
        confirm: text,
        scope: mode,
        generation: data.generation,
      });
      window.location.reload();
    } catch (e) {
      say(e.message);
      setBusy(false);
    }
  }
  return (
    <>
      <button
        className="danger"
        onClick={() => {
          type("");
          choose("all");
          say("");
          dialog.current.showModal();
        }}
      >
        Master reset…
      </button>
      <dialog
        className="reset-valley"
        ref={dialog}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        aria-labelledby="reset-title"
      >
        <small>Irreversible · All 50 residents</small>
        <h1 id="reset-title">Restart the entire valley?</h1>
        <p>
          Return to Day 1 at 9:42 AM. Erase all lives, conversations, memories,
          learned relationships, plans, visitor progress, transactions and
          request contents. Reset inventory and wallets. Original biographies
          and family ties return.
        </p>
        <label>
          Reset scope
          <select
            value={mode}
            disabled={busy}
            onChange={(e) => {
              choose(e.target.value);
              type("");
            }}
          >
            <option value="all">Everything in Phase 2</option>
            <option value="lives">Lives and economy only</option>
          </select>
        </label>
        <p>
          {mode === "all"
            ? "Also erase prompt edits, routing, stored credentials, call records and cost history. The shared UTC spending limit survives. All residents return to local rules."
            : "Keep prompt edits, routes, stored credentials, usage counters and call costs. Existing provider settings can resume paid calls."}
        </p>
        <p>
          The original embedded valley, environment files, backups, browser
          photos and charges at the provider are unaffected.
        </p>
        <label>
          Type <b>RESET VALLEY</b> to confirm
          <input
            disabled={busy}
            autoComplete="off"
            value={text}
            onChange={(e) => type(e.target.value)}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <div className="save-actions">
          <button disabled={busy} onClick={() => dialog.current.close()}>
            Cancel
          </button>
          <button
            className="primary"
            disabled={busy || text !== "RESET VALLEY"}
            onClick={submit}
          >
            {busy ? "Restarting…" : "Erase and restart"}
          </button>
        </div>
      </dialog>
    </>
  );
}

export function AgentControl({ i, data, api, pick, Face, editing }) {
  const search = new URLSearchParams(location.search);
  const refId =
    search.get("resident") === String(i) &&
    /^\d{1,17}$/.test(search.get("request"))
      ? search.get("request")
      : null;
  const [mind, set] = useState(),
    [error, say] = useState(""),
    [tab, view] = useState(refId ? "Requests" : "Prompts");
  const seq = useRef(0);
  async function refresh() {
    const v = ++seq.current;
    try {
      const next = await api("mind", { actor: i });
      if (v === seq.current) {
        set(next);
        say("");
      }
    } catch (e) {
      say(e.message);
    }
  }
  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 4000);
    return () => clearInterval(timer);
  }, [i]);
  if (!mind) return <article>{error || "Loading resident…"}</article>;
  const { life: l, journal: j } = mind,
    r = routeFor(data.settings, i);
  return (
    <>
      <article className="mind">
        <div className="line">
          <h1>Agent control</h1>
          <small>
            R-{String(i + 1).padStart(3, "0")} / {l.name}
          </small>
        </div>
        <nav>
          {["Prompts", "Goals", "Context", "Memory", "Requests"].map((k) => (
            <button
              key={k}
              aria-pressed={k === tab}
              className={k === tab ? "on" : ""}
              onClick={() => view(k)}
            >
              {k}
            </button>
          ))}
        </nav>
        {error && <p role="alert">{error}</p>}
        <div hidden={tab !== "Prompts"}>
          <Editor {...{ mind, api, i, refresh, editing }} />
        </div>
        {tab === "Goals" && mind.ambitions && <LivingMind mind={mind} />}
        {tab === "Context" && <Context mind={mind} />}
        {tab === "Memory" && (
          <Memory
            {...{ mind, pick, i, api, refresh }}
            generation={data.generation}
          />
        )}
        {tab === "Requests" && <Requests {...{ api, i, refId }} />}
      </article>
      <aside className="mind-status">
        <small>
          Day {l.day} · {l.daysCompleted}d {l.hoursIntoLifeDay}h lived
        </small>
        <div className="profile">
          <Face i={i} />
          <div>
            <h2>{l.name}</h2>
            <p>{profiles[i].job}</p>
            {l.home}
          </div>
        </div>
        <section>
          <small>Current activity</small>
          <h3>{l.activity}</h3>
          <p>{l.destination ? "Heading to " + l.destination : l.location}</p>
        </section>
        <section>
          <small>Working memory</small>
          <h3>
            {j.count} {j.count === 1 ? "experience" : "experiences"}
          </h3>
          <progress max={mind.recentLimit} value={j.size} />
          <p>
            {j.size.toLocaleString()} / {mind.recentLimit.toLocaleString()}{" "}
            bytes · {j.compactions}{" "}
            {j.compactions === 1 ? "compaction" : "compactions"}
          </p>
          <button onClick={() => view("Memory")}>Inspect memory ›</button>
        </section>
        <section>
          <small>Model route</small>
          <h3>{providers[r.provider]}</h3>
          <p>{r.model || "No external model turns"}</p>
          <button onClick={() => pick(i, true)}>Open life record ↗</button>
        </section>
        <Reset {...{ api, data }} />
      </aside>
    </>
  );
}
