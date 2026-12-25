import { build } from "esbuild";
import { copyFile, rm, writeFile } from "node:fs/promises";
import { paint } from "./src/picture.js";
// dist holds nothing but build output.
await rm("dist", { recursive: true, force: true });
await build({
  entryPoints: ["src/main.jsx", "src/mission.jsx"],
  bundle: true,
  minify: true,
  format: "esm",
  outdir: "dist",
  loader: { ".woff2": "file" },
  define: { "process.env.NODE_ENV": '"production"' },
});
await copyFile("src/index.html", "dist/index.html");
await copyFile("src/mission.html", "dist/mission.html");
await copyFile("deploy/gcp/gateway/agentara-icon.png", "dist/agentara-icon.png");
await writeFile("dist/valley.svg", paint());
