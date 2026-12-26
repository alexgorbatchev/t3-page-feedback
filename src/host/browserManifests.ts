import { mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { EXTENSION_ID, NATIVE_HOST_NAME } from "../protocol/constants";

export type InstalledBrowser = {
  readonly name: string;
  /** Where the browser keeps its profiles. */
  readonly path: string;
};

const BROWSER_PATHS: Record<string, Partial<Record<NodeJS.Platform, string>>> = {
  Chrome: { darwin: "Library/Application Support/Google/Chrome", linux: ".config/google-chrome" },
  Chromium: { darwin: "Library/Application Support/Chromium", linux: ".config/chromium" },
  Brave: {
    darwin: "Library/Application Support/BraveSoftware/Brave-Browser",
    linux: ".config/BraveSoftware/Brave-Browser",
  },
  Edge: { darwin: "Library/Application Support/Microsoft Edge", linux: ".config/microsoft-edge" },
  Vivaldi: { darwin: "Library/Application Support/Vivaldi", linux: ".config/vivaldi" },
};

/** Every browser writes this file when it first runs. Its folder alone proves nothing, because other apps create it. */
const PROFILE_FILE = "Local State";

function getManifestPath(browser: InstalledBrowser): string {
  return join(browser.path, "NativeMessagingHosts", `${NATIVE_HOST_NAME}.json`);
}

/** Every browser this program supports, whether or not it is on this computer. */
export function listSupportedBrowsers(home: string, platform: NodeJS.Platform): InstalledBrowser[] {
  return Object.entries(BROWSER_PATHS).flatMap(([name, paths]) => {
    const path = paths[platform];
    return path === undefined ? [] : [{ name, path: join(home, path) }];
  });
}

/** The supported browsers this person has used. */
export async function findBrowsers(home: string, platform: NodeJS.Platform): Promise<InstalledBrowser[]> {
  const found: InstalledBrowser[] = [];
  for (const browser of listSupportedBrowsers(home, platform)) {
    if (await Bun.file(join(browser.path, PROFILE_FILE)).exists()) found.push(browser);
  }
  return found;
}

/** Lets this extension, and no other, start the helper in one browser. */
export async function installManifest(browser: InstalledBrowser, helperPath: string): Promise<void> {
  const path = getManifestPath(browser);
  await mkdir(dirname(path), { recursive: true });
  const manifest = {
    name: NATIVE_HOST_NAME,
    description: "Sends page feedback to T3 Code.",
    path: helperPath,
    type: "stdio",
    allowed_origins: [`chrome-extension://${EXTENSION_ID}/`],
  };
  await Bun.write(path, `${JSON.stringify(manifest, null, 2)}\n`);
}

/** Returns whether there was anything to remove. */
export async function removeManifest(browser: InstalledBrowser): Promise<boolean> {
  const file = Bun.file(getManifestPath(browser));
  if (!(await file.exists())) return false;
  await file.delete();
  return true;
}
