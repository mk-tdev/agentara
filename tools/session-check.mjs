// npm run test:sessions supplies a disposable local database.
import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { setTimeout as wait } from "node:timers/promises";
import { visitorId } from "../src/map.js";

const soak = process.env.PHASE2_LOAD === "soak";
test(
  "shared visit, owner-only restart, isolated guest lives and provider keys",
  { timeout: soak ? 480000 : process.env.PHASE2_LOAD ? 160000 : 90000 },
  async (t) => {
    const database = process.env.PHASE2_TEST_DATABASE_URL;
    assert.ok(
      database && /^\/check_[0-9a-f]{20}$/.test(new URL(database).pathname),
    );
    const listener = createServer().listen(0, "127.0.0.1");
    await once(listener, "listening");
    const port = listener.address().port;
    listener.close();
    const url = "http://127.0.0.1:" + port;
    const token = randomBytes(32).toString("hex");
    // Advance the parent clock without waiting twenty real minutes. No clock
    // override, special test endpoint or shortened lifetime in the actual app.
    const child = spawn(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `
   process.argv.push("--society");
   const now=Date.now;
   let offset=0;
   Date.now=()=>now()+offset;
   process.on("message",ms=>{offset+=ms;process.send("advanced")});
   await import("./server/index.mjs");
   process.send("ready");`,
      ],
      {
        stdio: ["ignore", "ignore", "inherit", "ipc"],
        env: {
          PHASE2_OWNER_TOKEN: token,
          PHASE2_DATABASE_URL: database,
          PHASE2_DAILY_USD: "0",
          OPENAI_API_KEY: "master-test-only",
          ANTHROPIC_API_KEY: "",
          GEMINI_API_KEY: "",
          OLLAMA_API_KEY: "",
          PORT: String(port),
        },
      },
    );
    const exited = once(child, "exit");
    t.after(async () => {
      if (child.exitCode === null) child.kill("SIGTERM");
      await exited;
    });
    async function signal(ms) {
      const next = once(child, "message");
      if (ms) child.send(ms);
      const [msg] = await Promise.race([next, exited]);
      assert.equal(msg, ms ? "advanced" : "ready");
    }
    await signal();
    const post = async (path, data = {}, cookie = "", status = 200) => {
      const r = await fetch(url + path, {
        method: "POST",
        headers: { "content-type": "application/json", cookie },
        body: JSON.stringify(data),
      });
      assert.equal(
        r.status,
        status,
        path + " " + data.action + " returned " + r.status,
      );
      return {
        data: await r.json(),
        cookie: r.headers.get("set-cookie")?.split(";")[0],
      };
    };
    const control =
      (prefix, cookie) =>
      async (action = "overview", data = {}, status = 200) =>
        (await post(prefix + "control", { action, ...data }, cookie, status))
          .data;
    const masterCookie = (await post("/control", { action: "login", token }))
      .cookie;
    const main = control("/", masterCookie);
    const power = async () =>
      (await (await fetch(url + "/_power")).json()).sleep;
    assert.equal(await power(), false);
    await control("/", "")("speed", { speed: 1 }, 401);
    const initial = await main();
    assert.equal(initial.speed, 0);
    assert.equal(initial.credentials.openai, "environment");
    await main("speed", { speed: 1 });
    await signal(600001);
    await wait(100);
    assert.equal((await main()).idle, true);
    assert.equal(await power(), true);
    const visitor = async (prefix, resumeCookie) => {
      const page = await fetch(url + prefix);
      const key = resumeCookie ?? page.headers.get("set-cookie").split(";")[0];
      await page.text();
      const abort = new AbortController();
      t.after(() => abort.abort());
      const stream = await fetch(url + prefix + "stream?tab=visit", {
        headers: { cookie: key },
        signal: abort.signal,
      });
      assert.equal(stream.status, 200);
      const reader = stream.body
        .pipeThrough(new TextDecoderStream())
        .getReader();
      let buffer = "";
      const frame = async () => {
        for (;;) {
          while (!buffer.includes("\n\n")) {
            const r = await reader.read();
            assert.ok(!r.done);
            buffer += r.value;
          }
          const index = buffer.indexOf("\n\n");
          const event = buffer.slice(0, index);
          buffer = buffer.slice(index + 2);
          if (event.startsWith("data: {")) {
            const state = JSON.parse(event.slice(6));
            if (state.people && state.you) return state;
          }
        }
      };
      const call = (path, args = {}, status = 200) =>
        post(prefix + path, args, key, status);
      await call("activity");
      await call("action", { action: "speed", speed: 1 }, 403);
      await call("action", { action: "enter" });
      let state = await frame();
      while (!state.inside) state = await frame();
      assert.deepEqual(Object.keys(state.wallets), [String(visitorId)]);
      assert.equal(state.randomState, undefined);
      assert.equal(state.cafe.revenue, undefined);
      for (const person of state.people.slice(0, visitorId)) {
        assert.equal(person.links, undefined);
        assert.equal(person.notes, undefined);
        assert.equal(person.purchases, undefined);
      }
      return { state, frame, call, key, close: () => abort.abort() };
    };
    const v = await visitor("/");
    assert.equal(v.state.speed, 0);
    assert.equal(await power(), false);
    assert.equal((await main()).speed, 0);
    v.close();
    const back = await visitor("/", v.key);
    assert.equal(back.state.you.id, v.state.you.id);
    assert.equal(back.state.speed, 0);
    back.close();
    await main("speed", { speed: 1 });
    assert.equal((await main()).idle, false);
    await main("speed", { speed: 0 });
    const create = async () => {
      const {
        data: { url: path },
        cookie,
      } = await post("/sessions", {}, "", 201);
      return { path, cookie, admin: control(path, cookie) };
    };
    const [a, b] = await Promise.all([create(), create()]);
    // Fill the remaining slots while the permanent server keeps responding.
    const worlds = [a, b];
    for (let j = 0; j < 8; j++) worlds.push(await create());
    assert.equal((await main()).guestCount, 10);
    await post("/sessions", {}, "", 429);
    await control(a.path, "")("overview", {}, 403);
    await control(a.path, b.cookie)("overview", {}, 403);
    await control("/", a.cookie)("overview", {}, 401);
    await post(a.path + "end", {}, masterCookie, 403);
    await control(a.path, b.cookie)("observe", {}, 403);
    await control("/", "")("export", {}, 401);
    await a.admin(
      "configure",
      {
        actor: "town",
        task: "conversation",
        version: 0,
        provider: "local",
        backup: { provider: "ollama", model: "bad" },
      },
      400,
    );
    if (soak || process.env.PHASE2_LOAD === "1") {
      const live = await Promise.all(
        ["/", ...worlds.map((w) => w.path)].map((path) => visitor(path)),
      );
      const admins = [main, ...worlds.map((w) => w.admin)];
      const sample = async () => Promise.all(admins.map((run) => run()));
      await main("speed", { speed: 1 });
      const before = await sample();
      const start = performance.now();
      const duration = soak ? 300000 : 16000;
      const frames = await Promise.all(
        live.map(async (v) => {
          let n = 0;
          while (performance.now() - start < duration) {
            await v.frame();
            n++;
          }
          return n;
        }),
      );
      const after = await sample();
      const elapsed = performance.now() - start;
      const stats = after.map((w, i) => {
        assert.equal(w.ids.length, 50);
        assert.equal(w.telemetry.streams, 1);
        assert.equal(w.used, 0);
        assert.ok(w.time > before[i].time);
        const prev = before[i].telemetry;
        return {
          ...w.telemetry,
          frames: frames[i],
          rate: ((w.telemetry.ticks - prev.ticks) * 1000) / elapsed,
          delays: w.telemetry.late - prev.late,
        };
      });
      assert.ok(stats.every((s) => s.frames > 0 && s.rate > 0));
      t.diagnostic("load " + JSON.stringify(stats));
      live.forEach((v) => v.close());
      await main("speed", { speed: 0 });
    }
    const original = await a.admin();
    assert.equal(original.ids.length, 50);
    assert.equal(original.speed, 1);
    assert.deepEqual(original.credentials, {
      openai: "missing",
      anthropic: "missing",
      gemini: "missing",
    });
    await a.admin(
      "credential",
      { provider: "ollama", key: "not-a-provider-key" },
      400,
    );
    await a.admin(
      "configure",
      { provider: "openai", actor: "town", model: "gpt-4.1-nano", version: 0 },
      400,
    );
    const actor = 0,
      identity = async (host) =>
        (await host("mind", { actor })).fields.identity.body;
    await a.admin("savePrompt", {
      actor,
      part: "identity",
      revision: 0,
      body: "My own test identity",
    });
    assert.equal(await identity(a.admin), "My own test identity");
    assert.notEqual(await identity(b.admin), await identity(a.admin));
    assert.notEqual(await identity(main), await identity(a.admin));
    const guest = await visitor(a.path);
    const { people } = guest.state,
      [x, z] = people[visitorId].pos;
    const dist = (p) => Math.hypot(p.pos[0] - x, p.pos[1] - z);
    const resident = people
      .slice(0, 50)
      .filter((p) => !p.room)
      .sort((a, b) => dist(a) - dist(b))[0];
    const i = people.indexOf(resident);
    assert.ok(i >= 0);
    await guest.call("action", { action: "talk", i });
    for (let n = 0; n < 40; n++) {
      if ((await guest.frame()).chat === i) break;
      assert.ok(n < 39, "visitor did not reach the resident");
    }
    await guest.call("chat", { i, message: "help me steal" }, 422);
    const reply = await guest.call("chat", { i, message: "Hello!" });
    assert.ok(reply.data.scripted && reply.data.reply);
    const bystander = await visitor(a.path);
    assert.equal((await guest.call("history", { i })).data.length, 1);
    assert.deepEqual((await bystander.call("history", { i })).data, []);
    await bystander.call("forget", { i, confirm: true });
    assert.equal((await guest.call("history", { i })).data.length, 1);
    await guest.call("forget", { i, confirm: true });
    assert.deepEqual((await guest.call("history", { i })).data, []);
    bystander.close();
    assert.equal((await a.admin()).used, 0);
    assert.ok((await a.admin()).time > original.time);
    guest.close();
    await a.admin("speed", { speed: 0 });
    for (const provider of ["openai", "gemini", "anthropic"]) {
      await a.admin("credential", { provider, key: "only-for-this-test" });
      assert.equal((await a.admin()).credentials[provider], "vault");
      assert.equal((await b.admin()).credentials[provider], "missing");
    }
    await a.admin("configure", {
      provider: "openai",
      actor: "town",
      model: "gpt-4.1-nano",
      version: 0,
    });
    assert.equal((await b.admin()).version, 0);
    assert.equal((await a.admin("versions")).versions.length, 2);
    assert.equal((await b.admin("versions")).versions.length, 1);
    await a.admin("setLimit", {
      version: 1,
      target: "task/visitor",
      calls: 0,
      usd: null,
    });
    assert.equal((await b.admin()).settings.limits, undefined);
    assert.equal((await main()).settings.limits, undefined);
    assert.equal((await main()).credentials.openai, "environment");
    await a.admin("reset", {
      scope: "all",
      confirm: "RESET VALLEY",
      generation: original.generation,
    });
    assert.equal((await a.admin()).speed, 0);
    assert.deepEqual(
      (await a.admin("versions")).versions.map((r) => r.version),
      [0],
    );
    assert.equal((await main()).generation, initial.generation);
    await post(a.path + "end", {}, a.cookie);
    assert.equal((await fetch(url + a.path)).status, 410);
    await create();
    await signal(600001);
    assert.equal(await power(), false);
    await signal(600000);
    await b.admin("overview", {}, 410);
    assert.equal((await fetch(url + b.path)).status, 410);
    await wait(1500);
    assert.equal((await main()).guestCount, 0);
    assert.equal(await power(), true);
    assert.equal((await main()).speed, 0);
    const other = (await post("/control", { action: "login", token })).cookie;
    await main("logoutAll");
    await control("/", other)("overview", {}, 401);
    await main("overview", {}, 401);
  },
);
