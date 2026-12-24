import { zones, totals, exceeds } from "./operations.mjs";
import { routeFor, pilot } from "../src/pilot.js";
const endpoints = {
  openai: "https://api.openai.com/v1/chat/completions",
  anthropic: "https://api.anthropic.com/v1/messages",
  ollama: "https://ollama.com/api/chat",
  gemini:
    "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
};

async function request(
  { provider, model, prices },
  key,
  instructions,
  input,
  post = fetch,
) {
  const headers = { "Content-Type": "application/json" };
  const messages = [{ role: "user", content: JSON.stringify(input) }];
  const body = { model, messages };
  if (provider === "anthropic") {
    Object.assign(headers, {
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
    });
    Object.assign(body, { system: instructions, max_tokens: 200 });
  } else {
    headers.Authorization = "Bearer " + key;
    messages.unshift({ role: "system", content: instructions });
    if (provider === "ollama")
      Object.assign(body, { stream: false, options: { num_predict: 200 } });
    else if (provider === "openai")
      Object.assign(body, {
        store: false,
        max_completion_tokens: 250,
        ...(model.startsWith("gpt-6-luna") ? { reasoning_effort: "none" } : {}),
      });
    else body.max_tokens = 200;
  }
  const res = await post(endpoints[provider], {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    redirect: "error",
    signal: AbortSignal.timeout(16000),
  });
  if (!res.ok) return { status: "HTTP " + res.status };
  const data = await res.json();
  const text =
    provider === "anthropic"
      ? data.content?.find((x) => x.type === "text")?.text
      : provider === "ollama"
        ? data.message?.content
        : data.choices?.[0]?.message?.content;
  const usage = normalizeUsage(provider, data);
  const content =
    typeof text === "string"
      ? text.replaceAll("\0", "").trim().slice(0, 600).toWellFormed()
      : "";
  return {
    text: content,
    status: content ? "ok" : "empty",
    usage,
    usd: estimate(provider, model, usage, prices),
  };
}
export async function completion(...args) {
  const result = await request(...args);
  if (!result.text) throw Error(result.status);
  return result.text;
}
export function normalizeUsage(provider, data) {
  const u = data.usage ?? {};
  const d = u.prompt_tokens_details ?? u.input_tokens_details ?? {};
  const cached = d.cached_tokens ?? u.cache_read_input_tokens ?? 0;
  const writes = d.cache_write_tokens ?? u.cache_creation_input_tokens ?? 0;
  const input =
    provider === "anthropic"
      ? u.input_tokens + cached + writes
      : (u.prompt_tokens ?? u.input_tokens ?? data.prompt_eval_count);
  const output = u.completion_tokens ?? u.output_tokens ?? data.eval_count;
  if (
    ![input, output, cached, writes].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    ) ||
    cached + writes > input
  )
    return null;
  return { input, output, cached, writes };
}
// USD per million tokens. Unknown price is distinct from free.
export function tariff(provider, model, prices) {
  if (
    !prices &&
    provider === "anthropic" &&
    model === "claude-haiku-4-5-20251001"
  )
    return [1, 0.1, 1.25, 5];
  if (!prices && provider === "gemini" && model === "gemini-3.1-flash-lite")
    return [0.25, 0.025, 0.25, 1.5];
  if (provider !== "openai" && !prices) return null;
  return (
    prices ??
    new Map([
      ["gpt-6-luna", [0.1, 0.01, 0.125, 0.5]],
      ["gpt-5.4-nano", [0.2, 0.02, 0.2, 1.25]],
      ["gpt-4.1-nano", [0.1, 0.025, 0.1, 0.4]],
    ]).get(model)
  );
}
export function estimate(provider, model, u, prices) {
  const rates = tariff(provider, model, prices);
  if (!rates || !u) return null;
  const [input, cache, write, output] = rates;
  // Use the same USD precision as pilot_calls.cost.
  return Number(
    (
      ((u.input - u.cached - u.writes) * input +
        u.cached * cache +
        u.writes * write +
        u.output * output) /
      1e6
    ).toFixed(10),
  );
}

