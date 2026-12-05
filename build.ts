import { cp, rm } from "node:fs/promises";

import tailwindPlugin from "bun-plugin-tailwind";

const PUBLIC_DIR = "public";
const OUT_DIR = "dist";

console.log(`🧹 Cleaning previous ${OUT_DIR} folder...`);
await rm(OUT_DIR, { recursive: true, force: true });

console.log(`📦 Copying files from ${PUBLIC_DIR} to ${OUT_DIR}...`);
await cp(PUBLIC_DIR, OUT_DIR, { recursive: true, force: true });

const { success, outputs } = await Bun.build({
  entrypoints: ["src/index.html"],
  outdir: OUT_DIR,
  minify: true,
  plugins: [tailwindPlugin],
  reactCompiler: true,
});

if (success) {
  console.log(`✅ Built ${outputs.length} files in ${OUT_DIR} successfully.`);
} else {
  console.error("❌ Build failed");
}
