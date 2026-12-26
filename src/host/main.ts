import { homedir } from "node:os";
import { createInterface } from "node:readline/promises";
import { describeError } from "../protocol/describeError";
import { VERSION } from "../version";
import { getConfigPath, readEndpoint } from "./config";
import { createHelperLog } from "./createHelperLog";
import { runCommand } from "./runCommand";
import { serveBrowser } from "./serveBrowser";
import { SystemCredentialStore } from "./SystemCredentialStore";
import { T3Connection } from "./T3Connection";

const args = Bun.argv.slice(2);

async function openInBrowser(url: URL): Promise<void> {
  const command = process.platform === "darwin" ? "open" : "xdg-open";
  // Standard output carries the browser's messages, so nothing else may write to it.
  const exitCode = await Bun.spawn([command, url.href], { stdout: "ignore", stderr: "ignore" }).exited;
  if (exitCode !== 0) throw new Error(`${command} could not open the sign-in page.`);
}

async function ask(question: string): Promise<boolean> {
  // A script cannot answer, and it ran the command to register the helper.
  if (!process.stdin.isTTY) return true;
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return !/^\s*n/i.test(await terminal.question(`${question} [Y/n] `));
  } finally {
    terminal.close();
  }
}

async function serve(): Promise<void> {
  const helperLog = createHelperLog(homedir());
  const crash = (error: unknown): never => {
    helperLog.write(`Stopped by a problem\n${describeError(error)}`);
    process.exit(1);
  };
  process.on("uncaughtException", crash);
  process.on("unhandledRejection", crash);
  helperLog.write(`Started ${VERSION} on ${process.platform} ${process.arch}`);
  try {
    const endpoint = await readEndpoint(getConfigPath(homedir()));
    const connection = new T3Connection(endpoint, new SystemCredentialStore(), openInBrowser, helperLog);
    await serveBrowser(Bun.stdin.stream(), (bytes) => Bun.write(Bun.stdout, bytes), connection, helperLog);
  } catch (error) {
    crash(error);
  }
  process.exit(0);
}

// Chrome starts the helper with the calling extension's origin as its first argument.
if (args[0]?.startsWith("chrome-extension://") === true) await serve();

try {
  process.exitCode = await runCommand(args, {
    helperPath: process.execPath,
    home: homedir(),
    platform: process.platform,
    print: (line) => console.log(line),
    ask,
  });
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
