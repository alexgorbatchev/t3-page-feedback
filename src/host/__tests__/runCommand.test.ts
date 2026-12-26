import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { EXTENSION_ID, NATIVE_HOST_NAME } from "../../protocol/constants";
import { readEndpoint } from "../config";
import { runCommand } from "../runCommand";

let home: string;
let lines: string[];
let questions: string[];
let refused: string[];

function run(args: readonly string[]): Promise<number> {
  return runCommand(args, {
    helperPath: "/opt/t3-page-feedback",
    home,
    platform: "linux",
    print: (line) => lines.push(line),
    ask: async (question) => {
      questions.push(question);
      return !refused.some((name) => question.includes(name));
    },
  });
}

beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), "t3-page-feedback-"));
  lines = [];
  questions = [];
  refused = [];
});

afterEach(() => rm(home, { recursive: true, force: true }));

describe("install", () => {
  test("registers the helper only with browsers that have been used, then removes it", async () => {
    // Other apps leave a folder like this for browsers that are not installed.
    await mkdir(join(home, ".config/microsoft-edge/NativeMessagingHosts"), { recursive: true });
    await Bun.write(join(home, ".config/chromium/Local State"), "{}");
    const manifestPath = join(home, ".config/chromium/NativeMessagingHosts", `${NATIVE_HOST_NAME}.json`);

    expect(await run(["install"])).toBe(0);
    expect(lines).toEqual([
      "Registered: Chromium",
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
    expect(lines).toEqual(["Removed: Chromium"]);
    expect(await Bun.file(manifestPath).exists()).toBe(false);
  });

  test("leaves a refused browser alone, and removes what an earlier run registered there", async () => {
    await Bun.write(join(home, ".config/chromium/Local State"), "{}");
    await Bun.write(join(home, ".config/vivaldi/Local State"), "{}");
    await run(["install"]);
    refused = ["Chromium"];
    lines = [];
    expect(await run(["install"])).toBe(0);
    expect(questions.slice(2)).toEqual(["Use T3 Page Feedback in Chromium?", "Use T3 Page Feedback in Vivaldi?"]);
    expect(lines.slice(0, 2)).toEqual(["Removed: Chromium", "Registered: Vivaldi"]);

    refused = ["Chromium", "Vivaldi"];
    lines = [];
    expect(await run(["install"])).toBe(0);
    expect(lines).toEqual(["Removed: Vivaldi"]);
  });

  test("keeps a chosen address for the next run", async () => {
    await Bun.write(join(home, ".config/chromium/Local State"), "{}");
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
