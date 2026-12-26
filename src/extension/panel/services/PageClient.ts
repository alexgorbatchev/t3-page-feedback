import { FeedbackError } from "../../../protocol/FeedbackError";
import { PAGE_PORT_NAME } from "../../page/constants";
import { pageEventSchema } from "../../page/schemas";
import type { PageCommand, PageDetails } from "../../page/types";
import type { IPageListener, IPageService } from "../IPanelServices";

const PAGE_SCRIPT = "page.js";
const DATA_URL_PREFIX = "data:image/png;base64,";

/** Reaches the page in one tab, using the access Chrome grants when the toolbar button is pressed. */
export class PageClient implements IPageService {
  #port: chrome.runtime.Port | undefined;
  #listener: IPageListener | undefined;
  #details: PromiseWithResolvers<PageDetails> | undefined;

  constructor(private readonly tabId: number) {
    chrome.tabs.onUpdated.addListener((updatedTabId, change) => {
      if (updatedTabId === this.tabId && change.status === "complete") this.#listener?.onNavigated();
    });
  }

  listen(listener: IPageListener): void {
    this.#listener = listener;
  }

  async readDetails(): Promise<PageDetails> {
    const details = Promise.withResolvers<PageDetails>();
    this.#details = details;
    await this.#post({ type: "read-details" });
    return details.promise;
  }

  startPicking(): Promise<void> {
    return this.#post({ type: "start-picking" });
  }

  stopPicking(): Promise<void> {
    return this.#post({ type: "stop-picking" });
  }

  removeMarker(number: number): Promise<void> {
    return this.#post({ type: "remove-marker", number });
  }

  clearMarkers(): Promise<void> {
    return this.#post({ type: "clear-markers" });
  }

  async capture(): Promise<string> {
    const tab = await chrome.tabs.get(this.tabId);
    // Chrome captures whichever tab is in front, which must be the one the feedback is about.
    if (!tab.active) throw new FeedbackError("refused", "Switch back to the page to include its screenshot.");
    const image = await chrome.tabs.captureVisibleTab(tab.windowId, { format: "png" }).catch((error: unknown) => {
      throw new FeedbackError(
        "refused",
        "Chrome could not capture this page. Turn off the screenshot to send without it.",
        {
          cause: error,
        },
      );
    });
    return image.slice(DATA_URL_PREFIX.length);
  }

  async #post(command: PageCommand): Promise<void> {
    (await this.#connect()).postMessage(command);
  }

  async #connect(): Promise<chrome.runtime.Port> {
    if (this.#port !== undefined) return this.#port;
    await chrome.scripting
      .executeScript({ target: { tabId: this.tabId }, files: [PAGE_SCRIPT] })
      .catch((error: unknown) => {
        throw new FeedbackError(
          "page-blocked",
          "This page is not available yet. Press the T3 Page Feedback button in the toolbar while the page is open.",
          { cause: error },
        );
      });
    const port = chrome.tabs.connect(this.tabId, { name: PAGE_PORT_NAME });
    port.onMessage.addListener((message: unknown) => this.#receive(message));
    port.onDisconnect.addListener(() => {
      if (this.#port === port) this.#port = undefined;
      this.#details?.reject(new FeedbackError("unreachable", "The page changed before it could be read. Try again."));
      this.#details = undefined;
    });
    this.#port = port;
    return port;
  }

  #receive(message: unknown): void {
    const event = pageEventSchema.parse(message);
    switch (event.type) {
      case "details":
        this.#details?.resolve(event.details);
        this.#details = undefined;
        break;
      case "picked":
        this.#listener?.onPicked(event.element);
        break;
      case "picking-ended":
        this.#listener?.onPickingEnded();
        break;
    }
  }
}
