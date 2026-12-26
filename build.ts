import tailwind from "bun-plugin-tailwind";
import { cp, mkdir, rm } from "node:fs/promises";
import { BUILD_VERSION, buildHelper, requireSuccess } from "./buildHelper";
import packageJson from "./package.json";
import manifest from "./src/extension/manifest.json";

const EXTENSION_PATH = "dist/extension";
const HELPER_PATH = "dist/t3-page-feedback";

// Not minified: the browser loads these files from disk, and problem reports quote their function names.
const options = {
  outdir: EXTENSION_PATH,
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
    "process.env.BUILD_VERSION": JSON.stringify(BUILD_VERSION),
  },
  sourcemap: "linked",
} as const;

await rm("dist", { recursive: true, force: true });
await mkdir(EXTENSION_PATH, { recursive: true });

requireSuccess(
  await Bun.build({
    ...options,
    entrypoints: ["src/extension/panel/panel.html"],
    plugins: [tailwind],
    reactCompiler: true,
  }),
);
requireSuccess(await Bun.build({ ...options, entrypoints: ["src/extension/background.ts"] }));
requireSuccess(
  await Bun.build({
    ...options,
    entrypoints: ["src/extension/page/main.ts"],
    naming: "page.js",
    // Chrome injects this file as a classic script.
    format: "iife",
    // The page it runs in may not fetch the extension's files, and that includes a separate source map.
    sourcemap: "inline",
  }),
);
await Bun.write(
  `${EXTENSION_PATH}/manifest.json`,
  `${JSON.stringify({ ...manifest, version: packageJson.version, version_name: BUILD_VERSION }, null, 2)}\n`,
);
await cp("src/extension/icons", `${EXTENSION_PATH}/icons`, { recursive: true });

await buildHelper(HELPER_PATH);
console.log(`Extension: ${EXTENSION_PATH}\nHelper: ${HELPER_PATH}`);
