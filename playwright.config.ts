import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "src/testing/e2e",
  fullyParallel: true,
  workers: 4,
  retries: 0,
  timeout: 40_000,
  expect: { timeout: 5_000 },
  reporter: "list",
  outputDir: ".state/e2e-results",
  projects: [
    { name: "coverage-start", testMatch: "coverageStart.pw.ts", teardown: "coverage-check" },
    { name: "extension", testMatch: "extension.pw.ts", dependencies: ["coverage-start"] },
    { name: "coverage-check", testMatch: "coverageCheck.pw.ts" },
  ],
});
