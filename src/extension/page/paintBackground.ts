import type { ActionHandler } from "../types";

const TRANSPARENT = "rgba(0, 0, 0, 0)";

function isBare(element: Element): boolean {
  const { backgroundColor, backgroundImage } = getComputedStyle(element);
  return backgroundColor === TRANSPARENT && backgroundImage === "none";
}

/**
 * Paints the default background of a page that sets none, and returns how to undo it. Vivaldi captures such a page on
 * black, which hides its text. It must not stay: a root background stops the body's from covering the window.
 */
export function paintBackground(page: Document): ActionHandler {
  const { body, documentElement: root } = page;
  if (!isBare(root) || !isBare(body)) return () => undefined;
  const value = root.style.getPropertyValue("background-color");
  const priority = root.style.getPropertyPriority("background-color");
  root.style.setProperty("background-color", "Canvas", "important");
  return () => root.style.setProperty("background-color", value, priority);
}
