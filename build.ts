import { cp, rm } from "node:fs/promises";

import tailwindPlugin from "bun-plugin-tailwind";

await rm("dist", { recursive: true, force: true });

await cp("public", "dist", { recursive: true, force: true });

await Bun.build({
  entrypoints: ["src/index.html"],
  outdir: "dist",
  minify: true,
  plugins: [tailwindPlugin],
});
