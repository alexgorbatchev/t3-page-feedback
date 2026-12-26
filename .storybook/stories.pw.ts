import { runStories } from "@alexgorbatchev/storybook-test-runner-bun";
import { expect, test } from "@playwright/test";
import { CoverageReport } from "monocart-coverage-reports";

const COVERAGE_PATH = ".state/story-coverage";

test("Storybook play tests", async ({ baseURL }) => {
  if (!baseURL) throw new Error("Storybook URL is missing");
  const results = await runStories({
    url: baseURL,
    includeTags: ["test"],
    isolation: "component",
    timeout: 60_000,
    coverageDirectory: COVERAGE_PATH,
    coverageFilter: "**/panel/components/*.tsx",
  });
  expect(results.length).toBeGreaterThan(0);
  for (const result of results) {
    expect.soft(result.error, `${result.story.title}: ${result.story.name}`).toBeUndefined();
  }
  const report = new CoverageReport({ outputDir: `${COVERAGE_PATH}/summary`, reports: ["console-details"] });
  await report.add(await Bun.file(`${COVERAGE_PATH}/coverage-final.json`).json());
  const coverage = await report.generate();
  expect(coverage?.summary.lines.pct, "Component line coverage").toBeGreaterThanOrEqual(90);
  expect(coverage?.summary.functions.pct, "Component function coverage").toBeGreaterThanOrEqual(90);
});
