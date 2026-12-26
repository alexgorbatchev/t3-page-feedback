import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { EXTENSION_ID, NATIVE_HOST_NAME } from "../../protocol/constants";
import { readEndpoint } from "../config";
import { runCommand } from "../runCommand";

let home: string;
let lines: string[];

function run(args: readonly string[]): Promise<number> {
  return runCommand(args, {
    helperPath: "/opt/t3-page-feedback",
    home,
    platform: "linux",
    print: (line) => lines.push(line),
  });
}

beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), "t3-page-feedback-"));
  lines = [];
});

afterEach(() => rm(home, { recursive: true, force: true }));

describe("install", () => {
  test("registers the helper only with browsers that are present, then removes it", async () => {
    await mkdir(join(home, ".config/chromium"), { recursive: true });
    const manifestPath = join(home, ".config/chromium/NativeMessagingHosts", `${NATIVE_HOST_NAME}.json`);

    expect(await run(["install"])).toBe(0);
    expect(lines).toEqual([
      `Registered: ${manifestPath}`,
      "T3 Code address: http://127.0.0.1:3773/mcp",
      "Extension folder: /opt/extension",
    ]);
    expect(await Bun.file(manifestPath).json()).toEqual({
      name: NATIVE_HOST_NAME,
      description: "Sends page feedback to T3 Code.",
      path: "/opt/t3-page-feedback",
      type: "stdio",
      allowed_origins: [`chrome-extension://${EXTENSION_ID}/`],
    });

    lines = [];
    expect(await run(["uninstall"])).toBe(0);
    expect(lines).toEqual([`Removed: ${manifestPath}`]);
    expect(await Bun.file(manifestPath).exists()).toBe(false);
  });

  test("keeps a chosen address for the next run", async () => {
    await mkdir(join(home, ".config/chromium"), { recursive: true });
    await run(["install", "--endpoint", "https://t3.example.com/mcp"]);
    expect(await readEndpoint(join(home, ".config/t3-page-feedback/config.json"))).toBe("https://t3.example.com/mcp");
  });

  test("refuses an address that would send the sign-in unencrypted", () => {
    expect(run(["install", "--endpoint", "http://t3.example.com/mcp"])).rejects.toThrow(
      "Use an https:// address, or http:// on this machine: http://t3.example.com/mcp",
    );
  });

  test("fails when there is no browser to register with", async () => {
    expect(await run(["install"])).toBe(1);
    expect(lines).toEqual(["No supported browser was found. Open Chrome once, then run this again."]);
    lines = [];
    expect(await run(["uninstall"])).toBe(0);
    expect(lines).toEqual(["Nothing to remove."]);
  });
});

test("an unknown command fails, and help does not", async () => {
  expect(await run(["instal"])).toBe(1);
  expect(await run([])).toBe(0);
  expect(await run(["--help"])).toBe(0);
});
