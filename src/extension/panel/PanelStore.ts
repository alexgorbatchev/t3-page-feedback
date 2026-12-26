import { FeedbackError } from "../../protocol/FeedbackError";
import type { Target } from "../../protocol/types";
import { chooseDestination } from "../feedback/chooseDestination";
import { chooseProject } from "../feedback/chooseProject";
import { composeMessage } from "../feedback/composeMessage";
import { createThreadTitle } from "../feedback/createThreadTitle";
import type { Destination, SiteMemory } from "../feedback/types";
import type { PageElement } from "../page/types";
import type { ActionHandler } from "../types";
import type { IPageListener, IPanelServices } from "./IPanelServices";
import { ProblemLog } from "./ProblemLog";
import type { PanelPhase, PanelState } from "./types";

type Work = () => Promise<void>;
type Attempt = { readonly key: string; readonly requestId: string };

const NEW_THREAD: Destination = { kind: "new" };
const EMPTY_MEMORY: SiteMemory = { projectId: null, threadId: null };
const INITIAL_STATE: PanelState = {
  phase: "loading",
  problem: null,
  helper: null,
  page: null,
  projects: [],
  projectId: null,
  threads: null,
  destination: NEW_THREAD,
  models: null,
  modelId: null,
  comment: "",
  elements: [],
  isPicking: false,
  hasScreenshot: true,
  sent: null,
};

const PHASE_BY_CODE: Partial<Record<FeedbackError["code"], PanelPhase>> = {
  "helper-missing": "helper-missing",
  "not-connected": "disconnected",
  "page-blocked": "blocked",
};

/** Holds one piece of feedback from the first click until it reaches a thread. */
export class PanelStore implements IPageListener {
  #state = INITIAL_STATE;
  #origin: string | undefined;
  /** What was used last on this site, replaced by what the person chooses in this panel. */
  #memory = EMPTY_MEMORY;
  #chosenModelId: string | undefined;
  #attempt: Attempt | undefined;
  readonly #log: ProblemLog;
  readonly #listeners = new Set<ActionHandler>();

  constructor(private readonly services: IPanelServices) {
    this.#log = new ProblemLog(services.environment);
    services.page.listen(this);
  }

  readonly getState = (): PanelState => this.#state;

  readonly subscribe = (listener: ActionHandler): ActionHandler => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  /** Text for the person to pass on when something does not work. */
  readonly describeProblem = (): string => this.#log.compose(this.#state);

  /** Keeps an error that nothing in the panel handled. */
  readonly recordError = (error: unknown): void => this.#log.addFailure("Unhandled error", error);

