import type { ActionHandler } from "../types";
import { PagePicker } from "./PagePicker";
import { paintBackground } from "./paintBackground";
import { readPageDetails } from "./readPageDetails";
import type { PageCommand, PageEvent } from "./types";

/** Serves one open panel. Closing the panel removes everything added to the page. */
export function connectPage(port: chrome.runtime.Port): void {
  const post = (event: PageEvent): void => port.postMessage(event);
  const picker = new PagePicker(
    document,
    (element) => post({ type: "picked", element }),
    () => post({ type: "picking-ended" }),
  );
  let finishCapture: ActionHandler = () => undefined;
  port.onDisconnect.addListener(() => {
    finishCapture();
    picker.destroy();
  });
  port.onMessage.addListener((command: PageCommand) => {
    switch (command.type) {
      case "read-details":
        post({ type: "details", details: readPageDetails(document) });
        break;
      case "prepare-capture":
        finishCapture = paintBackground(document);
        // The first frame is only about to be painted; by the second one it has been.
        requestAnimationFrame(() => requestAnimationFrame(() => post({ type: "capture-ready" })));
        break;
      case "finish-capture":
        finishCapture();
        break;
      case "start-picking":
        picker.start();
        break;
      case "stop-picking":
        picker.stop();
        break;
      case "remove-marker":
        picker.remove(command.number);
        break;
      case "clear-markers":
        picker.clear();
        break;
    }
  });
}
