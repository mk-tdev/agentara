import { scope } from "./session.js";
import React, { useEffect, useState } from "react";
import { profiles, first } from "./map.js";
import { pilot, providers, routeFor } from "./pilot.js";
import { Head } from "./mission-life.jsx";
import { awake } from "./rest.js";

const stamp = (t) =>
  "D" +
  (Math.floor(t / 1440) + 1) +
  " " +
  String(Math.floor(t / 60) % 24).padStart(2, "0") +
  ":" +
  String(t % 60).padStart(2, "0");
const money = (n) => (n == null ? "Unpriced" : "$" + Number(n).toFixed(7));
const who = (i) => profiles[i]?.name ?? "Visitor";
export function OwnerLogin({ api, unlock }) {
  const [error, say] = useState("");
  return (
    <form
      className="owner-login"
      onSubmit={async (e) => {
        e.preventDefault();
        const field = e.currentTarget.elements.token;
        try {
          const r = api("login", { token: field.value });
          field.value = "";
          await r;
          unlock();
        } catch {
          say("Access denied");
        }
      }}
    >
      <small>Agentara / Mission Control</small>
      <h2>Owner sign in</h2>
      <label>
        Access token
        <input name="token" type="password" autoComplete="off" required />
      </label>
      <p role="alert">{error}</p>
      <button className="primary">Unlock console</button>
    </form>
  );
}
export function Credentials({ data, api, update }) {
  const [provider, set] = useState("openai"),
    [msg, say] = useState("");
  const status = data.credentials[provider];
  async function send(value) {
    try {
      const r = await api("credential", { provider, ...value });
      update(r);
      say(
        value.remove
          ? scope
            ? "Key removed. Residents using this provider are back on local rules."
            : "Stored override removed"
          : "Key saved. Applies to the next request.",
      );
    } catch (e) {
      say(e.message);
    }
  }
  return (
    <form
      className="credentials"
      onSubmit={(e) => {
        e.preventDefault();
        const f = e.currentTarget.elements.secret;
        send({ key: f.value.trim() });
        f.value = "";
      }}
    >
      <small>
        {scope
          ? "Guest valley · your keys only"
          : "Server credentials / shared by provider"}
      </small>
      <label>
        Provider key
        <select
          value={provider}
          onChange={(e) => {
            set(e.target.value);
            say("");
          }}
        >
          {Object.keys(data.credentials).map((k) => (
            <option value={k} key={k}>
              {providers[k]} · {data.credentials[k]}
            </option>
          ))}
        </select>
      </label>
      <label>
        {status === "missing" ? "API key" : "Replace API key"}
        <input
          name="secret"
          key={provider}
          type="password"
          minLength="12"
          maxLength="2048"
          required
          autoComplete="new-password"
          placeholder="Paste a key once"
        />
      </label>
      <p>
        {scope
          ? "Keys are encrypted for this valley and disappear when it closes. Choose a provider and save a route below to use your key."
          : "Saved keys are encrypted on the server. A saved key takes precedence over the environment for every resident using this provider."}
      </p>
      <button className="primary">Save {providers[provider]} key</button>
      {status === "vault" && (
        <button
          type="button"
          className="row"
          onClick={() => send({ remove: true })}
        >
          {scope
            ? "Remove key and use simulation"
            : "Remove override and use environment if set"}
        </button>
      )}
      <p role="status">{msg}</p>
    </form>
  );
}

function threads(messages, circle) {
  const groups = new Map();
  for (const { actor, minute, detail: d, channel, usd, usage } of messages) {
    const id =
      d.conversation ??
      d.thread ??
      (d.plan
        ? "walk:" + d.plan
        : d.other != null
          ? (channel ?? "encounter:" + [actor, d.other].sort().join("-"))
          : "visitor:" + (d.guest ?? 0) + ":" + actor);
    if (!groups.has(id))
      groups.set(id, {
        id,
        title: d.thread
          ? "Market Square"
          : d.other != null
            ? first(actor) + " + " + first(d.other)
            : (d.who ?? "Visitor") + " + " + first(actor),
        topic: d.topic,
        turns: [],
      });
    groups
      .get(id)
      .turns.unshift({ ...d, minute, usd, usage, speaker: d.speaker ?? actor });
  }
  if (circle) {
    groups.delete(circle.id);
    return [{ ...circle, title: "Market Square" }, ...groups.values()];
  }
  return [...groups.values()];
}

