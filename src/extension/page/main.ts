import { connectPage } from "./connectPage";
import { PAGE_PORT_NAME } from "./constants";

declare global {
  var isT3PageFeedbackReady: boolean | undefined;
}

// The panel injects this script each time it opens, and one listener is enough.
if (globalThis.isT3PageFeedbackReady !== true) {
  globalThis.isT3PageFeedbackReady = true;
  chrome.runtime.onConnect.addListener((port) => {
    if (port.name === PAGE_PORT_NAME) connectPage(port);
  });
}
