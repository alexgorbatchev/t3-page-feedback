import { DensityProvider, ThemeProvider } from "@alexgorbatchev/shadcn";
import { createRoot } from "react-dom/client";
import { VERSION } from "../../version";
import { FeedbackPanel } from "./components/FeedbackPanel";
import { PanelStore } from "./PanelStore";
import { HostClient } from "./services/HostClient";
import { PageClient } from "./services/PageClient";
import { SiteMemoryStore } from "./services/SiteMemoryStore";

const root = document.getElementById("root");
const tabId = Number(new URLSearchParams(location.search).get("tab"));
if (root === null || !Number.isInteger(tabId)) throw new Error("The panel was opened without a page.");

const store = new PanelStore({
  environment: { version: VERSION, browser: navigator.userAgent },
  host: new HostClient((name) => chrome.runtime.connectNative(name)),
  page: new PageClient(tabId),
  memory: new SiteMemoryStore(tabId),
});

window.addEventListener("error", (event) => store.recordError(event.error ?? event.message));
window.addEventListener("unhandledrejection", (event) => store.recordError(event.reason));

createRoot(root).render(
  <ThemeProvider defaultTheme="system">
    <DensityProvider density="comfortable" touchOnMobile>
      <FeedbackPanel store={store} />
    </DensityProvider>
  </ThemeProvider>,
);
