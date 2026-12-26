import { parseArgs } from "node:util";
import { dirname, join } from "node:path";
import { installManifests, removeManifests } from "./browserManifests";
import { VERSION } from "../version";
import { getConfigPath, readEndpoint, writeEndpoint } from "./config";

const USAGE = `t3-page-feedback connects the T3 Page Feedback browser extension to T3 Code.

Usage:
  t3-page-feedback install [--endpoint <url>]   Register this helper with your browsers
  t3-page-feedback uninstall                    Remove it from your browsers
  t3-page-feedback help                         Show this help
  t3-page-feedback --version                    Show the version

Options:
  --endpoint <url>   T3 Code's MCP address (default: http://127.0.0.1:3773/mcp)`;

export type CommandContext = {
  readonly helperPath: string;
  readonly home: string;
  readonly platform: NodeJS.Platform;
  readonly print: (line: string) => void;
};

/** Runs one command and returns the process's exit code. */
export async function runCommand(args: readonly string[], context: CommandContext): Promise<number> {
  const { print } = context;
  const { positionals, values } = parseArgs({
    args: [...args],
    allowPositionals: true,
    options: { endpoint: { type: "string" }, help: { type: "boolean", short: "h" }, version: { type: "boolean" } },
  });
  const [command = "help"] = positionals;
  if (values.version === true) {
    print(VERSION);
    return 0;
  }
  if (values.help === true || command === "help") {
    print(USAGE);
    return 0;
  }
  const configPath = getConfigPath(context.home);
  if (command === "install") {
    if (values.endpoint !== undefined) await writeEndpoint(configPath, values.endpoint);
    const paths = await installManifests(context.home, context.platform, context.helperPath);
    if (paths.length === 0) {
      print("No supported browser was found. Open Chrome once, then run this again.");
      return 1;
    }
    for (const path of paths) print(`Registered: ${path}`);
    print(`T3 Code address: ${await readEndpoint(configPath)}`);
    print(`Extension folder: ${join(dirname(context.helperPath), "extension")}`);
    return 0;
  }
  if (command === "uninstall") {
    const paths = await removeManifests(context.home, context.platform);
    print(paths.length === 0 ? "Nothing to remove." : paths.map((path) => `Removed: ${path}`).join("\n"));
    return 0;
  }
  print(`Unknown command: ${command}\n\n${USAGE}`);
  return 1;
}