// Only the permanent pilot supports the original direct-chat fallback.
export function visitorRoute(routes, i, env, task = "visitor") {
  const direct = routeFor(routes, i, task);
  return !env.guestWorld &&
    ![i, "town"].some(
      (scope) =>
        routes[scope] ||
        routes[scope + ":visitor"] ||
        routes[scope + ":" + task],
    ) &&
    routes.pilot &&
    !pilot.includes(i)
    ? routes.pilot
    : direct;
}
const taskFor = (topic) =>
  topic.startsWith("safety:")
    ? "safety"
    : topic === "visitor"
      ? "visitor"
      : topic.startsWith("leisure:")
        ? "leisure"
        : topic.startsWith("circle:")
          ? "discussion"
          : "conversation";

// Reserve first, including failed requests. Restarting the world cannot reset usage.
export function gateway(db, routes, env = process.env, post = fetch, vault) {
  const dollarLimit = Math.min(5, Number(env.PHASE2_DAILY_USD ?? 5));
  const budget =
    Number.isFinite(dollarLimit) && dollarLimit > 0 ? dollarLimit : 0;
  const cap = Number(
    env.PHASE2_DAILY_CALLS ?? (env.PHASE2_DAILY_USD ? 2147483647 : 0),
  );
  let spend = 0,
    stopped = false;
  const limit = Number.isSafeInteger(cap) && cap > 0 ? cap : 0;
  // Offline experiments can pace a finite allowance over multiple days.
  // The optional ceiling can only reduce the UTC account limit.
  const availableCalls = () =>
    Math.min(limit, env.trialCallCeiling?.() ?? limit);
  const active = new Map();
  const limited = new Set();
  const currentLimits = () => routes.limits ?? {};
  // applyRoutes replaces changed policies by reference. Retain at most one
  // day of denials and reconsider after a reservation frees up funds.
  let lastRules, lastDay;
  const keyOf = (actor, task, provider) => {
    const day = today();
    if (lastRules !== routes.limits || lastDay !== day) {
      limited.clear();
      lastRules = routes.limits;
      lastDay = day;
    }
    return [actor, task, provider].join("/");
  };
  const cooling = (actor, task, provider) =>
    limited.size > 0 && limited.has(keyOf(actor, task, provider));
  let date = "",
    used = 0;
  const today = () => new Date().toISOString().slice(0, 10);
  // An isolated trial can share today's owner cap without copying its
  // prompts, identities, or synthetic world into the permanent ledger.
  const outside = (day) => {
    if (env.guestWorld || day !== env.PHASE2_TRIAL_DAY) return 0;
    const value = Number(env.PHASE2_TRIAL_USD);
    return Number.isFinite(value) && value >= 0 ? value : budget;
  };
  const resolveTask = (i, task) =>
    routes.localOnly
      ? { provider: "local" }
      : ["visitor", "safety"].includes(task)
        ? visitorRoute(routes, i, env, task)
        : routeFor(routes, i, task);
  const credential = (provider) =>
    vault ? vault.get(provider) : env[provider.toUpperCase() + "_API_KEY"];
  return {
    hasRoute(i, task) {
      const route = resolveTask(i, task);
      return (
        route.provider !== "local" &&
        !cooling(i, task, route.provider) &&
        !!(
          credential(route.provider) ||
          (route.backup && credential(route.backup.provider))
        )
      );
    },
    limit,
    get money() {
      return {
        budget,
        committed: (date === today() ? spend : 0) + outside(today()),
        trial: outside(today()),
        blocked:
          routes.localOnly === true ||
          !budget ||
          !limit ||
          outside(today()) >= budget ||
          (date === today() &&
            (stopped ||
              spend + outside(date) >= budget ||
              used >= availableCalls())),
        countLimit: limit < 2147483647 ? limit : null,
      };
    },
    get used() {
      return date === today() ? used : 0;
    },
    async loadUsage() {
      date = today();
      const row = (
        await db.query("SELECT usd,blocked FROM pilot_spend WHERE day=$1", [
          date,
        ])
      ).rows[0];
      spend = Number(row?.usd ?? 0);
      stopped = row?.blocked ?? false;
      used =
        (await db.query("SELECT calls FROM pilot_usage WHERE day=$1", [date]))
          .rows[0]?.calls ?? 0;
    },
    // A manual connectivity check uses the effective primary route. It never
    // sends the resident's identity or context or attempts a backup.
    async probe(i, task) {
      const route = resolveTask(i, task);
      if (route.provider === "local")
        return { error: "Choose an enabled model route first." };
      const answer = await this.attempt(
        i,
        "Check provider connectivity. Return a short acknowledgement.",
        { check: true },
        "probe:" + task,
        null,
        task,
        route,
        null,
        true,
      );
      if (!answer.call) return { error: answer.reason };
      const r = (
        await db.query(
          "SELECT status,provider,model,elapsed,cost::float8 AS usd,held::float8 AS held FROM pilot_calls WHERE id=$1",
          [answer.call],
        )
      ).rows[0];
      return { ...r, call: answer.call };
    },
    async ask(i, instructions, input, topic = "visitor", visitorId = null) {
      const task = taskFor(topic);
      const route = resolveTask(i, task);
      const attempt = (candidate, failure) =>
        this.attempt(
          i,
          instructions,
          input,
          topic,
          visitorId,
          task,
          candidate,
          failure,
        );
      const first = await attempt(route);
      if (
        !route.backup ||
        !/^(Missing credential|network error|timeout|HTTP (429|5\d\d))$/.test(
          first.reason,
        ) ||
        resolveTask(i, task) !== route
      )
        return first;
      return attempt(route.backup, first.call ?? "missing key");
    },
    async attempt(
      i,
      instructions,
      input,
      topic,
      visitorId,
      task,
      route,
      failure,
      probe = false,
    ) {
      const check = task === "safety";
      const resolve = () =>
        failure ? resolveTask(i, task).backup : resolveTask(i, task);
      const { provider } = route;
      const local = (reason) => ({ via: "local", reason });
      const allowed = () =>
        probe && env.canProbe ? env.canProbe() : env.canSpend?.() !== false;
      if (provider === "local" || !allowed()) return local("Local policy");
      const key = credential(provider);
      const interactive = !probe && (task === "visitor" || task === "safety");
      const otherProvider =
        [...active.values()].filter((p) => p === provider).length >= 4 &&
        Object.values(routes).some(
          (r) =>
            r?.provider &&
            r.provider !== "local" &&
            r.provider !== provider &&
            credential(r.provider),
        );
      if (
        !key ||
        !limit ||
        active.has(i) ||
        active.size >= (interactive ? 6 : 5) ||
        (!interactive && otherProvider)
      )
        return local(
          !key
            ? "Missing credential"
            : !limit
              ? "Calls disabled"
              : "Gateway busy",
        );
      const prices = tariff(provider, route.model, route.prices);
      if (!prices || !prices.some((x) => x > 0)) return local("Price required");
      if (this.money.blocked)
        return local(this.used >= limit ? "Daily limit" : "Daily budget");
      // Upper estimate based on UTF-8 bytes, message framing, highest input
      // tier and the adapter's enforced output limit. Hold it through failures.
      const bytes =
        Buffer.byteLength(instructions) +
        Buffer.byteLength(JSON.stringify(input)) +
        512;
      const reserve =
        Math.ceil(
          (bytes * Math.max(...prices.slice(0, 3)) + prices[3] * 250) * 10000,
        ) / 1e10;
      if (probe && reserve > 0.02)
        return local("Probe exceeds $0.02. Check pricing.");
      active.set(i, provider);
      try {
        const requestDay = today();
        const reservation = await db.transaction(async (tx) => {
          await tx.query(
            "INSERT INTO pilot_spend(day,usd) VALUES($1,0) ON CONFLICT DO NOTHING",
            [requestDay],
          );
          const balance = (
            await tx.query(
              "SELECT usd,blocked FROM pilot_spend WHERE day=$1 FOR UPDATE",
              [requestDay],
            )
          ).rows[0];
          const limits = currentLimits();
          const keys = zones(i, task, provider).filter((key) => limits[key]);
          if (keys.length) {
            const usedBy = await totals(tx, requestDay);
            if (
              keys.some((key) => exceeds(limits[key], usedBy[key], reserve))
            ) {
              limited.add(keyOf(i, task, provider));
              return { limited: true };
            }
          }
          if (
            balance.blocked ||
            Number(balance.usd) + reserve + outside(requestDay) > budget
          ) {
            await tx.query("UPDATE pilot_spend SET blocked=true WHERE day=$1", [
              requestDay,
            ]);
            return { blocked: true, usd: balance.usd };
          }
          const { rows } = await tx.query(
            "INSERT INTO pilot_usage(day,calls) VALUES($1,1) ON CONFLICT(day) DO UPDATE SET calls=pilot_usage.calls+1 WHERE pilot_usage.calls<$2 RETURNING calls",
            [requestDay, availableCalls()],
          );
          if (!rows.length) return null;
          const call = (
            await tx.query(
              "INSERT INTO pilot_calls(day,actor,provider,model,topic,request,visitor_id,task,failover,held) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id::text AS id",
              [
                requestDay,
                i,
                provider,
                route.model,
                topic,
                JSON.stringify({
                  instructions,
                  input: check ? { side: input.side, redacted: true } : input,
                }),
                visitorId,
                task,
                failure ?? null,
                reserve,
              ],
            )
          ).rows[0];
          const {
            rows: [held],
          } = await tx.query(
            "UPDATE pilot_spend SET usd=usd+$2 WHERE day=$1 RETURNING usd",
            [requestDay, reserve],
          );
          return { ...call, calls: rows[0].calls, usd: held.usd };
        });
        if (!reservation) return local("Daily limit");
        if (reservation.limited) return local("Scoped daily limit");
        date = requestDay;
        spend = Number(reservation.usd);
        stopped = !!reservation.blocked;
        if (stopped) return local("Daily budget");
        used = reservation.calls;
        const call = reservation.id;
        const start = Date.now();
        const changed = () =>
          resolve() !== route || (vault && key !== vault.get(provider));
        const result =
          changed() || !allowed()
            ? { status: "route changed" }
            : await request(route, key, instructions, input, post).catch(
                (e) => ({
                  status:
                    e.name === "TimeoutError" ? "timeout" : "network error",
                }),
              );
        const status = changed() ? "route changed" : result.status;
        await db.transaction(async (tx) => {
          await tx.query(
            "UPDATE pilot_calls SET status=$2,usage=$3,cost=$4,elapsed=$5 WHERE id=$1",
            [
              call,
              status,
              result.usage ? JSON.stringify(result.usage) : null,
              result.usd ?? null,
              Date.now() - start,
            ],
          );
          if (result.usd != null) {
            const {
              rows: [settled],
            } = await tx.query(
              "UPDATE pilot_spend SET usd=usd-$2+$3 WHERE day=$1 RETURNING usd",
              [requestDay, reserve, result.usd],
            );
            if (result.usd < reserve) limited.clear();
            spend = Number(settled.usd);
          }
        });
        return status === "ok"
          ? { text: result.text, via: provider, model: route.model, call }
          : { ...local(status), call };
      } catch {
        return local("Usage ledger unavailable");
      } finally {
        active.delete(i);
      }
    },
  };
}
