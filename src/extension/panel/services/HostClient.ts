import { z } from "zod";
import { NATIVE_HOST_NAME } from "../../../protocol/constants";
import { FeedbackError } from "../../../protocol/FeedbackError";
import {
  modelListSchema,
  projectSchema,
  responseSchema,
  sentFeedbackSchema,
  statusSchema,
  threadSchema,
} from "../../../protocol/schemas";
import type {
  Feedback,
  HostRequest,
  HostStatus,
  ModelList,
  Project,
  SentFeedback,
  Thread,
} from "../../../protocol/types";
import type { IHostService } from "../IPanelServices";

/** What Chrome says about a helper that it started. Every other reason means that the helper is not registered properly. */
const CRASH_REASONS = new Set(["Native host has exited.", "Error when communicating with the native messaging host."]);

type WithoutId<Request> = Request extends unknown ? Omit<Request, "id"> : never;
type Pending = PromiseWithResolvers<unknown> & { readonly method: HostRequest["method"] };
type OpenPort = (name: string) => chrome.runtime.Port;

/** Talks to the local helper, starting it again when it has stopped. */
export class HostClient implements IHostService {
  #port: chrome.runtime.Port | undefined;
  #hasAnswered = false;
  readonly #pending = new Map<string, Pending>();

  constructor(private readonly openPort: OpenPort) {}

  async readStatus(): Promise<HostStatus> {
    return statusSchema.parse(await this.#request({ method: "status" }));
  }

  async connect(): Promise<void> {
    await this.#request({ method: "connect" });
  }

  async disconnect(): Promise<void> {
    await this.#request({ method: "disconnect" });
  }

  async listProjects(): Promise<Project[]> {
    return z.array(projectSchema).parse(await this.#request({ method: "projects" }));
  }

  async listThreads(projectId: string): Promise<Thread[]> {
    return z.array(threadSchema).parse(await this.#request({ method: "threads", projectId }));
  }

  async listModels(projectId: string): Promise<ModelList> {
    return modelListSchema.parse(await this.#request({ method: "models", projectId }));
  }

  async send(feedback: Feedback): Promise<SentFeedback> {
    return sentFeedbackSchema.parse(await this.#request({ method: "send", feedback }));
  }

  #request(request: WithoutId<HostRequest>): Promise<unknown> {
    const id = crypto.randomUUID();
    const pending = { ...Promise.withResolvers<unknown>(), method: request.method };
    this.#pending.set(id, pending);
    this.#connectPort().postMessage({ ...request, id });
    return pending.promise;
  }

  #connectPort(): chrome.runtime.Port {
    if (this.#port !== undefined) return this.#port;
    const port = this.openPort(NATIVE_HOST_NAME);
    this.#port = port;
    this.#hasAnswered = false;
    port.onMessage.addListener((message: unknown) => this.#answer(message));
    port.onDisconnect.addListener(() => this.#lose());
    return port;
  }

  #answer(message: unknown): void {
    this.#hasAnswered = true;
    const response = responseSchema.parse(message);
    const pending = this.#pending.get(response.id);
    this.#pending.delete(response.id);
    if (response.ok) pending?.resolve(response.value);
    else
      pending?.reject(new FeedbackError(response.error.code, response.error.message, { cause: response.error.detail }));
  }

  #lose(): void {
    const cause = chrome.runtime.lastError?.message;
    this.#port = undefined;
    for (const pending of this.#pending.values()) {
      pending.reject(this.#describeLoss(pending.method, cause));
    }
    this.#pending.clear();
  }

  #describeLoss(method: HostRequest["method"], cause: string | undefined): FeedbackError {
    if (!this.#hasAnswered && cause !== undefined && CRASH_REASONS.has(cause)) {
      return new FeedbackError(
        "unreachable",
        "The helper stopped as soon as it started. Choose Copy problem report in the menu above to pass on the details.",
        { cause },
      );
    }
    if (!this.#hasAnswered) {
      return new FeedbackError("helper-missing", "The helper is not set up on this computer.", { cause });
    }
    return method === "send"
      ? new FeedbackError(
          "delivery-unknown",
          "The helper stopped while sending. Check T3 Code before you send this again.",
          { cause },
        )
      : new FeedbackError("unreachable", "The helper stopped. Try again.", { cause });
  }
}
