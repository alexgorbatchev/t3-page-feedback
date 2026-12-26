import type { Feedback, Project, SentFeedback, Thread } from "../protocol/types";

/** What the helper needs from T3 Code. */
export interface IT3Connection {
  readonly endpoint: string;
  isConnected(): Promise<boolean>;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  listProjects(): Promise<Project[]>;
  /** Threads a person could still send work to, most recently active first. */
  listOpenThreads(projectId: string): Promise<Thread[]>;
  send(feedback: Feedback): Promise<SentFeedback>;
}
