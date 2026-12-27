import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { createServer } from "node:net";
import { spawn } from "node:child_process";
import { once } from "node:events";

// The whole server, with its database in memory.
const script = (code) => "data:text/javascript," + encodeURIComponent(code);
const database = `import { PGlite } from ${JSON.stringify(import.meta.resolve("@electric-sql/pglite"))};
export const connection = (url) => url;
export const postgres = async () => Object.assign(new PGlite(), { onLost() {} });`;
const hook = `const source = ${JSON.stringify(database)};
export const load = (url, context, next) =>
  url.endsWith("/server/postgres.mjs")
    ? { format: "module", shortCircuit: true, source }
    : next(url, context);`;
const memory = script(`import { register } from "node:module";
register(${JSON.stringify(script(hook))});`);
const owner = "an-owner-token-only-for-this-test-0000";

test("visitors can walk in again after the valley starts over", async (t) => {
  const probe = createServer().listen(0, "127.0.0.1");
  await once(probe, "listening");
  const { port } = probe.address();
  probe.close();
  await once(probe, "close");
  const server = spawn(
    process.execPath,
    ["--import", memory, "server/index.mjs", "--society"],
    {
      env: {
        ...process.env,
        PORT: String(port),
        PHASE2_OWNER_TOKEN: owner,
        PHASE2_DATABASE_URL: "memory",
      },
      stdio: "ignore",
    },
  );
  t.after(() => server.kill());

  const ask = (path, body, cookie = "") =>
    new Promise((resolve, reject) => {
      const req = http.request(
        {
          host: "127.0.0.1",
          port,
          path,
          method: body ? "POST" : "GET",
          headers: { "content-type": "application/json", cookie },
        },
        (res) => {
          let text = "";
          res.on("data", (d) => (text += d));
          res.on("end", () =>
            resolve({
              status: res.statusCode,
              text,
              cookie: res.headers["set-cookie"]?.[0].split(";")[0],
            }),
          );
        },
      );
      req.on("error", reject);
      req.end(body && JSON.stringify(body));
    });
  const until = async (what, check, seconds = 40) => {
    const end = Date.now() + seconds * 1000;
    while (Date.now() < end) {
      const found = await check();
      if (found) return found;
      await new Promise((r) => setTimeout(r, 100));
    }
    assert.fail(what);
  };
  const watch = (cookie, tab) => {
    const page = { events: [], inside: null, ended: false };
    const req = http.get(
      {
        host: "127.0.0.1",
        port,
        path: "/stream?tab=" + tab,
        headers: { cookie },
      },
      (res) => {
        let text = "";
        res.on("data", (d) => {
          text += d;
          const parts = text.split("\n\n");
          text = parts.pop();
          for (const p of parts) {
            if (p.startsWith("event: "))
              page.events.push(p.split("\n")[0].slice(7));
            else if (p.startsWith("data: ")) {
              const frame = JSON.parse(p.slice(6));
              if ("inside" in frame) page.inside = frame.inside;
            }
          }
        });
        res.on("close", () => (page.ended = true));
      },
    );
    req.on("error", () => {});
    t.after(() => req.destroy());
    return page;
  };

  // Starting a whole valley is slow on a busy machine.
  const { cookie } = await until(
    "the valley opens",
    () => ask("/").catch(() => null),
    150,
  );
  const before = watch(cookie, "before");
  await until("the first page connects", () => before.inside === false);
  assert.equal((await ask("/action", { action: "enter" }, cookie)).status, 200);
  await until("the visitor walks in", () => before.inside === true);

  const login = await ask("/control", { action: "login", token: owner });
  const { generation } = JSON.parse(
    (await ask("/control", { action: "overview" }, login.cookie)).text,
  );
  const reset = await ask(
    "/control",
    { action: "reset", scope: "lives", confirm: "RESET VALLEY", generation },
    login.cookie,
  );
  assert.equal(reset.status, 200);
  // A page from the old valley is told, and let go even if it never listens.
  await until("the old page is let go", () => before.ended);
  assert.ok(before.events.includes("rebirth"));

  const after = watch(cookie, "after");
  await until("the new page connects", () => after.inside === false);
  assert.equal((await ask("/action", { action: "enter" }, cookie)).status, 200);
  await until("the visitor walks in again", () => after.inside === true);
});
