import type { Feedback, HostStatus, ModelList, Project, SentFeedback, Thread } from "../../protocol/types";
import type { SiteMemory } from "../feedback/types";
import type { PageDetails, PageElement } from "../page/types";

export interface IHostService {
  readStatus(): Promise<HostStatus>;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  listProjects(): Promise<Project[]>;
  listThreads(projectId: string): Promise<Thread[]>;
  listModels(projectId: string): Promise<ModelList>;
  send(feedback: Feedback): Promise<SentFeedback>;
}

export interface IPageListener {
  onPicked(element: PageElement): void;
  onPickingEnded(): void;
  /** The tab finished loading another page, so its markers are gone. */
  onNavigated(): void;
}

export interface IPageService {
  listen(listener: IPageListener): void;
  readDetails(): Promise<PageDetails>;
  /** Fails unless the page is in front. Vivaldi keeps showing one tab's panel beside the other tabs. */
  requireVisible(): Promise<void>;
  startPicking(): Promise<void>;
  stopPicking(): Promise<void>;
  removeMarker(number: number): Promise<void>;
  clearMarkers(): Promise<void>;
  /** Base64 PNG bytes of the visible part of the page. */
  capture(): Promise<string>;
}

export interface IMemoryService {
  read(origin: string): Promise<SiteMemory>;
  write(origin: string, memory: SiteMemory): Promise<void>;
  /** The comment last written in this tab's panel and not sent yet. */
  readDraft(): Promise<string>;
  writeDraft(comment: string): Promise<void>;
}

export type PanelEnvironment = {
  readonly version: string;
  readonly browser: string;
};

export interface IPanelServices {
  readonly environment: PanelEnvironment;
  readonly host: IHostService;
  readonly page: IPageService;
  readonly memory: IMemoryService;
}
