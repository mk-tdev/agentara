import pg from "pg";

// The simulation owns a session lock. A transaction pooler cannot preserve it.
export function connection(url) {
  const parsed = new URL(url);
  if (!["postgresql:", "postgres:"].includes(parsed.protocol))
    throw Error("Expected a PostgreSQL URL");
  const remote = !["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname);
  if (remote && parsed.search)
    throw Error(
      "Use a bare database URI. TLS verification is configured on the server.",
    );
  return {
    connectionString: url,
    connectionTimeoutMillis: 8000,
    ...(remote
      ? {
          ssl: {
            rejectUnauthorized: true,
            ...(process.env.PHASE2_CA
              ? { ca: process.env.PHASE2_CA.replaceAll("\\n", "\n") }
              : {}),
          },
        }
      : {}),
  };
}

export async function postgres(url, { temporary = false } = {}) {
  if (new URL(url).port === "6543")
    throw Error("Use the session pooler on port 5432 for the valley");
  const client = new pg.Client(connection(url));
  await client.connect();
  let disconnected = false,
    closing = false,
    lost;
  const disconnect = () => {
    if (closing || disconnected) return;
    disconnected = true;
    lost?.();
  };
  client.on("error", disconnect);
  client.on("end", disconnect);
  try {
    // The temp namespace exists only on this backend. Never fall back to
    // public or the permanent valley, including during seed or reset.
    if (temporary) {
      await client.query(
        "SET search_path TO pg_temp; SET statement_timeout TO '15s'; CREATE TEMP TABLE valley_session_guard(id int)",
      );
      const { rows } = await client.query("SELECT current_schema() AS name");
      if (!rows[0].name.startsWith("pg_temp_"))
        throw Error("No private session schema");
    } else {
      const { rows } = await client.query(
        "SELECT pg_try_advisory_lock(11213, 2) AS owner",
      );
      if (!rows[0].owner)
        throw Error("Another pilot already owns this database");
      await client.query(`
      CREATE SCHEMA IF NOT EXISTS agentara;
      REVOKE ALL ON SCHEMA agentara FROM PUBLIC;
      SET search_path TO agentara;
      SET statement_timeout TO '15s';
    `);
    }
  } catch (error) {
    await client.end();
    throw error;
  }

  // No reads or other transactions can slip between BEGIN and COMMIT.
  let tail = Promise.resolve();
  const serial = (fn) => {
    const result = tail.then(() => {
      if (disconnected)
        throw Error("World connection lost. Restart the pilot.");
      return fn();
    });
    tail = result.catch(() => {});
    return result;
  };
  const tx = {
    query: (...args) => client.query(...args),
    exec: (sql) => client.query(sql),
  };
  return {
    onLost(fn) {
      lost = fn;
      if (disconnected) fn();
    },
    query: (...args) => serial(() => tx.query(...args)),
    exec: (sql) => serial(() => tx.exec(sql)),
    transaction: (fn) =>
      serial(async () => {
        await client.query("BEGIN");
        try {
          const result = await fn(tx);
          await client.query("COMMIT");
          return result;
        } catch (error) {
          await client.query("ROLLBACK");
          throw error;
        }
      }),
    close: async () => {
      closing = true;
      await tail;
      await client.end();
    },
  };
}
