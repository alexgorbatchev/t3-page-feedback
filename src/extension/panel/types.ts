import type { HostStatus, Project, SentFeedback, Thread } from "../../protocol/types";
import type { Destination } from "../feedback/types";
import type { PageDetails, PageElement } from "../page/types";

export type PanelPhase =
  | "loading"
  | "blocked"
  | "helper-missing"
  | "disconnected"
  | "connecting"
  | "ready"
  | "sending"
  | "sent";

export type PanelState = {
  readonly phase: PanelPhase;
  readonly problem: string | null;
  /** Null until the helper answers. */
  readonly helper: HostStatus | null;
  readonly page: PageDetails | null;
  readonly projects: readonly Project[];
  readonly projectId: string | null;
  /** Null while the project's threads are loading. */
  readonly threads: readonly Thread[] | null;
  readonly destination: Destination;
  readonly comment: string;
  readonly elements: readonly PageElement[];
  readonly isPicking: boolean;
  readonly hasScreenshot: boolean;
  readonly sent: SentFeedback | null;
};
