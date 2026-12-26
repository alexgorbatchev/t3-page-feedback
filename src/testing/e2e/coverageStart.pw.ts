import { test } from "@playwright/test";
import { createCoverageReport } from "./createCoverageReport";

test("clear the last run's coverage", () => {
  createCoverageReport().cleanCache();
});
