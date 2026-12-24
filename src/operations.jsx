import React, { useEffect, useState, useRef } from "react";
import { profiles } from "./map.js";
import { tasks, providers } from "./pilot.js";
import "./operations.css";

const amount = (x) => (x == null ? "unknown" : "$" + Number(x).toFixed(6));
function useAction() {
  const [status, say] = useState(""),
    [busy, wait] = useState(false);
  const lock = useRef(false);
  async function run(work) {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    say("");
    try {
      say(await work());
    } catch (e) {
      say(e.message);
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  return {
    run,
    busy,
    status: <p role="status">{busy ? "Working…" : status}</p>,
  };
}
function diff(a, b) {
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])];
  return keys.filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
}
function label(k) {
  if (k === "limits") return "Daily limits";
  if (k === "localOnly") return "Stop paid inference";
  const [who, task] = k.split(":");
  return (
    (who === "town"
      ? "Town"
      : who === "pilot"
        ? "Pilot"
        : (profiles[Number(who)]?.name ?? who)) +
    (task ? " · " + tasks[task] : "")
  );
}
function display(v) {
  if (v === undefined) return "Inherit";
  if (typeof v === "boolean") return v ? "On" : "Off";
  if (!v.provider) return JSON.stringify(v, null, 2);
  return [
    providers[v.provider],
    v.model,
    v.prices && "Rates " + v.prices.join(" / "),
    v.backup && "Backup " + display(v.backup),
  ]
    .filter(Boolean)
    .join(" · ");
}
function Comparison({ current, previous }) {
  return (
    <div className="ops-compare">
      <div>
        <small>Active</small>
        <pre>{current}</pre>
      </div>
      <div>
        <small>Selected</small>
        <pre>{previous}</pre>
      </div>
    </div>
  );
}

export function PromptHistory({
  api,
  actor,
  part,
  revision,
  value,
  base,
  refresh,
  dirty,
  activeDraft,
}) {
  const [rows, load] = useState([]),
    [choice, choose] = useState(null);
  const { busy, status, run } = useAction();
  function fetchPage(before) {
    run(async () => {
      const result = await api("promptHistory", { actor, part, before });
      const list = before ? [...rows, ...result.revisions] : result.revisions;
      load(list);
      if (choice === null)
        choose(list.find((x) => x.revision < revision)?.revision ?? 0);
      return "";
    });
  }
  const row = rows.find((r) => r.revision === choice);
  return (
    <details
      className="ops"
      onToggle={(e) => {
        if (e.currentTarget.open) fetchPage();
      }}
    >
      <summary>Compare and restore prompts</summary>
      {dirty && (
        <>
          <p>Review unsaved changes</p>
          <Comparison current={value} previous={activeDraft} />
        </>
      )}
      {!!revision && (
        <>
          <label>
            Earlier revision
            <select
              value={choice ?? 0}
              onChange={(e) => choose(Number(e.target.value))}
            >
              {rows
                .filter((x) => x.revision < revision)
                .map((r) => (
                  <option key={r.revision} value={r.revision}>
                    Revision {r.revision} ·{" "}
                    {new Date(r.modified).toLocaleString()}
                  </option>
                ))}
              <option value={0}>Original default</option>
            </select>
          </label>
          {rows.at(-1)?.revision > 1 && (
            <button
              disabled={busy}
              onClick={() => fetchPage(rows.at(-1).revision)}
            >
              Load earlier revisions
            </button>
          )}
          <Comparison current={value} previous={row?.body ?? base} />
          {row?.body == null && (
            <p>This selection follows the current default.</p>
          )}
          <button
            className="ops-action"
            disabled={busy || dirty || choice == null || choice >= revision}
            onClick={() =>
              run(async () => {
                if (
                  !window.confirm(
                    "Publish this version as a new " +
                      (actor === -1 ? "shared" : "personal") +
                      " revision?",
                  )
                )
                  return "";
                const r = await api("restorePrompt", {
                  actor,
                  part,
                  revision,
                  target: choice,
                });
                await refresh();
                return "Restored as revision " + r.revision;
              })
            }
          >
            Restore selected prompt
          </button>
        </>
      )}
      {!revision && <p>No published revisions for this layer.</p>}
      {dirty && <p>Save or discard the draft before restoring.</p>}
      {status}
    </details>
  );
}

