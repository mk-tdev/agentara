// Converts source art into the compact files under assets/. Only needed when
// changing the cast or materials: node tools/build-assets.mjs <raw> <people|motion|textures> [names]
// Requires ffmpeg plus `playwright-core` and `sharp` resolvable from MODULES.
import { createRequire } from "node:module";
import http from "node:http";
import { readFile, writeFile, readdir } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { join } from "node:path";
import { build } from "esbuild";
const [raw, what, ...only] = process.argv.slice(2);
const need = createRequire(join(process.env.MODULES || raw, "x.js"));
const sharp = need("sharp"),
  { chromium } = need("playwright-core");
const run = promisify(execFile);
const pool = async (list, n, fn) => {
  const q = [...list];
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (q.length) await fn(q.shift());
    }),
  );
};
async function browser(fn) {
  const js = (
    await build({
      entryPoints: ["tools/convert.js"],
      bundle: true,
      write: false,
      format: "iife",
    })
  ).outputFiles[0].contents;
  const server = http
    .createServer(async (q, r) => {
      if (q.url === "/") return r.end("<script src=/c.js></script>");
      if (q.url === "/c.js") return r.end(js);
      try {
        r.end(await readFile(join(raw, decodeURIComponent(q.url))));
      } catch {
        r.statusCode = 404;
        r.end();
      }
    })
    .listen(0, "127.0.0.1");
  await new Promise((ok) => server.once("listening", ok));
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM });
  const page = await b.newPage();
  await page.goto("http://127.0.0.1:" + server.address().port + "/");
  try {
    await fn(page);
  } finally {
    await b.close();
    server.close();
  }
}
if (what === "people") {
  const files = await readdir(join(raw, "av"));
  const names = files
    .filter((f) => f.endsWith(".fbx"))
    .map((f) => f.split("__")[0])
    .filter((n) => !only.length || only.includes(n));
  await browser(async (page) => {
    for (const n of names) {
      const { data, mats } = await page.evaluate(
        (u) => window.model(u),
        "/av/" + files.find((f) => f.startsWith(n + "__") && f.endsWith("fbx")),
      );
      await writeFile(`assets/people/${n}.glb`, Buffer.from(data, "base64"));
      console.log(n, mats.join(" "), Math.round(data.length / 1365) + "KB");
    }
  });
  await pool(
    files.filter((f) => f.endsWith(".tga") && names.includes(f.split("__")[0])),
    4,
    async (f) => {
      const [n, tex] = f.split("__");
      const part = /opacity/.test(tex)
        ? "opacity"
        : /head/.test(tex)
          ? "head"
          : "body";
      const { stdout } = await run(
        "ffmpeg",
        [
          "-v",
          "error",
          "-i",
          join(raw, "av", f),
          "-vf",
          `scale=${part === "opacity" ? 512 : 1024}:-1:flags=lanczos`,
          "-f",
          "image2pipe",
          "-c:v",
          "png",
          "-",
        ],
        { encoding: "buffer", maxBuffer: 3e7 },
      );
      await sharp(stdout)
        .webp({ quality: 82, alphaQuality: 90 })
        .toFile(`assets/people/${n}_${part}.webp`);
    },
  );
}
if (what === "motion") {
  const st = (k) => `/an/st__${k}.fbx`,
    xy = (k) => `/an/xy__${k}.fbx`;
  await browser(async (page) => {
    for (const g of ["m", "f"]) {
      const data = await page.evaluate(
        (l) => window.motions(l),
        [
          ["walk", xy(g + "_walk_neutral"), 2.9],
          ["stroll", xy(g + "_walk_slow_01"), 2.9],
          ["run", xy(g + "_run_slow_01"), 2.9],
          ["idle", st(g + "_idle_neutral_01"), 12],
          ["idle2", st(g + "_idle_breathe_01"), 10],
          ["look", st(g + "_idle_look_around_01"), 12],
          ["sit", st(g + "_sit_chair_idle_neutral_01"), 12],
          ["table", st(g + "_sit_table_idle_neutral_01"), 12],
          ["talk", st(g + "_gestic_talk_neutral_01"), 12],
          ["talk2", st(g + "_gestic_talk_relaxed_01"), 12],
          ["listen", st(g + "_gestic_listen_neutral_01"), 10],
          ["wave", st(g + "_wave_01"), 6],
          ["work", st(g + "_work_mid"), 10],
          ["bench", st(g + "_work_table"), 10],
          ["read", st(g + "_newspaper_hand_idle"), 10],
          ["drink", st(g + "_drink_idle"), 10],
        ],
      );
      await writeFile(
        `assets/people/motion_${g}.glb`,
        Buffer.from(data, "base64"),
      );
      console.log("motion_" + g, Math.round(data.length / 1365) + "KB");
    }
  });
}
if (what === "textures")
  await pool(await readdir(join(raw, "tex")), 6, async (f) => {
    await sharp(join(raw, "tex", f))
      .webp({ quality: f.includes("diff") ? 80 : 78 })
      .toFile("assets/textures/" + f.replace(".jpg", ".webp"));
  });

