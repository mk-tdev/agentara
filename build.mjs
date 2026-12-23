import { build } from "esbuild";
import { copyFile, rm } from "node:fs/promises";
// dist holds nothing but build output.
await rm("dist", { recursive: true, force: true });
await build({
  entryPoints: ["src/main.jsx"],
  bundle: true,
  minify: true,
  format: "esm",
  outdir: "dist",
  loader: { ".woff2": "file" },
  define: { "process.env.NODE_ENV": '"production"' },
});
await copyFile("src/index.html", "dist/index.html");
