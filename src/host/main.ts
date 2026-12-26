import { homedir } from "node:os";
import { getConfigPath, readEndpoint } from "./config";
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

// Chrome starts the helper with the calling extension's origin as its first argument.
if (args[0]?.startsWith("chrome-extension://") === true) {
  const endpoint = await readEndpoint(getConfigPath(process.env, homedir()));
  const connection = new T3Connection(endpoint, new SystemCredentialStore(), openInBrowser);
  await serveBrowser(Bun.stdin.stream(), (bytes) => Bun.write(Bun.stdout, bytes), connection);
  process.exit(0);
}

try {
  process.exitCode = await runCommand(args, {
    environment: process.env,
    helperPath: process.execPath,
    home: homedir(),
    platform: process.platform,
    print: (line) => console.log(line),
  });
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
