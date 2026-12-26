import { chromium, type Browser, type CDPSession, type Page } from "@playwright/test";
import assert from "node:assert";
import { chmod, mkdir, mkdtemp, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { EXTENSION_ID, NATIVE_HOST_NAME } from "../../protocol/constants";

const EXTENSION_PATH = resolve("dist/extension");
const HELPER_SOURCE = resolve("src/testing/e2e/testHelper.ts");
const PANEL_URL = `chrome-extension://${EXTENSION_ID}/panel.html`;
const BACKGROUND_URL = `chrome-extension://${EXTENSION_ID}/background.js`;
const START_TIMEOUT_MS = 10_000;
const POLL_MS = 50;

type Target = { readonly targetId: string; readonly type: string; readonly url: string };

type Check<Value> = () => Value | undefined | Promise<Value | undefined>;

async function waitFor<Value>(description: string, check: Check<Value>): Promise<Value> {
  const deadline = Date.now() + START_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const value = await check();
    if (value !== undefined) return value;
    await Bun.sleep(POLL_MS);
  }
  throw new Error(`Timed out waiting for ${description}.`);
}

/** Chromium with its own profile, the built extension and a helper that only this profile can see. */
export class ExtensionBrowser {
  readonly #connections: Browser[] = [];

  private constructor(
    private readonly endpoint: string,
    private readonly profile: string,
    private readonly process: Bun.Subprocess,
    private readonly address: string,
    readonly page: Page,
    private readonly session: CDPSession,
    first: Browser,
  ) {
    this.#connections.push(first);
  }

  static async launch(endpoint: string): Promise<ExtensionBrowser> {
    const profile = await mkdtemp("/tmp/t3-page-feedback-");
    const helperPath = join(profile, "helper");
    await Bun.write(helperPath, `#!/bin/sh\nexec "${process.execPath}" "${HELPER_SOURCE}" "${endpoint}"\n`);
    await chmod(helperPath, 0o755);
    await mkdir(join(profile, "NativeMessagingHosts"));
    await Bun.write(
      join(profile, "NativeMessagingHosts", `${NATIVE_HOST_NAME}.json`),
      JSON.stringify({
        name: NATIVE_HOST_NAME,
        description: "Test helper",
        path: helperPath,
        type: "stdio",
        allowed_origins: [`chrome-extension://${EXTENSION_ID}/`],
      }),
    );
    const child = Bun.spawn(
      [
        chromium.executablePath(),
        "--headless=new",
        `--user-data-dir=${profile}`,
        "--remote-debugging-port=0",
        "--no-first-run",
        "--no-sandbox",
        "--use-mock-keychain",
        "--password-store=basic",
        "--window-size=1280,900",
        "--enable-unsafe-extension-debugging",
        `--disable-extensions-except=${EXTENSION_PATH}`,
        `--load-extension=${EXTENSION_PATH}`,
        "about:blank",
      ],
      { stdout: "ignore", stderr: "ignore" },
    );
    try {
      const portFile = Bun.file(join(profile, "DevToolsActivePort"));
      const address = await waitFor("Chromium", async () => {
        const [port, path] = (await portFile.exists()) ? (await portFile.text()).split("\n") : [];
        return path === undefined ? undefined : `ws://127.0.0.1:${port}${path}`;
      });
      const browser = await chromium.connectOverCDP(address);
      const page = await waitFor("the first tab", () => browser.contexts()[0]?.pages()[0]);
      return new ExtensionBrowser(
        endpoint,
        profile,
        child,
        address,
        page,
        await browser.newBrowserCDPSession(),
        browser,
      );
    } catch (error) {
      child.kill();
      await child.exited;
      await rm(profile, { recursive: true, force: true });
      throw error;
    }
  }

  /** Presses the toolbar button, which is what grants access to the page, and returns the side panel. */
  async openPanel(): Promise<Page> {
    // Chrome drops a press made before the extension has started listening for it.
    const background = await waitFor("the extension", () =>
      this.page
        .context()
        .serviceWorkers()
        .find((worker) => worker.url() === BACKGROUND_URL),
    );
    await waitFor("the toolbar button", async () =>
      (await background.evaluate(() => chrome.action.onClicked.hasListeners())) ? true : undefined,
    );
    const tab = (await this.#listTargets()).find((target) => target.type === "tab" && target.url === this.page.url());
    assert(tab);
    await this.session.send("Extensions.triggerAction", { id: EXTENSION_ID, targetId: tab.targetId });
    await waitFor("the side panel", async () =>
      (await this.#listTargets()).find((target) => target.url.startsWith(PANEL_URL)),
    );
    // Playwright only sees a side panel that was already open when it connected.
    const browser = await chromium.connectOverCDP(this.address);
    this.#connections.push(browser);
    return waitFor("the side panel's page", () =>
      browser
        .contexts()
        .flatMap((context) => context.pages())
        .find((page) => page.url().startsWith(PANEL_URL)),
    );
  }

  /** Ends the helper the way a crash would. */
  async stopHelper(): Promise<void> {
    await Bun.spawn(["pkill", "-9", "-f", `${HELPER_SOURCE} ${this.endpoint}$`]).exited;
  }

  /** Leaves a helper that the browser can start but that only runs these shell commands. */
  async breakHelper(commands: string): Promise<void> {
    await Bun.write(join(this.profile, "helper"), `#!/bin/sh\n${commands}\n`);
    await this.stopHelper();
  }

  /** Lets a page of the extension read what it copied. */
  async allowClipboardRead(): Promise<void> {
    await this.session.send("Browser.grantPermissions", {
      origin: `chrome-extension://${EXTENSION_ID}`,
      permissions: ["clipboardReadWrite", "clipboardSanitizedWrite"],
    });
  }

  /** Removes the helper's registration, as on a computer where it was never installed. */
  async removeHelper(): Promise<void> {
    await rm(join(this.profile, "NativeMessagingHosts"), { recursive: true });
  }

  async close(): Promise<void> {
    await Promise.allSettled(this.#connections.map((browser) => browser.close()));
    this.process.kill();
    await this.process.exited;
    await rm(this.profile, { recursive: true, force: true, maxRetries: 5 });
  }

  async #listTargets(): Promise<Target[]> {
    // Tabs are left out unless a filter asks for every kind of target.
    return (await this.session.send("Target.getTargets", { filter: [{}] })).targetInfos;
  }
}
