import type { PageDetails, PageElement } from "../page/types";
import type { Project, Thread } from "../../protocol/types";

export type SiteMemory = {
  readonly projectId: string | null;
  readonly threadId: string | null;
};

export type Destination = { readonly kind: "new" } | { readonly kind: "thread"; readonly threadId: string };

export type FeedbackDraft = {
  readonly comment: string;
  readonly elements: readonly PageElement[];
  readonly page: PageDetails;
  readonly hasScreenshot: boolean;
};

export type ProjectChoiceInput = {
  readonly projects: readonly Project[];
  readonly page: PageDetails;
  readonly memory: SiteMemory;
};

export type DestinationChoiceInput = {
  readonly threads: readonly Thread[];
  readonly memory: SiteMemory;
};
