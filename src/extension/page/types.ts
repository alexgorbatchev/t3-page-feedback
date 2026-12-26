import type { z } from "zod";
import type { pageDetailsSchema, pageElementSchema, pageEventSchema } from "./schemas";

export type PageElement = z.infer<typeof pageElementSchema>;
export type PageDetails = z.infer<typeof pageDetailsSchema>;
export type PageEvent = z.infer<typeof pageEventSchema>;

export type PageCommand =
  | { readonly type: "read-details" }
  | { readonly type: "prepare-capture" }
  | { readonly type: "finish-capture" }
  | { readonly type: "start-picking" }
  | { readonly type: "stop-picking" }
  | { readonly type: "remove-marker"; readonly number: number }
  | { readonly type: "clear-markers" };