  readonly open = async (): Promise<void> => {
    this.#update({ phase: "loading", problem: null });
    await this.#guard(async () => {
      const page = await this.services.page.readDetails();
      this.#update({ page });
      const { origin } = new URL(page.url);
      if (origin !== this.#origin) {
        this.#memory = await this.services.memory.read(origin);
        this.#chosenModelId = undefined;
        this.#origin = origin;
      }
      // Vivaldi reloads the panel when the person comes back from another tab's panel.
      if (this.#state.comment === "") this.#update({ comment: await this.services.memory.readDraft() });
      const helper = await this.services.host.readStatus();
      this.#update({ helper });
      if (!helper.isConnected) {
        this.#update({ phase: "disconnected" });
        return;
      }
      const projects = await this.services.host.listProjects();
      const project = chooseProject({ projects, page, memory: this.#memory });
      this.#update({ phase: "ready", projects });
      await this.#enterProject(project?.id ?? null);
    });
  };

  readonly connect = async (): Promise<void> => {
    this.#update({ phase: "connecting", problem: null });
    await this.#guard(async () => {
      await this.services.host.connect();
      await this.open();
    });
  };

  readonly disconnect = async (): Promise<void> => {
    await this.#guard(async () => {
      await this.services.host.disconnect();
    });
    this.#update({ phase: "disconnected" });
  };

  readonly selectProject = async (projectId: string): Promise<void> => {
    this.#memory = { projectId, threadId: null };
    this.#chosenModelId = undefined;
    this.#update({ problem: null });
    await this.#guard(() => this.#enterProject(projectId));
  };

  readonly selectDestination = (destination: Destination): void => {
    this.#memory = {
      projectId: this.#state.projectId,
      threadId: destination.kind === "thread" ? destination.threadId : null,
    };
    this.#update({ destination, problem: null });
  };

  readonly selectModel = (modelId: string): void => {
    this.#chosenModelId = modelId;
    this.#update({ modelId, problem: null });
  };

  readonly setComment = (comment: string): void => {
    this.#update({ comment });
    this.services.memory.writeDraft(comment).catch(this.recordError);
  };

  readonly setHasScreenshot = (hasScreenshot: boolean): void => this.#update({ hasScreenshot });

  readonly togglePicking = async (): Promise<void> => {
    const isPicking = !this.#state.isPicking;
    this.#update({ isPicking, problem: null });
    await this.#guard(() => (isPicking ? this.services.page.startPicking() : this.services.page.stopPicking()));
  };

  readonly removeElement = async (number: number): Promise<void> => {
    this.#update({ elements: this.#state.elements.filter((element) => element.number !== number) });
    await this.#guard(() => this.services.page.removeMarker(number));
  };

  readonly send = async (): Promise<void> => {
    const { projectId, threads, destination, models, modelId, comment, elements, hasScreenshot, phase } = this.#state;
    if (phase !== "ready" || projectId === null || threads === null || comment.trim() === "") return;
    const model = models?.choices.find((choice) => choice.id === modelId);
    if (destination.kind === "new" && model === undefined) return;
    this.#update({ phase: "sending", problem: null });
    await this.#guard(async () => {
      await this.services.page.requireVisible();
      // The address can change without a page load, so it is read again now.
      const page = await this.services.page.readDetails();
      const message = composeMessage({ comment, elements, page, hasScreenshot });
      const target: Target =
        destination.kind === "thread"
          ? { kind: "thread", projectId, threadId: destination.threadId }
          : { kind: "new", projectId, title: createThreadTitle(comment), model: model?.selection ?? null };
      const sent = await this.services.host.send({
        requestId: this.#requestIdFor(JSON.stringify([target, message, hasScreenshot])),
        target,
        message,
        screenshot: hasScreenshot ? await this.services.page.capture() : null,
      });
      this.#attempt = undefined;
      this.#memory = { projectId, threadId: sent.threadId };
      this.#update({ phase: "sent", page, sent, comment: "", elements: [], isPicking: false });
      // The feedback has arrived, so neither of these may report a failed send.
      await Promise.all([
        this.services.memory.write(new URL(page.url).origin, this.#memory).catch(this.recordError),
        this.services.memory.writeDraft("").catch(this.recordError),
        this.services.page.clearMarkers().catch(this.recordError),
      ]);
    });
  };

  readonly startAnother = async (): Promise<void> => {
    this.#update({ sent: null });
    await this.open();
  };

  onPicked(element: PageElement): void {
    this.#update({ elements: [...this.#state.elements, element] });
  }

  onPickingEnded(): void {
    this.#update({ isPicking: false });
  }

  onNavigated(): void {
    this.#update({ elements: [], isPicking: false });
    if (this.#state.phase === "ready" || this.#state.phase === "blocked") void this.open();
  }

  /** Repeating an unchanged send keeps its ID, so T3 Code does not start the work twice. */
  #requestIdFor(key: string): string {
    if (this.#attempt?.key !== key) this.#attempt = { key, requestId: crypto.randomUUID() };
    return this.#attempt.requestId;
  }

  async #enterProject(projectId: string | null): Promise<void> {
    if (projectId !== this.#state.projectId) {
      this.#update({ projectId, threads: null, destination: NEW_THREAD, models: null, modelId: null });
    }
    if (projectId === null) return;
    await Promise.all([this.#loadThreads(projectId), this.#loadModels(projectId)]);
  }

  async #loadThreads(projectId: string): Promise<void> {
    const threads = await this.services.host.listThreads(projectId);
    // A slower answer for the previous project must not replace the current one's threads.
    if (this.#state.projectId !== projectId) return;
    this.#update({ threads, destination: chooseDestination({ threads, memory: this.#memory }) });
  }

  async #loadModels(projectId: string): Promise<void> {
    const models = await this.services.host.listModels(projectId);
    if (this.#state.projectId !== projectId) return;
    const chosen = models.choices.find((choice) => choice.id === this.#chosenModelId);
    this.#update({ models, modelId: chosen?.id ?? models.suggestedId });
  }

  async #guard(work: Work): Promise<void> {
    try {
      await work();
    } catch (error) {
      await this.#fail(error);
    }
  }

  async #fail(error: unknown): Promise<void> {
    const problem = error instanceof Error ? error.message : "Something went wrong.";
    const code = error instanceof FeedbackError ? error.code : undefined;
    this.#log.addFailure(`Failed: ${code ?? "unexpected"}`, error);
    const wasLoading = this.#state.projects.length === 0;
    const phase = (code && PHASE_BY_CODE[code]) ?? (wasLoading ? "blocked" : "ready");
    this.#update({ phase, problem, isPicking: false });
    const { projectId } = this.#state;
    if (code !== "thread-closed" || projectId === null) return;
    // Nothing is sent elsewhere by itself: the person sees the new destination and presses Send again.
    this.#update({ destination: NEW_THREAD });
    const threads = await this.services.host.listThreads(projectId).catch(this.recordError);
    if (threads !== undefined && this.#state.projectId === projectId) this.#update({ threads });
  }

  #update(change: Partial<PanelState>): void {
    if (change.phase !== undefined) this.#log.addStep(change.phase);
    this.#state = { ...this.#state, ...change };
    for (const listener of this.#listeners) listener();
  }
}
