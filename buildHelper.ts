import { $ } from "bun";
import packageJson from "./package.json";

/** Names the exact source of a build in problem reports. */
export const BUILD_VERSION = `${packageJson.version} (${(await $`git describe --always --dirty --exclude ${"*"}`.text()).trim()})`;

export function requireSuccess(result: Bun.BuildOutput): void {
  if (!result.success) throw new AggregateError(result.logs, "Build failed");
}

/** Compiles the helper for this computer, or for another one. */
export async function buildHelper(outfile: string, target?: Bun.Build.CompileTarget): Promise<void> {
  requireSuccess(
    await Bun.build({
      entrypoints: ["src/host/main.ts"],
      compile: target === undefined ? { outfile } : { outfile, target },
      define: { "process.env.BUILD_VERSION": JSON.stringify(BUILD_VERSION) },
      // Embedded in the program, so the stacks in its log name the original files and lines.
      sourcemap: "inline",
    }),
  );
}
