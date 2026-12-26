import tailwind from "bun-plugin-tailwind";
import { cp, mkdir, rm } from "node:fs/promises";

const EXTENSION_PATH = "dist/extension";
const HELPER_PATH = "dist/bin/t3-page-feedback";
const production = { "process.env.NODE_ENV": JSON.stringify("production") };

function requireSuccess(result: Bun.BuildOutput): void {
  if (!result.success) throw new AggregateError(result.logs, "Build failed");
}

await rm("dist", { recursive: true, force: true });
await mkdir(EXTENSION_PATH, { recursive: true });

requireSuccess(
  await Bun.build({
    entrypoints: ["src/extension/panel/panel.html"],
    outdir: EXTENSION_PATH,
    plugins: [tailwind],
    reactCompiler: true,
    define: production,
    minify: true,
    sourcemap: "linked",
  }),
);
requireSuccess(
  await Bun.build({
    entrypoints: ["src/extension/background.ts"],
    outdir: EXTENSION_PATH,
    minify: true,
  }),
);
requireSuccess(
  await Bun.build({
    entrypoints: ["src/extension/page/main.ts"],
    outdir: EXTENSION_PATH,
    naming: "page.js",
    // Chrome injects this file as a classic script.
    format: "iife",
    minify: true,
    sourcemap: "linked",
  }),
);
await cp("src/extension/manifest.json", `${EXTENSION_PATH}/manifest.json`);
await cp("src/extension/icons", `${EXTENSION_PATH}/icons`, { recursive: true });

requireSuccess(await Bun.build({ entrypoints: ["src/host/main.ts"], compile: { outfile: HELPER_PATH }, minify: true }));
console.log(`Extension: ${EXTENSION_PATH}\nHelper: ${HELPER_PATH}`);
