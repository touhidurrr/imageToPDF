import { rm } from "node:fs/promises";

import tailwindPlugin from "bun-plugin-tailwind";

await rm("./public", { recursive: true, force: true });

const result = await Bun.build({
  entrypoints: ["./src/index.html"],
  outdir: "./public",
  minify: true,
  plugins: [tailwindPlugin],
});

if (!result.success) {
  for (const log of result.logs) {
    console.error(log);
  }
  throw new Error("The production build failed.");
}
