import { z } from "zod";
import { modelSelectionSchema } from "../protocol/schemas";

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

export const t3ProjectDefaultSchema = z.object({ defaultModelSelection: modelSelectionSchema.nullish() });

export const t3ThreadModelSchema = z.object({ modelSelection: modelSelectionSchema });

const t3ModelSchema = z.object({
  id: z.string(),
  label: z.string().optional(),
  options: z.array(z.object({ id: z.string(), values: z.array(z.union([z.string(), z.boolean()])) })).optional(),
});

const t3ProviderSchema = z.object({
  providerInstanceId: z.string(),
  displayName: z.string().nullable(),
  models: z.array(t3ModelSchema),
  /** Reasons why the provider cannot run now, such as being disabled or signed out. */
  constraints: z.array(z.string()),
});

export const t3CapabilitiesSchema = z.object({ providers: z.array(t3ProviderSchema) });

export const t3UploadSchema = z.object({
  attachmentId: z.string(),
  relativeUrl: z.string(),
  uploadUrl: z.string().optional(),
});

export const t3DeliverySchema = z.object({ threadId: z.string() });

export const t3EnvironmentSchema = z.object({ environmentId: z.string() });
