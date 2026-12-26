import type { FailureCode } from "./types";

/** A failure whose message is written for the person sending feedback. */
export class FeedbackError extends Error {
  constructor(
    readonly code: FailureCode,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "FeedbackError";
  }
}
