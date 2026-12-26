import { HELPER_LOG_PATH } from "../../protocol/constants";
import { describeError } from "../../protocol/describeError";
import type { PanelEnvironment } from "./IPanelServices";
import type { PanelState } from "./types";

const MAX_STEPS = 50;

/** Remembers the panel's latest steps, so that a problem can still be passed on after it happened. */
export class ProblemLog {
  readonly #steps: string[] = [];

  constructor(private readonly environment: PanelEnvironment) {}

  addStep(step: string): void {
    this.#steps.push(`${new Date().toISOString()} ${step}`);
    if (this.#steps.length > MAX_STEPS) this.#steps.shift();
  }

  addFailure(step: string, error: unknown): void {
    this.addStep(`${step}\n${describeError(error)}`);
  }

  /** Leaves out the comment, the page, and the names of projects and threads. */
  compose(state: PanelState): string {
    const { helper } = state;
    return [
      "T3 Page Feedback problem report",
      "",
      `Extension: ${this.environment.version}`,
      `Helper: ${helper?.version ?? "has not answered"}`,
      `T3 Code address: ${helper?.endpoint ?? "unknown"}`,
      `Browser: ${this.environment.browser}`,
      `Showing: ${state.phase}${state.problem === null ? "" : `, "${state.problem}"`}`,
      `Project chosen: ${state.projectId === null ? "no" : "yes"}`,
      `Destination: ${state.destination.kind}`,
      `Open threads: ${state.threads?.length ?? "not loaded"}`,
      `Models: ${state.models?.choices.length ?? "not loaded"}`,
      `Model chosen: ${state.modelId === null ? "no" : "yes"}`,
      `Elements: ${state.elements.length}`,
      `Screenshot: ${state.hasScreenshot ? "on" : "off"}`,
      `Helper log: ~/${HELPER_LOG_PATH}`,
      "",
      "Latest steps:",
      ...this.#steps,
    ].join("\n");
  }
}
