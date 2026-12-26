import { mkdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { EXTENSION_ID, NATIVE_HOST_NAME } from "../protocol/constants";

const BROWSER_DIRECTORIES: Partial<Record<NodeJS.Platform, readonly string[]>> = {
  darwin: [
    "Library/Application Support/Google/Chrome",
    "Library/Application Support/Chromium",
    "Library/Application Support/BraveSoftware/Brave-Browser",
    "Library/Application Support/Microsoft Edge",
    "Library/Application Support/Vivaldi",
  ],
  linux: [
    ".config/google-chrome",
    ".config/chromium",
    ".config/BraveSoftware/Brave-Browser",
    ".config/microsoft-edge",
    ".config/vivaldi",
  ],
};

async function isDirectory(path: string): Promise<boolean> {
  return stat(path).then(
    (entry) => entry.isDirectory(),
    () => false,
  );
}

async function findManifestPaths(home: string, platform: NodeJS.Platform): Promise<string[]> {
  const paths: string[] = [];
  for (const directory of BROWSER_DIRECTORIES[platform] ?? []) {
    const browserPath = join(home, directory);
    if (await isDirectory(browserPath)) {
      paths.push(join(browserPath, "NativeMessagingHosts", `${NATIVE_HOST_NAME}.json`));
    }
  }
  return paths;
}

/** Lets this extension, and no other, start the helper in every Chromium browser this person has used. */
export async function installManifests(home: string, platform: NodeJS.Platform, helperPath: string): Promise<string[]> {
  const manifest = {
    name: NATIVE_HOST_NAME,
    description: "Sends page feedback to T3 Code.",
    path: helperPath,
    type: "stdio",
    allowed_origins: [`chrome-extension://${EXTENSION_ID}/`],
  };
  const paths = await findManifestPaths(home, platform);
  for (const path of paths) {
    await mkdir(join(path, ".."), { recursive: true });
    await Bun.write(path, `${JSON.stringify(manifest, null, 2)}\n`);
  }
  return paths;
}

export async function removeManifests(home: string, platform: NodeJS.Platform): Promise<string[]> {
  const removed: string[] = [];
  for (const path of await findManifestPaths(home, platform)) {
    const file = Bun.file(path);
    if (!(await file.exists())) continue;
    await file.delete();
    removed.push(path);
  }
  return removed;
}
