import { afterEach, beforeEach, expect, spyOn, test } from "bun:test";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HELPER_LOG_PATH } from "../../protocol/constants";
import { createHelperLog } from "../createHelperLog";

let home: string;

beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), "t3-page-feedback-"));
});

afterEach(() => rm(home, { recursive: true, force: true }));

test("adds entries to a log that only its owner can read", async () => {
  const path = join(home, HELPER_LOG_PATH);
  createHelperLog(home).write("first");
  createHelperLog(home).write("second");
  expect(await Bun.file(path).text()).toMatch(/^\S+Z \[\d+\] first\n\S+Z \[\d+\] second\n$/);
  expect((await stat(path)).mode & 0o777).toBe(0o600);
});

test("sets a full log aside", async () => {
  const path = join(home, HELPER_LOG_PATH);
  await Bun.write(path, "x".repeat(1_000_001));
  createHelperLog(home).write("fresh");
  expect(await Bun.file(path).text()).toEndWith("fresh\n");
  expect(Bun.file(`${path}.old`).size).toBe(1_000_001);
});

test("a log that cannot be written stops nothing", async () => {
  const consoleError = spyOn(console, "error").mockImplementation(() => undefined);
  await Bun.write(join(home, ".local"), "in the way");
  createHelperLog(home).write("lost");
  expect(consoleError).toHaveBeenCalledTimes(1);
  consoleError.mockRestore();
});