export function Conversations({ data, api, pick, show }) {
  const [ledger, set] = useState({ messages: [], calls: [], totals: {} }),
    [selected, focus] = useState(),
    [error, say] = useState(""),
    [view, tab] = useState("Transcript"),
    [topic, type] = useState(
      "What would make a training walk work for everyone tomorrow?",
    );
  useEffect(() => {
    let active = true,
      timer;
    async function refresh() {
      await awake();
      if (!active) return;
      try {
        const next = await api("conversations");
        if (active) set(next);
      } catch (e) {
        if (active) say(e.message);
      }
      if (active) timer = setTimeout(refresh, 2200);
    }
    refresh();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, []);
  const { calls, totals, messages } = ledger,
    groups = threads(messages, data.circle),
    g = groups.find((v) => v.id === selected) ?? groups[0];
  const lookup = new Map(calls.map((c) => [c.ref, c]));
  const associated = (t) => lookup.get(t.call) ?? (t.call ? t : null);
  const related = g?.turns.map(associated).filter(Boolean) ?? [];
  const notes =
    ledger.notes?.filter((e) => e.detail.conversation === g?.id) ?? [];
  const running = data.circle && !data.circle.ended;
  return (
    <main className="talk">
      <aside className="channels">
        <div className="line">
          <h2>Conversations</h2>
          <small>{groups.length}</small>
        </div>
        <p>Recent exchanges</p>
        {groups.map((v) => (
          <button
            key={v.id}
            className={v === g ? "selected" : ""}
            onClick={() => {
              focus(v.id);
              tab("Transcript");
            }}
          >
            <small>
              {v.turns.length ? stamp(v.turns.at(-1).minute) : "Pending"} ·{" "}
              {v.turns.length} {v.turns.length === 1 ? "turn" : "turns"}
              {data.dialogues?.some((c) => c.id === v.id) ? " · Live" : ""}
            </small>
            <span className="heads">
              {[...new Set(v.turns.map((t) => t.speaker))]
                .filter((k) => profiles[k])
                .slice(0, 5)
                .map((k) => (
                  <Head key={k} i={k} size={30} />
                ))}
            </span>
            <strong>{v.title}</strong>
            <span>{v.turns.at(-1)?.text ?? v.status}</span>
          </button>
        ))}
      </aside>
      <article>
        <div className="line">
          <h1>
            {view === "Transcript"
              ? (g?.title ?? "Conversations")
              : "Call ledger"}
          </h1>
          <small>{view === "Transcript" ? g?.status : "Latest 100"}</small>
        </div>
        <nav>
          {["Transcript", "Provider calls", "Arrange discussion"].map((k) => (
            <button
              className={k === view ? "on" : ""}
              key={k}
              onClick={() => tab(k)}
            >
              {k}
            </button>
          ))}
        </nav>
        {error && <p role="alert">{error}</p>}
        {view === "Transcript" && (
          <>
            {!g && (
              <p>
                No conversations yet. Residents can speak when they cross paths.
              </p>
            )}
            {g?.topic && (
              <div className="brief">
                <small>Operator topic · Five residents</small>
                <p>{g.topic}</p>
              </div>
            )}
            {g?.turns.map(
              (
                {
                  minute,
                  text,
                  speaker,
                  reason,
                  call,
                  via,
                  question,
                  who: visitor,
                  model,
                  intent,
                },
                k,
              ) => {
                const r = associated(g.turns[k]);
                return (
                  <section className="utterance said" key={k}>
                    {profiles[speaker] && <Head i={speaker} size={52} />}
                    <div>
                      {question && (
                        <p>
                          <b>{visitor || "Visitor"}</b> · {question}
                        </p>
                      )}
                      <div className="line">
                        <button onClick={() => pick(speaker, true)}>
                          {who(speaker)} ↗
                        </button>
                        <time>{stamp(minute)}</time>
                      </div>
                      <p>{text}</p>
                      {intent && intent !== "talk" && (
                        <small>
                          {
                            {
                              end: "Chose to finish",
                              propose: "Suggested a plan",
                              accept: "Accepted",
                              decline: "Declined",
                            }[intent]
                          }
                        </small>
                      )}
                      {call && profiles[speaker] && (
                        <a
                          className="request-link"
                          href={
                            scope +
                            "/mission?resident=" +
                            speaker +
                            "&request=" +
                            call +
                            "#agents"
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          View prompt #{call} ↗
                        </a>
                      )}
                      <small>
                        {providers[via]} {model} {reason && " / " + reason}
                        {r && (
                          <>
                            {" "}
                            ·{" "}
                            {r.usage
                              ? r.usage.input +
                                " in / " +
                                r.usage.output +
                                " out"
                              : "No usage"}{" "}
                            · {money(r.usd)}
                          </>
                        )}
                      </small>
                    </div>
                  </section>
                );
              },
            )}
            {notes.length > 0 && (
              <div className="brief">
                <small>Decisions and changes</small>
                {notes.map(({ minute, detail }, k) => (
                  <p key={k}>
                    <time>{stamp(minute)}</time> ·{" "}
                    {detail.kind === "relationship" ? "Private · " : ""}
                    {detail.text}
                  </p>
                ))}
              </div>
            )}
            {related.length > 0 && (
              <p className="subtotal">
                Estimated for visible turns ·{" "}
                {related.some((r) => r.usd == null)
                  ? "Partially priced"
                  : money(related.reduce((s, r) => s + r.usd, 0))}
              </p>
            )}
            {running && g?.id === data.circle.id && (
              <p>
                {g.status === "gathering"
                  ? "Waiting for everyone to reach Market Square."
                  : g.status === "scheduled"
                    ? "Scheduled after work."
                    : "Listening for the next reply…"}
              </p>
            )}
          </>
        )}
        {view === "Provider calls" && (
          <>
            <p>
              Each attempt is counted once. Tokens come from the provider. USD
              is estimated at known standard rates. An unpriced call may still
              be billed.
            </p>
            {calls.map((c) => (
              <section className="utterance" key={c.ref}>
                <div className="line">
                  <button onClick={() => pick(c.actor, true)}>
                    {who(c.actor)} ↗
                  </button>
                  <b>{money(c.usd)}</b>
                </div>
                {profiles[c.actor] && (
                  <a
                    className="request-link"
                    href={
                      scope +
                      "/mission?resident=" +
                      c.actor +
                      "&request=" +
                      c.ref +
                      "#agents"
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    View prompt #{c.ref} ↗
                  </a>
                )}
                <p>
                  {providers[c.provider]} / {c.model} · {c.status} ·{" "}
                  {c.elapsed ?? "–"} ms
                </p>
                <small>
                  #{c.ref} ·{" "}
                  {new Date(c.started)
                    .toISOString()
                    .slice(0, 19)
                    .replace("T", " ")}{" "}
                  UTC
                </small>
                {c.usage && (
                  <p>
                    {c.usage.input} input ({c.usage.cached} cached,{" "}
                    {c.usage.writes} cache writes) · {c.usage.output} output
                  </p>
                )}
              </section>
            ))}
            {!calls.length && <p>No provider calls recorded.</p>}
          </>
        )}
        {view === "Arrange discussion" && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const r = await api("convene", { topic });
                focus(r.circle.id);
                say("");
                tab("Transcript");
              } catch (e) {
                say(e.message);
              }
            }}
          >
            <small>In person / Market Square</small>
            <p>
              The five residents finish their current plans and walk to the
              square after work. They speak only once everyone is in earshot.
              The discussion uses up to ten calls. Ideas raised here do not
              automatically book an outing.
            </p>
            <label>
              Opening topic
              <textarea
                rows="4"
                value={topic}
                required
                maxLength="240"
                onChange={(e) => type(e.target.value)}
              />
            </label>
            <button
              className="primary"
              disabled={
                !!running || data.money.blocked || data.limit - data.used < 10
              }
            >
              {running
                ? "Meeting already scheduled"
                : data.money.blocked
                  ? "Local simulation"
                  : data.limit - data.used < 10
                    ? "Needs 10 remaining calls"
                    : "Invite the five residents ›"}
            </button>
          </form>
        )}
      </article>
      <aside className="meter">
        <small>Today / UTC</small>
        <h1>
          {totals.usd != null
            ? money(totals.usd)
            : totals.attempts
              ? "Unpriced"
              : "$0.00"}
        </h1>
        <p>Estimated spend · {totals.unpriced ?? 0} unpriced</p>
        {data.money.trial > 0 && (
          <p>
            Isolated trial · {money(data.money.trial)} included in today's
            allowance
          </p>
        )}
        <progress value={data.money.committed} max={data.money.budget || 1} />
        <p>
          ${data.money.committed.toFixed(6)} of ${data.money.budget} committed ·{" "}
          {data.used} calls ·{" "}
          {data.money.blocked ? "Local simulation" : "Budget available"}
        </p>
        <button className="row" onClick={() => tab("Provider calls")}>
          Inspect call ledger ›
        </button>
        {!!ledger.distribution?.length && (
          <details>
            <summary>
              Spend by resident · {ledger.distribution.length} active
            </summary>
            {ledger.distribution.map((r) => (
              <p key={r.actor}>
                {who(r.actor)} · {r.calls} calls · {money(r.usd)}{" "}
                {totals.usd > 0 &&
                  r.usd != null &&
                  " / " + ((100 * r.usd) / totals.usd).toFixed(1) + "%"}
              </p>
            ))}
          </details>
        )}
        <h2>First five</h2>
        {pilot.map((i) => {
          const r = routeFor(data.settings, i);
          return (
            <button className="row" key={i} onClick={() => pick(i, true)}>
              <b>{who(i)} ↗</b>
              <p>
                {providers[r.provider]} {r.model}
              </p>
            </button>
          );
        })}
        <button className="primary" onClick={() => show("System")}>
          Configure providers ›
        </button>
      </aside>
    </main>
  );
}
