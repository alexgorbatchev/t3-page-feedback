import { z } from "zod";

export const pageElementSchema = z.object({
  number: z.number().int().positive(),
  selector: z.string(),
  tag: z.string(),
  role: z.string().nullable(),
  label: z.string().nullable(),
  text: z.string(),
  bounds: z.object({ x: z.number(), y: z.number(), width: z.number(), height: z.number() }),
});

export const pageDetailsSchema = z.object({
  url: z.string(),
  title: z.string(),
  /** What the app says it was built from. */
  project: z.string().nullable(),
  commit: z.string().nullable(),
  viewport: z.object({ width: z.number(), height: z.number() }),
});

export const pageEventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("details"), details: pageDetailsSchema }),
  /** The page is painted the way a screenshot should show it. */
  z.object({ type: z.literal("capture-ready") }),
  z.object({ type: z.literal("picked"), element: pageElementSchema }),
  z.object({ type: z.literal("picking-ended") }),
]);
