import pg from "pg";

const endpoint = "http://127.0.0.1:4174/control";
let cookie = "";

async function control(action, fields = {}) {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ action, ...fields }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw Error(action + " returned HTTP " + response.status);
  if (action === "login") cookie = response.headers.get("set-cookie").split(";")[0];
  return response.json();
}

await control("login", { token: process.env.PHASE2_OWNER_TOKEN });
try {
  const state = await control("overview");
  const db = new pg.Client({ connectionString: process.env.PHASE2_DATABASE_URL });
  await db.connect();
  let pending;
  try {
    const result = await db.query(
      "SELECT count(*)::int AS count FROM agentara.pilot_calls WHERE status = 'pending'",
    );
    pending = result.rows[0].count;
  } finally {
    await db.end();
  }
  const interactions = state.guests.filter((guest) => guest.with != null).length;
  const clear = state.guestCount === 0 && interactions === 0 && pending === 0;
  if (process.env.AGENTARA_RELEASE_PAUSE === "1") {
    if (!clear) throw Error("The valley acquired active work during the cutover.");
    if (state.speed) await control("speed", { speed: 0 });
  }
  console.error(JSON.stringify({ guestValleys: state.guestCount, interactions, pending }));
  console.log(clear ? "clear" : "busy");
} finally {
  await control("logout");
}
