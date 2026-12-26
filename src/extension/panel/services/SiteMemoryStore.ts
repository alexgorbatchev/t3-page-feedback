import { z } from "zod";
import type { SiteMemory } from "../../feedback/types";
import type { IMemoryService } from "../IPanelServices";

const siteMemorySchema = z.object({ projectId: z.string().nullable(), threadId: z.string().nullable() });

function keyFor(origin: string): string {
  return `site:${origin}`;
}

/** Remembers, in this browser only, where feedback about each site went last, and what is not sent yet. */
export class SiteMemoryStore implements IMemoryService {
  readonly #draftKey: string;

  constructor(tabId: number) {
    this.#draftKey = `draft:${tabId}`;
  }

  async read(origin: string): Promise<SiteMemory> {
    const key = keyFor(origin);
    const saved = await chrome.storage.local.get(key);
    const memory = siteMemorySchema.safeParse(saved[key]);
    return memory.success ? memory.data : { projectId: null, threadId: null };
  }

  async write(origin: string, memory: SiteMemory): Promise<void> {
    await chrome.storage.local.set({ [keyFor(origin)]: memory });
  }

  // Drafts stay in memory and end with the browser session, as tab IDs do.
  async readDraft(): Promise<string> {
    const saved = await chrome.storage.session.get(this.#draftKey);
    return z.string().catch("").parse(saved[this.#draftKey]);
  }

  async writeDraft(comment: string): Promise<void> {
    await chrome.storage.session.set({ [this.#draftKey]: comment });
  }
}
