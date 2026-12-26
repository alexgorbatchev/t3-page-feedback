import { createSelector } from "./createSelector";
import type { PageElement } from "./types";

const MAX_TEXT_LENGTH = 300;
const MAX_LABEL_LENGTH = 120;

function shorten(value: string, maxLength: number): string {
  const text = value.replaceAll(/\s+/g, " ").trim();
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
}

function readLabel(element: Element): string | null {
  const labelledBy = (element.getAttribute("aria-labelledby") ?? "")
    .split(/\s+/)
    .map((id) => element.ownerDocument.getElementById(id)?.textContent ?? "")
    .join(" ")
    .trim();
  const label =
    labelledBy ||
    element.getAttribute("aria-label") ||
    element.getAttribute("alt") ||
    element.getAttribute("title") ||
    element.getAttribute("placeholder");
  return label === null || label === "" ? null : shorten(label, MAX_LABEL_LENGTH);
}

/** Text as it is shown, which leaves out scripts, styles and hidden parts. */
function readText(element: Element): string {
  return element instanceof HTMLElement ? element.innerText : (element.textContent ?? "");
}

/** Describes an element. When it is a field, what a person typed into it is left out. */
export function describeElement(element: Element, number: number): PageElement {
  const { x, y, width, height } = element.getBoundingClientRect();
  const isEditable =
    element instanceof HTMLTextAreaElement || (element instanceof HTMLElement && element.isContentEditable);
  return {
    number,
    selector: createSelector(element),
    tag: element.localName,
    role: element.getAttribute("role"),
    label: readLabel(element),
    text: isEditable ? "" : shorten(readText(element), MAX_TEXT_LENGTH),
    bounds: { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) },
  };
}
