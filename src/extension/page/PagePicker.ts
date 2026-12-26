import { describeElement } from "./describeElement";
import type { ActionHandler } from "../types";
import type { PageElement } from "./types";

type PickHandler = (element: PageElement) => void;
type Marker = { readonly element: Element; readonly box: HTMLElement };

const ACCENT = "#d6249f";
const STYLES = `
  :host { all: initial; position: fixed; inset: 0; width: 100vw; height: 100vh; margin: 0; padding: 0; border: 0;
    background: transparent; pointer-events: none; overflow: hidden; z-index: 2147483647; }
  .box { position: fixed; box-sizing: border-box; border: 2px solid ${ACCENT}; }
  .hover { background: color-mix(in srgb, ${ACCENT} 12%, transparent); }
  .number { position: absolute; bottom: 100%; left: -2px; min-width: 20px; height: 20px; padding: 0 5px;
    box-sizing: border-box; background: ${ACCENT}; color: white; text-align: center;
    font: 700 12px/20px ui-monospace, monospace; }
  .at-top .number { top: -2px; bottom: auto; }
`;
/** Swallowed while picking, so choosing a button never presses it. */
const BLOCKED_EVENTS = ["pointerdown", "pointerup", "mousedown", "mouseup", "touchstart", "touchend", "dblclick"];

const LABEL_HEIGHT = 20;
/** Keeps the outline off the element's own text. */
const OUTLINE_GAP = 4;

function place(box: HTMLElement, element: Element): void {
  const { left, top, width, height } = element.getBoundingClientRect();
  // The number sits above the element so it covers none of it, unless that would be off the screen.
  box.classList.toggle("at-top", top - OUTLINE_GAP < LABEL_HEIGHT);
  Object.assign(box.style, {
    left: `${left - OUTLINE_GAP}px`,
    top: `${top - OUTLINE_GAP}px`,
    width: `${width + OUTLINE_GAP * 2}px`,
    height: `${height + OUTLINE_GAP * 2}px`,
    display: element.isConnected && width > 0 && height > 0 ? "block" : "none",
  });
}

/** Lets a person choose elements on the page and keeps a numbered marker on each. */
export class PagePicker {
  readonly #host: HTMLElement;
  readonly #layer: ShadowRoot;
  readonly #hover: HTMLElement;
  readonly #markers = new Map<number, Marker>();
  #picking: AbortController | undefined;
  #tracking: AbortController | undefined;

  constructor(
    private readonly page: Document,
    private readonly onPick: PickHandler,
    private readonly onEnd: ActionHandler,
  ) {
    this.#host = page.createElement("div");
    // The top layer keeps markers above the page's own dialogs.
    this.#host.popover = "manual";
    this.#layer = this.#host.attachShadow({ mode: "closed" });
    const styles = page.createElement("style");
    styles.textContent = STYLES;
    this.#hover = page.createElement("div");
    this.#hover.className = "box hover";
    this.#hover.style.display = "none";
    this.#layer.append(styles, this.#hover);
  }

  start(): void {
    this.stop();
    this.#show();
    const picking = new AbortController();
    this.#picking = picking;
    const options = { capture: true, passive: false, signal: picking.signal };
    window.addEventListener("pointermove", (event) => this.#outline(event), options);
    window.addEventListener("click", (event) => this.#pick(event), options);
    window.addEventListener(
      "keydown",
      (event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopImmediatePropagation();
        this.stop();
        this.onEnd();
      },
      options,
    );
    for (const type of BLOCKED_EVENTS) {
      window.addEventListener(
        type,
        (event) => {
          event.preventDefault();
          event.stopImmediatePropagation();
        },
        options,
      );
    }
  }

  stop(): void {
    this.#picking?.abort();
    this.#picking = undefined;
    this.#hover.style.display = "none";
    this.#hideWhenUnused();
  }

  remove(number: number): void {
    this.#markers.get(number)?.box.remove();
    this.#markers.delete(number);
    this.#hideWhenUnused();
  }

  clear(): void {
    for (const number of this.#markers.keys()) this.remove(number);
  }

  /** Leaves the page as it was. */
  destroy(): void {
    this.stop();
    this.clear();
  }

  #outline(event: Event): void {
    const element = this.#targetOf(event);
    if (element !== null) place(this.#hover, element);
  }

  #pick(event: Event): void {
    event.preventDefault();
    event.stopImmediatePropagation();
    const element = this.#targetOf(event);
    if (element === null) return;
    const number = Math.max(0, ...this.#markers.keys()) + 1;
    const description = describeElement(element, number);
    this.#mark(element, number);
    this.stop();
    this.onPick(description);
    this.onEnd();
  }

  #mark(element: Element, number: number): void {
    const box = this.page.createElement("div");
    box.className = "box";
    const label = this.page.createElement("span");
    label.className = "number";
    label.textContent = String(number);
    box.append(label);
    this.#layer.append(box);
    this.#markers.set(number, { element, box });
    place(box, element);
  }

  #targetOf(event: Event): Element | null {
    const target = event.composedPath()[0];
    return target instanceof Element ? target : null;
  }

  #show(): void {
    if (!this.#host.isConnected) this.page.documentElement.append(this.#host);
    // Showing it again moves it above a dialog opened since the last time.
    if (this.#host.matches(":popover-open")) this.#host.hidePopover();
    this.#host.showPopover();
    if (this.#tracking !== undefined) return;
    const tracking = new AbortController();
    this.#tracking = tracking;
    const update = (): void => {
      for (const { box, element } of this.#markers.values()) place(box, element);
    };
    window.addEventListener("scroll", update, { capture: true, passive: true, signal: tracking.signal });
    window.addEventListener("resize", update, { signal: tracking.signal });
  }

  #hideWhenUnused(): void {
    if (this.#picking !== undefined || this.#markers.size > 0) return;
    this.#tracking?.abort();
    this.#tracking = undefined;
    this.#host.remove();
  }
}
