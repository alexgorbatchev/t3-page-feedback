import { appendFileSync, mkdirSync, renameSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { HELPER_LOG_PATH } from "../protocol/constants";
import type { IHelperLog } from "./IHelperLog";

const MAX_BYTES = 1_000_000;

/**
 * Keeps what the helper did, because the browser discards its standard error. Entries name steps and failures, never
 * the feedback or the sign-in.
 */
export function createHelperLog(home: string): IHelperLog {
  const path = join(home, HELPER_LOG_PATH);
  return { write };

  function write(entry: string): void {
    try {
      mkdirSync(dirname(path), { recursive: true });
      if ((statSync(path, { throwIfNoEntry: false })?.size ?? 0) > MAX_BYTES) renameSync(path, `${path}.old`);
      // Written at once, so the entry survives the helper being stopped right after it.
      appendFileSync(path, `${new Date().toISOString()} [${process.pid}] ${entry}\n`, { mode: 0o600 });
    } catch (error) {
      // Feedback must still get through when the log cannot be written.
      console.error(error);
    }
  }
}