export function Review({ api, entry, prior, actor, refresh, generation }) {
  const [open, set] = useState(false),
    [mode, select] = useState("correct"),
    [note, write] = useState(""),
    [history, load] = useState([]);
  const { run, busy, status } = useAction();
  const identity = { actor, generation, experience: entry.id };
  const get = async () => load((await api("reviewHistory", identity)).reviews);
  return (
    <details
      className="ops"
      onToggle={(e) => {
        const next = e.currentTarget.open;
        set(next);
        if (next)
          run(async () => {
            await get();
            return "";
          });
      }}
    >
      <summary>
        {prior && prior.mode !== "restore"
          ? prior.mode === "correct"
            ? "Corrected recall"
            : "Excluded from recall"
          : "Review memory"}
      </summary>
      {open && (
        <>
          <p>
            Changes apply only to {profiles[actor].name}’s future recall in the
            original audience. The event, conversation and other residents’
            records stay intact.
          </p>
          <label>
            Recall policy
            <select value={mode} onChange={(e) => select(e.target.value)}>
              <option value="correct">Add an attributed correction</option>
              <option value="exclude">Exclude from future recall</option>
              {prior && prior.mode !== "restore" && (
                <option value="restore">Restore original recall</option>
              )}
            </select>
          </label>
          {mode === "correct" && (
            <label>
              Correction
              <textarea
                rows={3}
                value={note}
                maxLength={240}
                onChange={(e) => write(e.target.value)}
              />
            </label>
          )}
          <p>
            <strong>Preview</strong> ·{" "}
            {mode === "correct"
              ? "Operator correction · " + note
              : mode === "exclude"
                ? "Omit this experience"
                : entry.note}
          </p>
          <button
            className="ops-action"
            disabled={busy || (mode === "correct" && !note.trim())}
            onClick={() =>
              run(async () => {
                if (
                  !window.confirm(
                    "Apply this review to " +
                      profiles[actor].name +
                      "’s future recall?",
                  )
                )
                  return "";
                const result = await api("reviewMemory", {
                  ...identity,
                  mode,
                  note,
                  revision: prior?.revision ?? 0,
                });
                write("");
                select("correct");
                await refresh();
                await get();
                return "Review " + result.revision + " saved.";
              })
            }
          >
            Apply review
          </button>
          {status}
          {history.map((r) => (
            <p key={r.revision}>
              <small>
                R{r.revision} · {new Date(r.recorded).toLocaleString()} ·{" "}
                {r.mode}
              </small>{" "}
              {r.note}
            </p>
          ))}
        </>
      )}
    </details>
  );
}

function PolicyHistory({ data, api, update }) {
  const [rows, load] = useState([]),
    [version, choose] = useState(null);
  const { busy, status, run } = useAction();
  const fetchPage = (before) =>
    run(async () => {
      const page = await api("versions", { before });
      const list = before ? [...rows, ...page.versions] : page.versions;
      load(list);
      choose(list.find((x) => x.version < data.version)?.version ?? null);
      return "";
    });
  const old = rows.find((r) => r.version === version);
  const restore = old
    ? {
        ...old.settings,
        ...(data.settings.localOnly ? { localOnly: true } : {}),
      }
    : null;
  const changes = old ? diff(data.settings, restore) : [];
  return (
    <details
      className="ops"
      onToggle={(e) => {
        if (e.currentTarget.open) fetchPage();
      }}
    >
      <summary>Policy revisions · R{data.version}</summary>
      {old ? (
        <>
          <label>
            Compare current routes and limits with
            <select
              value={version}
              onChange={(e) => choose(Number(e.target.value))}
            >
              {rows
                .filter((r) => r.version < data.version)
                .map((r) => (
                  <option key={r.version} value={r.version}>
                    R{r.version} · {r.change} ·{" "}
                    {new Date(r.published).toLocaleString()}
                  </option>
                ))}
            </select>
          </label>
          {rows.length % 30 === 0 && rows.at(-1)?.version > 0 && (
            <button
              disabled={busy}
              onClick={() => fetchPage(rows.at(-1).version)}
            >
              Load earlier versions
            </button>
          )}
          {changes.map((k) => (
            <div key={k}>
              <strong>{label(k)}</strong>
              <Comparison
                current={display(data.settings[k])}
                previous={display(restore[k])}
              />
            </div>
          ))}
          {!changes.length && <p>Same effective policy.</p>}
          <p>
            Restoring publishes a new revision. Saved credentials, resident
            histories, spending and an active inference stop are preserved.
          </p>
          <button
            className="ops-action"
            disabled={busy || !changes.length}
            onClick={() =>
              run(async () => {
                if (
                  !window.confirm(
                    "Restore routes and limits from revision " +
                      version +
                      "? Enabled providers may receive future requests.",
                  )
                )
                  return "";
                const r = await api("restorePolicy", {
                  version: data.version,
                  target: version,
                });
                update(r);
                return "Published revision " + r.version;
              })
            }
          >
            Restore policy
          </button>
        </>
      ) : (
        <p>No earlier recorded policy.</p>
      )}
      {status}
    </details>
  );
}

