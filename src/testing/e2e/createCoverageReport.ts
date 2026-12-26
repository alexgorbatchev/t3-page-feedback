import type { Page } from "@playwright/test";
import { CoverageReport } from "monocart-coverage-reports";
import { z } from "zod";

const EXTENSION_PATH = "dist/extension";

const sourceMapSchema = z.looseObject({
  sources: z.array(z.string()),
  names: z.array(z.string()),
  mappings: z.string(),
});

/** Every worker adds to one report on disk. */
export function createCoverageReport(): CoverageReport {
  return new CoverageReport({
    outputDir: ".state/extension-coverage",
    reports: ["console-details", "json-summary"],
    sourceFilter: { "**/src/extension/page/**": true, "**/src/extension/panel/services/**": true, "**/*": false },
  });
}

/** Adds what one page ran of the extension. The report cannot fetch `chrome-extension:` source map files by itself. */
export async function addCoverage(page: Page): Promise<void> {
  const entries = [];
  for (const entry of await page.coverage.stopJSCoverage()) {
    const { pathname, protocol } = new URL(entry.url);
    if (protocol !== "chrome-extension:") continue;
    const file = Bun.file(`${EXTENSION_PATH}${pathname}.map`);
    // The page script carries its own source map.
    entries.push((await file.exists()) ? { ...entry, sourceMap: sourceMapSchema.parse(await file.json()) } : entry);
  }
  await createCoverageReport().add(entries);
}
