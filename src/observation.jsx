import React, { useState, useEffect, useRef } from "react";
import { profiles, spots } from "./map.js";
import { providers, tasks } from "./pilot.js";
const who = (i) => profiles[i]?.name ?? "Visitor";
const stamp = (t) =>
  "D" +
  (Math.floor(t / 1440) + 1) +
  " · " +
  [Math.floor(t / 60) % 24, t % 60]
    .map((x) => String(Math.floor(x)).padStart(2, "0"))
    .join(":");
const usd = (v) =>
  v == null
    ? "Unknown"
    : "$" +
      Number(v)
        .toFixed(10)
        .replace(/0{1,8}$/, "");
const today = () => new Date().toISOString().slice(0, 10);

function Trace({ row, data, api, pick, follow, saved }) {
  const d = row.detail,
    c = data.community;
  const plan = [...(c?.trips ?? []), ...data.plans].find(
    (p) => p.id === d.plan,
  );
  const letter = c?.messages.find((m) => m.id === d.message);
  const favor = c?.favors.find((f) => f.id === d.favor);
  const [note, set] = useState(row.note ?? ""),
    [status, say] = useState("");
  return (
    <article className="trace">
      <small>
        Event {row.ref} / {stamp(row.minute)}
      </small>
      <h2>
        <button onClick={() => pick(row.actor, true)}>
          {who(row.actor)} ›
        </button>
      </h2>
      {d.question && <p>Visitor asked “{d.question}”</p>}
      <p>{d.text}</p>
      {typeof d.reason === "string" && <p>Recorded reason · {d.reason}</p>}
      {d.duration > 0 && <p>Planned duration · {d.duration} min</p>}
      {d.alternatives?.length > 0 && (
        <p>
          Also considered <b>{d.alternatives.join(" · ")}</b>
        </p>
      )}
      {d.other != null && (
        <p>
          With{" "}
          <button onClick={() => pick(d.other, true)}>{who(d.other)} ›</button>
        </p>
      )}
      {d.speaker != null && <p>Spoken by {who(d.speaker)}</p>}
      {d.impression && <p>Private impression · {d.impression}</p>}
      {d.revision != null && (
        <p>
          Revision {d.revision} {d.by != null && " by " + who(d.by)}
        </p>
      )}
      {plan && (
        <p>
          {plan.status} ·{" "}
          {(plan.route ?? [plan.where])
            .map((k) => spots[k]?.[2] ?? k)
            .join(" → ")}
          <br />
          {plan.pair.map(who).join(", ")}
        </p>
      )}
      {d.author != null && (
        <p>
          {d.medium} by {who(d.author)}
          {letter?.via != null && " via " + who(letter.via)}
        </p>
      )}
      {letter && (
        <p>
          {letter.text}
          <br />
          {letter.retelling && "Relayed as “" + letter.retelling + "”"}
        </p>
      )}
      {d.correction != null && (
        <button onClick={() => follow("message", d.correction)}>
          Original message #{d.correction}
        </button>
      )}
      {favor && (
        <p>
          {favor.item} · {favor.status}
        </p>
      )}
      {row.provider ? (
        <p>
          {tasks[row.task] ?? "Model call"} · {providers[row.provider]} /{" "}
          {row.model} · {row.status} · {usd(row.estimate)}
          {row.failover && " · Backup after " + row.failover}
        </p>
      ) : (
        d.via && <small>{providers[d.via] ?? d.via}</small>
      )}
      <div className="refs">
        {["conversation", "plan", "message", "favor", "call", "thread"]
          .filter((k) => d[k] != null)
          .map((k) => (
            <button key={k} onClick={() => follow(k, d[k])}>
              Trace {k} ›
            </button>
          ))}
        <button onClick={() => follow("day", row)}>Same day ›</button>
      </div>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            const r = await api("annotate", {
              event: row.ref,
              note,
              generation: data.generation,
            });
            saved(r.note);
            say(r.note ? "Saved" : "Cleared");
          } catch (e) {
            say(e.message);
          }
        }}
      >
        <label>
          Owner note
          <textarea
            value={note}
            maxLength={1000}
            rows={3}
            onChange={(e) => {
              set(e.target.value);
              say("");
            }}
            placeholder="Visible only in Mission Control"
          />
        </label>
        <button className="primary" disabled={note.trim() === (row.note ?? "")}>
          {!note.trim() && row.note ? "Clear note" : "Save note"}
        </button>{" "}
        <span role="status">{status}</span>
      </form>
    </article>
  );
}
function History({ api, data, pick }) {
  const [filters, set] = useState({}),
    [params, search] = useState({}),
    [list, store] = useState([]),
    [ref, focus] = useState(),
    [more, older] = useState(false),
    [error, say] = useState(""),
    [busy, wait] = useState(false);
  const scroll = useRef();
  useEffect(() => {
    let stale = false;
    wait(true);
    say("");
    api("observe", params)
      .then((r) => {
        if (stale) return;
        store((prev) => (params.before ? [...prev, ...r.events] : r.events));
        if (!params.before) {
          focus(r.events[0]?.ref);
          scroll.current.scrollTop = 0;
        }
        older(r.more);
      })
      .catch((e) => !stale && say(e.message))
      .finally(() => !stale && wait(false));
    return () => {
      stale = true;
    };
  }, [params]);
  const row = list.find((e) => e.ref === ref);
  function follow(link, value) {
    if (link === "day") {
      const q = {
        day: Math.floor(value.minute / 1440) + 1,
        actor: value.actor,
      };
      set(q);
      search(q);
    } else search({ link, value: String(value) });
  }
  return (
    <>
      <form
        className="filters"
        onSubmit={(e) => {
          e.preventDefault();
          search({ ...filters, query: filters.query?.trim() });
        }}
      >
        <input
          aria-label="Search history"
          type="search"
          maxLength={120}
          value={filters.query ?? ""}
          onChange={(e) => set({ ...filters, query: e.target.value })}
          placeholder="Search events and owner notes"
        />
        <select
          aria-label="Resident"
          value={filters.actor ?? ""}
          onChange={(e) =>
            set({
              ...filters,
              actor: e.target.value === "" ? undefined : Number(e.target.value),
            })
          }
        >
          <option value="">All residents</option>
          {data.ids.map((i) => (
            <option key={i} value={i}>
              {who(i)}
            </option>
          ))}
        </select>
        <select
          aria-label="Event type"
          value={filters.kind ?? ""}
          onChange={(e) => set({ ...filters, kind: e.target.value })}
        >
          <option value="">All events</option>
          {[
            "activity",
            "decision",
            "project",
            "visitor",
            "message",
            "relationship",
            "proposal",
            "plan",
            "refusal",
            "reservation",
            "outcome",
            "favor",
            "correspondence",
            "advice",
            "journey",
            "attendance",
            "reflection",
          ].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <input
          aria-label="Valley day"
          placeholder="Day"
          min={1}
          type="number"
          value={filters.day ?? ""}
          onChange={(e) =>
            set({ ...filters, day: Number(e.target.value) || undefined })
          }
        />
        <button className="primary">Search</button>
        <button
          type="button"
          onClick={() => {
            set({});
            search({});
          }}
        >
          Clear
        </button>
      </form>
      {params.link && (
        <p>
          Linked by {params.link} · {params.value}{" "}
          <button onClick={() => search({ ...filters })}>
            Return to search
          </button>
        </p>
      )}
      <div className="archive">
        <section ref={scroll}>
          {error ||
            (!list.length &&
              (busy
                ? "Loading…"
                : "No saved events match. Try another day or refresh after the next save."))}
          {list.map((e) => (
            <button
              key={e.ref}
              aria-pressed={e.ref === ref}
              onClick={() => focus(e.ref)}
            >
              <small>
                {stamp(e.minute)}
                <br />
                {e.detail.kind}
                {e.note ? " ✎" : ""}
              </small>
              <span>
                <b>{who(e.actor)}</b>
                <br />
                {e.detail.text}
              </span>
            </button>
          ))}
          {more && (
            <button
              disabled={busy}
              onClick={() => search({ ...params, before: list.at(-1).ref })}
            >
              Load older events
            </button>
          )}
        </section>
        {row && (
          <Trace
            key={ref}
            {...{ data, row, api, pick, follow }}
            saved={(note) =>
              store(list.map((e) => (e.ref === ref ? { ...e, note } : e)))
            }
          />
        )}
      </div>
    </>
  );
}
function Compare({ api, data }) {
  const max = Math.floor(data.time / 1440) + 1;
  const [from, start] = useState(1),
    [to, end] = useState(max),
    [label, name] = useState(""),
    [runs, save] = useState([]),
    [ids, choose] = useState([]),
    [error, say] = useState("");
  async function reload() {
    try {
      const r = await api("compare");
      save(r.runs);
      choose(r.runs.slice(0, 2).map((x) => x.ref));
    } catch (e) {
      say(e.message);
    }
  }
  useEffect(() => {
    reload();
  }, []);
  async function submit(e) {
    e.preventDefault();
    say("");
    const action = e.nativeEvent.submitter.value;
    try {
      const r = await api(action, { from, to, label });
      if (action === "capture") {
        name("");
        await reload();
        return;
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([JSON.stringify(r, null, 2)], { type: "application/json" }),
      );
      a.download = "valley-days-" + from + "-" + to + ".json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch (e) {
      say(e.message);
    }
  }
  const [a, b] = ids.map((id) => runs.find((r) => r.ref === id)?.metrics);
  return (
    <section className="register">
      <h2>Compare saved periods</h2>
      <p>
        Use equal spans of valley days for a fair comparison. Each capture
        freezes totals from saved journals. Today is a partial day.
      </p>
      <form onSubmit={submit}>
        <label>
          From day
          <input
            type="number"
            min="1"
            max={max}
            required
            value={from}
            onChange={(e) => start(Number(e.target.value))}
          />
        </label>
        <label>
          Through day
          <input
            type="number"
            min={from}
            max={max}
            required
            value={to}
            onChange={(e) => end(Number(e.target.value))}
          />
        </label>
        <label>
          Private label
          <input
            maxLength={60}
            value={label}
            onChange={(e) => name(e.target.value)}
          />
        </label>
        <button className="primary" value="capture" disabled={!label.trim()}>
          Capture period
        </button>
        <button value="export">Export redacted JSON</button>
      </form>
      <p>
        {error ||
          "Exports contain only day numbers and aggregate counts. Plans and favors count distinct IDs. Entries include each participant’s perspective."}
      </p>
      {a && (
        <table>
          <thead>
            <tr>
              <th>Measure</th>
              {[0, 1].map((k) => (
                <th key={k}>
                  <select
                    aria-label={"Period " + (k + 1)}
                    value={ids[k] ?? ""}
                    onChange={(e) =>
                      choose(
                        k ? [ids[0], e.target.value] : [e.target.value, ids[1]],
                      )
                    }
                  >
                    <option disabled value="">
                      Capture another period
                    </option>
                    {runs.map((r) => (
                      <option key={r.ref} value={r.ref}>
                        {r.label} · D{r.metrics.from}–{r.metrics.to}
                      </option>
                    ))}
                  </select>
                </th>
              ))}
              <th>Change</th>
            </tr>
          </thead>
          <tbody>
            {Object.keys(a)
              .filter((k) => !["from", "to"].includes(k))
              .map((k) => (
                <tr key={k}>
                  <td>{k}</td>
                  <td>{a[k]}</td>
                  <td>{b?.[k]}</td>
                  <td>
                    {b?.[k] != null
                      ? (b[k] > a[k] ? "+" : "") + (b[k] - a[k])
                      : "—"}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function Ledger({ api, data, pick }) {
  const [utc, date] = useState(today),
    [result, store] = useState(),
    [error, say] = useState(""),
    [revision, reload] = useState(0);
  useEffect(() => {
    let alive = true;
    store(null);
    say("");
    api("observe", { costs: true, utc })
      .then((r) => alive && store(r))
      .catch((e) => alive && say(e.message));
    return () => {
      alive = false;
    };
  }, [utc, revision]);
  const budget = data.money;
  return (
    <section className="register">
      <h2>Usage and reconciliation</h2>
      <p>
        Today · {usd(budget.committed)} committed of {usd(budget.budget)}{" "}
        including {usd(budget.trial)} in separate trials.{" "}
        {budget.blocked ? "Local fallback active." : ""}
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          reload(revision + 1);
        }}
      >
        <label>
          UTC billing day
          <input
            type="date"
            value={utc}
            min="2000-01-01"
            max={today()}
            onChange={(e) => date(e.target.value)}
          />
        </label>
        <button className="primary">Refresh</button>
      </form>
      <p role="status">
        {error ||
          "Enter the provider total for this valley and UTC day only. Exclude separate trials. An empty field clears the invoice. Billing entries never release spend holds."}
      </p>
      {result && (
        <>
          {!result.rows.length && <p>No model calls recorded on this date.</p>}
          {result.totals.map((r) => (
            <form
              key={r.provider}
              onSubmit={async (e) => {
                e.preventDefault();
                const v = e.target.elements.bill.value;
                try {
                  await api("reconcile", {
                    utc,
                    provider: r.provider,
                    usd: v ? Number(v) : null,
                  });
                  reload(revision + 1);
                } catch (e) {
                  say(e.message);
                }
              }}
            >
              <div>
                <b>{providers[r.provider]}</b>
                <p>
                  {r.attempts} calls · {r.unknown} unknown
                </p>
              </div>
              <div>
                Known estimates<p>{usd(r.estimate)}</p>
              </div>
              <label>
                Billed USD
                <input
                  type="number"
                  name="bill"
                  step="any"
                  min="0"
                  max="1000000"
                  defaultValue={r.billed ?? ""}
                  placeholder="Unreported"
                />
              </label>
              <button className="primary">Save invoice</button>
              <div>
                Variance<p>{usd(r.variance)}</p>
              </div>
            </form>
          ))}
          <table>
            <thead>
              <tr>
                {[
                  "Resident",
                  "Task",
                  "Provider",
                  "Calls",
                  "Backups",
                  "Non-OK",
                  "Unknown",
                  "Estimated",
                ].map((v) => (
                  <th key={v}>{v}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.ids.flatMap((i) => {
                const list = result.rows.filter((r) => r.actor === i);
                return (
                  list.length ? list : [{ attempts: 0, estimate: 0 }]
                ).map((r, k) => (
                  <tr key={i + "-" + k}>
                    <td>
                      <button onClick={() => pick(i, true)}>{who(i)}</button>
                    </td>
                    <td>{tasks[r.task] ?? (r.attempts ? "Legacy" : "—")}</td>
                    <td>{providers[r.provider] ?? "—"}</td>
                    <td>{r.attempts}</td>
                    <td>{r.backups ?? 0}</td>
                    <td>{r.incomplete ?? 0}</td>
                    <td>{r.unknown ?? 0}</td>
                    <td>{usd(r.estimate)}</td>
                  </tr>
                ));
              })}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}
export function Observation(props) {
  const [tab, open] = useState("History"),
    t = props.data.telemetry;
  return (
    <div className="observation">
      <div className="obsbar">
        <nav>
          {["History", "Compare", "Costs"].map((k) => (
            <button
              key={k}
              className={tab === k ? "on" : ""}
              onClick={() => open(k)}
            >
              {k}
            </button>
          ))}
        </nav>
        {t && (
          <small title="Most recent 300 ticks. Memory covers the whole Node process.">
            {t.streams} streams · P95 {t.p95.toFixed(2)} ms · {t.over}/
            {t.samples} over 50 ms · {Math.round(t.rss / 1048576)} MiB
          </small>
        )}
      </div>
      {tab === "History" ? (
        <History {...props} />
      ) : tab === "Compare" ? (
        <Compare {...props} />
      ) : (
        <Ledger {...props} />
      )}
    </div>
  );
}