function Probe({ api, data, i, reload }) {
  const [task, choose] = useState("conversation"),
    [routes, load] = useState([]),
    [error, fail] = useState("");
  const { run, busy, status } = useAction();
  useEffect(() => {
    let live = true;
    api("routing", { actor: i })
      .then((v) => {
        if (live) load(v.tasks);
      })
      .catch((e) => {
        if (live) fail(e.message);
      });
    return () => {
      live = false;
    };
  }, [i, data.version]);
  const row = routes.find((r) => r.task === task);
  return (
    <details className="ops">
      <summary>Check a provider · {profiles[i].name}</summary>
      <p>
        Choose a person in the roster to check their effective primary provider.
        This sends a short connectivity request without resident or visitor
        data. It can run while the clock is paused.
      </p>
      <label>
        Task
        <select value={task} onChange={(e) => choose(e.target.value)}>
          {Object.entries(tasks).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      {row && (
        <p>
          <strong>{display({ ...row.route, backup: null })}</strong> ·{" "}
          {row.source} · {row.status}
        </p>
      )}
      <p>
        One billable request · $0.02 maximum reservation · no retry or backup
      </p>
      <button
        className="ops-action"
        disabled={busy || row?.status !== "Configured" || data.money.blocked}
        onClick={() =>
          run(async () => {
            if (
              !window.confirm(
                "Use one paid call to " +
                  providers[row.route.provider] +
                  " for this check?",
              )
            )
              return "";
            const r = await api("probe", {
              actor: i,
              task,
              version: data.version,
              generation: data.generation,
              confirm: true,
            });
            reload();
            return (
              r.provider +
              " · " +
              r.model +
              " · " +
              r.status +
              " · " +
              r.elapsed +
              " ms · " +
              (r.usd == null
                ? amount(r.held) + " held"
                : amount(r.usd) + " estimated")
            );
          })
        }
      >
        Run paid check
      </button>
      {error}
      {status}
    </details>
  );
}

function Limits({ api, data, i, update, usage }) {
  const levels = [
    ["resident/" + i, profiles[i].name],
    ...Object.entries(tasks).map(([k, v]) => [
      "resident/" + i + "/" + k,
      profiles[i].name + " · " + v,
    ]),
    ...Object.entries(tasks).map(([k, v]) => [
      "task/" + k,
      "All residents · " + v,
    ]),
    ...Object.entries(providers)
      .filter(([k]) => k !== "local" && (!data.guestWorld || k !== "ollama"))
      .map(([k, v]) => ["provider/" + k, "Provider · " + v]),
  ];
  const [key, set] = useState(levels[0][0]);
  const { busy, status, run } = useAction();
  const limit = data.settings.limits?.[key],
    u = usage[key];
  return (
    <details className="ops">
      <summary>
        Daily limits · {Object.keys(data.settings.limits ?? {}).length} active
      </summary>
      <p>
        The strictest applicable limit wins. Blank fields inherit the valley
        ceiling. Zero keeps that scope local. Usage resets at UTC midnight.
      </p>
      <form
        key={key + "/" + data.version}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const value = (k) => (f.get(k) === "" ? null : Number(f.get(k)));
          run(async () => {
            const reply = await api("setLimit", {
              version: data.version,
              target: key,
              usd: value("usd"),
              calls: value("calls"),
            });
            update(reply);
            return "Limit saved in revision " + reply.version;
          });
        }}
      >
        <label>
          Limit scope
          <select value={key} onChange={(e) => set(e.target.value)}>
            {levels.map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <p>
          {u?.calls ?? 0} attempts · {amount(u?.usd ?? 0)} spent or held{" "}
          {u?.unknown ? " · unpriced attempts" : ""}
        </p>
        <div className="ops-pair">
          <label>
            USD per day
            <input
              name="usd"
              type="number"
              step="0.000001"
              min="0"
              max="5"
              placeholder="Inherit"
              defaultValue={limit?.usd ?? ""}
            />
          </label>
          <label>
            Calls per day
            <input
              name="calls"
              type="number"
              min="0"
              max="1000000"
              placeholder="Inherit"
              defaultValue={limit?.calls ?? ""}
            />
          </label>
        </div>
        <button className="ops-action" disabled={busy}>
          Save daily limit
        </button>
      </form>
      {status}
      {Object.entries(data.settings.limits ?? {}).map(([k, l]) => (
        <p key={k}>
          <b>{levels.find((a) => a[0] === k)?.[1] ?? k}</b> ·{" "}
          {l.calls ?? "No extra cap"} calls ·{" "}
          {l.usd == null ? "Shared budget" : amount(l.usd)}
        </p>
      ))}
    </details>
  );
}

