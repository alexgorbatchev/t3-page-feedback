import type { Feedback } from "../../../../protocol/types";
import type { SiteMemory } from "../../../feedback/types";
import type { IPageListener, IPanelServices } from "../../IPanelServices";
import { fixture_elements, fixture_models, fixture_page, fixture_projects, fixture_threads } from "./fixtures";

type SendHandler = (feedback: Feedback) => void;

/** Panel services that answer from memory, starting signed out. */
export function createServices(onSend: SendHandler): IPanelServices {
  let isConnected = false;
  let listener: IPageListener | undefined;
  let draft = "";
  const memories = new Map<string, SiteMemory>();
  return {
    environment: { version: "1.2.3 (0123abc)", browser: "Chrome" },
    host: {
      readStatus: async () => ({ isConnected, endpoint: "http://127.0.0.1:3773/mcp", version: "1.2.3 (0123abc)" }),
      connect: async () => {
        isConnected = true;
      },
      disconnect: async () => {
        isConnected = false;
      },
      listProjects: async () => fixture_projects,
      listThreads: async () => fixture_threads,
      listModels: async () => fixture_models,
      send: async (feedback) => {
        onSend(feedback);
        return { threadId: "thread-cart", url: "https://app.t3.codes/threads/environment/thread-cart" };
      },
    },
    page: {
      listen: (next) => {
        listener = next;
      },
      readDetails: async () => fixture_page,
      requireVisible: async () => undefined,
      startPicking: async () => {
        for (const element of fixture_elements.slice(0, 1)) listener?.onPicked(element);
        listener?.onPickingEnded();
      },
      stopPicking: async () => undefined,
      removeMarker: async () => undefined,
      clearMarkers: async () => undefined,
      capture: async () => "aW1hZ2U=",
    },
    memory: {
      read: async (origin) => memories.get(origin) ?? { projectId: null, threadId: null },
      write: async (origin, memory) => {
        memories.set(origin, memory);
      },
      readDraft: async () => draft,
      writeDraft: async (comment) => {
        draft = comment;
      },
    },
  };
}
