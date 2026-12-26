import { z } from "zod";

export const projectSchema = z.object({
  id: z.string(),
  title: z.string(),
  /** Canonical repository key, such as `github.com/owner/name`. */
  repository: z.string().nullable(),
});

export const threadSchema = z.object({
  id: z.string(),
  title: z.string(),
  status: z.string(),
  updatedAt: z.string(),
});

export const targetSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("thread"), projectId: z.string(), threadId: z.string() }),
  z.object({ kind: z.literal("new"), projectId: z.string(), title: z.string().min(1) }),
]);

export const feedbackSchema = z.object({
  /** Stable for one draft, so repeating a request cannot start the work twice. */
  requestId: z.string().min(1),
  target: targetSchema,
  message: z.string().min(1),
  /** Base64 PNG bytes, without a data URL prefix. */
  screenshot: z.string().nullable(),
});

export const sentFeedbackSchema = z.object({
  threadId: z.string(),
  url: z.string().nullable(),
});

export const requestSchema = z.discriminatedUnion("method", [
  z.object({ id: z.string(), method: z.literal("status") }),
  z.object({ id: z.string(), method: z.literal("connect") }),
  z.object({ id: z.string(), method: z.literal("disconnect") }),
  z.object({ id: z.string(), method: z.literal("projects") }),
  z.object({ id: z.string(), method: z.literal("threads"), projectId: z.string() }),
  z.object({ id: z.string(), method: z.literal("send"), feedback: feedbackSchema }),
]);

export const failureSchema = z.object({
  code: z.enum([
    "not-connected",
    "unreachable",
    "thread-closed",
    "delivery-unknown",
    "refused",
    // The extension raises these itself, before a request reaches the helper.
    "helper-missing",
    "page-blocked",
  ]),
  message: z.string(),
  /** The stack behind the message, for a problem report. */
  detail: z.string().optional(),
});

export const responseSchema = z.discriminatedUnion("ok", [
  z.object({ id: z.string(), ok: z.literal(true), value: z.unknown() }),
  z.object({ id: z.string(), ok: z.literal(false), error: failureSchema }),
]);

export const statusSchema = z.object({ isConnected: z.boolean(), endpoint: z.string(), version: z.string() });
