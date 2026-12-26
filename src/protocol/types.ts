import type { z } from "zod";
import type {
  failureSchema,
  feedbackSchema,
  modelChoiceSchema,
  modelListSchema,
  modelSelectionSchema,
  projectSchema,
  requestSchema,
  responseSchema,
  sentFeedbackSchema,
  statusSchema,
  targetSchema,
  threadSchema,
} from "./schemas";

export type Project = z.infer<typeof projectSchema>;
export type Thread = z.infer<typeof threadSchema>;
export type ModelSelection = z.infer<typeof modelSelectionSchema>;
export type ModelChoice = z.infer<typeof modelChoiceSchema>;
export type ModelList = z.infer<typeof modelListSchema>;
export type Target = z.infer<typeof targetSchema>;
export type Feedback = z.infer<typeof feedbackSchema>;
export type SentFeedback = z.infer<typeof sentFeedbackSchema>;
export type HostRequest = z.infer<typeof requestSchema>;
export type HostResponse = z.infer<typeof responseSchema>;
export type HostStatus = z.infer<typeof statusSchema>;
export type Failure = z.infer<typeof failureSchema>;
export type FailureCode = Failure["code"];
