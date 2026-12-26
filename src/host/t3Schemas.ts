import { z } from "zod";

const repositorySchema = z.object({ canonicalKey: z.string() });

const t3ProjectSchema = z.object({
  id: z.string(),
  title: z.string(),
  repositoryIdentity: repositorySchema.nullish(),
  archivedAt: z.string().nullish(),
  deletedAt: z.string().nullish(),
});

export const t3ProjectPageSchema = z.object({
  projects: z.array(t3ProjectSchema),
  nextCursor: z.number().nullish(),
});

const t3ThreadSchema = z.object({
  threadId: z.string(),
  title: z.string(),
  status: z.string(),
  settled: z.boolean(),
  updatedAt: z.string(),
  parentThreadId: z.string().nullish(),
});

export const t3ThreadPageSchema = z.object({
  threads: z.array(t3ThreadSchema),
  nextCursor: z.number().nullish(),
});

export const t3UploadSchema = z.object({
  attachmentId: z.string(),
  relativeUrl: z.string(),
  uploadUrl: z.string().optional(),
});

export const t3DeliverySchema = z.object({ threadId: z.string() });

export const t3EnvironmentSchema = z.object({ environmentId: z.string() });
