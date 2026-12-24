// Waiting time is measured in valley minutes. A paused process has no debt.
// Only eligibility survives a checkpoint. In-flight work never gets retried.
export function attention(m, ids, now) {
  const row = (i) =>
    (m.people[i].attention ??= {
      attempts: 0,
      stale: 0,
      fallbacks: 0,
      maxWait: 0,
      missed: 0,
    });
  ids.forEach(row);
  const inFlight = new Set();
  const age = (i) => Math.max(0, now() - (row(i).since ?? now()));
  function ready(candidates) {
    const eligible = new Set(candidates);
    for (const i of ids) {
      const a = row(i);
      if (eligible.has(i)) a.since ??= now();
      else if (a.since != null) {
        a.maxWait = Math.max(a.maxWait, age(i));
        if (age(i) >= 15) a.missed++;
        delete a.since;
      }
    }
    return candidates.sort(order);
  }
  const order = (i, j) =>
    age(j) - age(i) ||
    (row(i).last ?? -1) - (row(j).last ?? -1) ||
    row(i).attempts - row(j).attempts;
  async function dispatch(i, run) {
    const a = row(i);
    a.maxWait = Math.max(a.maxWait, age(i));
    delete a.since;
    a.attempts++;
    a.last = now();
    inFlight.add(i);
    try {
      const answer = await run();
      if (answer.via === "local") a.fallbacks++;
      return answer;
    } finally {
      inFlight.delete(i);
    }
  }
  function summary() {
    const all = ids.map(row);
    const sum = (k) => all.reduce((n, a) => n + a[k], 0);
    return {
      waiting: all.filter((a) => a.since != null).length,
      oldest: Math.max(...ids.map(age)),
      maxWait: Math.max(...ids.map(age), ...all.map((a) => a.maxWait)),
      overlooked: ids.filter((i) => age(i) >= 15),
      missed: sum("missed"),
      stale: sum("stale"),
      fallbacks: sum("fallbacks"),
      attempts: sum("attempts"),
    };
  }
  return {
    ready,
    age,
    order,
    dispatch,
    summary,
    busy: (i) => inFlight.has(i),
    stale: (i) => row(i).stale++,
  };
}
