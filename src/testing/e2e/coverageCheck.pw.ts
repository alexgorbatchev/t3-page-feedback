import { expect, test } from "@playwright/test";
import { createCoverageReport } from "./createCoverageReport";

// This code only runs in a browser, so its coverage is measured here instead of by the unit tests.
test("the extension is covered", async () => {
  const results = await createCoverageReport().generate();
  expect(results?.summary.lines.pct, "Lines").toBeGreaterThanOrEqual(90);
  expect(results?.summary.functions.pct, "Functions").toBeGreaterThanOrEqual(90);
});