export function Operations({ api, data, i, update, pick }) {
  const [report, load] = useState({ rows: [], usage: {} }),
    [error, fail] = useState(""),
    [nonce, bump] = useState(0),
    [ack, set] = useState([]);
  useEffect(() => {
    let live = true,
      timer;
    async function sync() {
      try {
        const r = await api("operations");
        if (live) {
          load(r);
          fail("");
        }
      } catch (e) {
        if (live) fail(e.message);
      }
      if (live) timer = setTimeout(sync, 12000);
    }
    sync();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [nonce, data.version]);
  const alerts = [];
  if (error) alerts.push(["Connection lost · " + error]);
  if (data.money.blocked)
    alerts.push([
      data.settings.localOnly
        ? "Inference stopped by operator"
        : "Daily inference unavailable · check spending and limits",
    ]);
  else if (data.money.committed >= 0.8 * data.money.budget)
    alerts.push(["Daily spending is at least 80% of the valley limit"]);
  if (data.telemetry.p95 >= 25)
    alerts.push(["Slow simulation · check tick latency and open streams"]);
  if (
    data.speed &&
    report.checkpoint &&
    Date.now() - Date.parse(report.checkpoint) > 45000
  )
    alerts.push(["Checkpoint overdue · check database availability"]);
  for (const actor of data.attention.overlooked)
    alerts.push([
      "Waiting 15+ valley minutes · " + profiles[actor].name,
      actor,
    ]);
  for (const row of report.rows)
    if (
      row.status !== "ok" &&
      (row.status !== "pending" || Date.now() - Date.parse(row.started) > 30000)
    )
      alerts.push([
        providers[row.provider] +
          " / " +
          row.model +
          " · " +
          row.status +
          " · check route and pricing",
        row.actor,
      ]);
  for (const [k, v] of Object.entries(data.settings.limits ?? {})) {
    const u = report.usage[k];
    if (
      (v.calls != null && (u?.calls ?? 0) >= v.calls) ||
      (v.usd != null && ((u?.usd ?? 0) >= v.usd || u?.unknown))
    )
      alerts.push([k + " · daily limit reached"]);
  }
  return (
    <section className="ops-board">
      <div className="ops-pulse">
        <b>
          {alerts.length
            ? alerts.length + (alerts.length === 1 ? " alert" : " alerts")
            : "No active alerts"}
        </b>
        <span>
          {data.telemetry.p95.toFixed(1)} ms p95 · {data.telemetry.streams}{" "}
          streams
        </span>
      </div>
      <small>
        Last database checkpoint ·{" "}
        {report.checkpoint
          ? new Date(report.checkpoint).toLocaleString()
          : "Waiting for first save"}
      </small>
      <div aria-live="polite">
        {alerts.map(([msg, actor]) => (
          <div key={msg} className="ops-alert">
            {actor != null ? (
              <button onClick={() => pick(actor, true)}>{msg} ↗</button>
            ) : (
              <span>{msg}</span>
            )}
            {ack.includes(msg) ? (
              <small>Seen</small>
            ) : (
              <button onClick={() => set([...ack, msg])}>Acknowledge</button>
            )}
          </div>
        ))}
      </div>
      <Probe
        key={i + "-" + data.version}
        {...{ api, data, i }}
        reload={() => bump((x) => x + 1)}
      />
      <Limits
        key={"limits-" + i}
        {...{ api, data, i, update, usage: report.usage }}
      />
      <PolicyHistory key={data.version} {...{ api, data, update }} />
    </section>
  );
}