// Grey hair for elders, and different clothes for children who share a model.
if (what === "variants") {
  const hsv = (r, g, b) => {
    const M = Math.max(r, g, b),
      m = Math.min(r, g, b),
      c = M - m;
    let h = 0;
    if (c)
      h =
        M === r
          ? ((g - b) / c + 6) % 6
          : M === g
            ? (b - r) / c + 2
            : (r - g) / c + 4;
    return [h * 60, M ? c / M : 0, M / 255];
  };
  const rgb = (h, s, v) =>
    [5, 3, 1].map((n) => {
      const k = (n + h / 60) % 6;
      return 255 * v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1)));
    });
  const paint = async (from, to, fn) => {
    if (only.length && !only.some((n) => to.startsWith(n))) return;
    const { data, info } = await sharp(`assets/people/${from}.webp`)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    for (let i = 0; i < data.length; i += 4) {
      const n = i / 4,
        out = fn(
          hsv(data[i], data[i + 1], data[i + 2]),
          (n % info.width) / info.width,
          Math.floor(n / info.width) / info.height,
        );
      // A fourth value blends with the original.
      if (out) {
        const t = out[3] ?? 1;
        rgb(...out).forEach(
          (c, k) => (data[i + k] = data[i + k] * (1 - t) + c * t),
        );
      }
    }
    await sharp(data, { raw: info })
      .webp({ quality: 84, alphaQuality: 90 })
      .toFile(`assets/people/${to}.webp`);
  };
  const hairZone = (x, y) =>
    (y < 0.52 && !(x > 0.33 && x < 0.67 && y > 0.2)) || (y > 0.66 && x > 0.55);
  const grey =
    (lift) =>
    ([h, s, v]) => [40, s * 0.12, Math.min(0.93, v * lift + 0.1)];
  const older = (test, lift) => (c, x, y) =>
    hairZone(x, y) && test(c) ? grey(lift)(c) : null;
  const blond = ([h, s, v]) => h > 29.5 && h < 70 && v > 0.14,
    brown = ([h, s, v]) => v < 0.56;
  for (const [n, test, lift] of [
    ["Female_Adult_13", blond, 0.98],
    ["Female_Adult_09", brown, 1.55],
    ["Female_Adult_14", brown, 1.1],
    ["Female_Adult_11", brown, 1.75],
  ]) {
    await paint(n + "_head", n + "_aged_head", older(test, lift));
    await paint(n + "_opacity", n + "_aged_opacity", grey(lift));
  }
  await paint("Female_Child_01_body", "Female_Child_01_b_body", ([h, s, v]) =>
    h > 270 && h < 325 && s > 0.35
      ? [45, s * 0.75, Math.min(1, v * 1.25)]
      : null,
  );
  await paint("Female_Child_01_head", "Female_Child_01_b_head", (c, x, y) =>
    hairZone(x, y) && c[2] > 0.08
      ? [
          24,
          Math.min(1, c[1] * 1.1),
          c[2] * 0.42,
          Math.min(1, Math.max(0, (c[0] - 23) / 7)),
        ]
      : null,
  );
  await paint("Male_Child_01_body", "Male_Child_01_b_body", ([h, s, v]) =>
    h > 190 && h < 230 && s > 0.5 ? [8, s * 0.72, Math.min(1, v * 1.1)] : null,
  );
  // Visitors who arrive by ferry.
  await paint("Female_Child_01_body", "Female_Child_01_c_body", ([h, s, v]) =>
    h > 270 && h < 325 && s > 0.35 ? [172, s * 0.6, v * 0.72] : null,
  );
  await paint("Male_Child_01_body", "Male_Child_01_c_body", ([h, s, v]) =>
    h > 190 && h < 230 && s > 0.5 ? [96, s * 0.5, v * 0.8] : null,
  );
  await paint(
    "Female_Adult_12_body",
    "Female_Adult_12_b_body",
    ([h, s, v], x, y) =>
      s < 0.3 && v > 0.06 && v < 0.4 ? [12, 0.68, Math.min(1, v * 2.3)] : null,
  );
  await paint("Female_Adult_03_body", "Female_Adult_03_b_body", ([h, s, v]) =>
    h > 262 && h < 330 && s > 0.3 ? [46, s * 0.8, Math.min(1, v * 1.2)] : null,
  );
  await paint("Male_Child_02_body", "Male_Child_02_b_body", ([h, s, v]) =>
    v > 0.52 && s > 0.45 ? [150, s * 0.5, v * 0.72] : null,
  );
}

// Spread hair color into the see-through pixels so edges never fringe white.
if (what === "people" || what === "variants" || what === "hair") {
  const files = (await readdir("assets/people")).filter(
    (f) =>
      f.endsWith("_opacity.webp") &&
      (!only.length || only.some((n) => f.startsWith(n))),
  );
  await pool(files, 4, async (f) => {
    const { data, info } = await sharp(await readFile("assets/people/" + f))
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const { width: w, height: h } = info,
      n = w * h;
    let known = new Uint8Array(n);
    for (let i = 0; i < n; i++) known[i] = data[i * 4 + 3] > 200 ? 1 : 0;
    for (let pass = 0; pass < 24; pass++) {
      const next = known.slice();
      for (let i = 0; i < n; i++) {
        if (known[i]) continue;
        const x = i % w;
        let r = 0,
          g = 0,
          b = 0,
          c = 0;
        for (const j of [
          x && i - 1,
          x < w - 1 && i + 1,
          i >= w && i - w,
          i < n - w && i + w,
        ])
          if (j !== false && j !== 0 && known[j]) {
            r += data[j * 4];
            g += data[j * 4 + 1];
            b += data[j * 4 + 2];
            c++;
          }
        if (!c) continue;
        data.set([r / c, g / c, b / c], i * 4);
        next[i] = 1;
      }
      known = next;
    }
    let sum = [0, 0, 0],
      c = 0;
    for (let i = 0; i < n; i++)
      if (known[i]) (c++, sum.forEach((_, k) => (sum[k] += data[i * 4 + k])));
    for (let i = 0; i < n; i++)
      if (!known[i])
        data.set(
          sum.map((x) => x / c),
          i * 4,
        );
    await writeFile(
      "assets/people/" + f,
      await sharp(data, { raw: info })
        .webp({ quality: 84, alphaQuality: 90, exact: true })
        .toBuffer(),
    );
  });
}
