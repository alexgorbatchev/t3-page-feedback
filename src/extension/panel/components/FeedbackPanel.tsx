import { ActionsMenu, MenuGroup, MenuItem, PanelHeader } from "@alexgorbatchev/shadcn";
import { UnplugIcon } from "lucide-react";
import { useEffect, useSyncExternalStore, type ReactElement } from "react";
import iconUrl from "../../icons/icon.svg";
import type { PanelStore } from "../PanelStore";
import { CopyReportItem } from "./CopyReportItem";
import { FeedbackForm } from "./FeedbackForm";
import { SentMessage } from "./SentMessage";
import { SetupMessage } from "./SetupMessage";

export type FeedbackPanelProps = {
  readonly store: PanelStore;
};

export function FeedbackPanel({ store }: FeedbackPanelProps): ReactElement {
  const state = useSyncExternalStore(store.subscribe, store.getState);
  const { phase } = state;
  useEffect(() => {
    void store.open();
  }, [store]);
  return (
    <main data-testid="FeedbackPanel">
      <div className="px-4 pt-4">
        <PanelHeader
          title={
            <span className="flex items-center gap-2">
              <img src={iconUrl} alt="" className="size-5" />
              T3 Code
            </span>
          }
          actions={
            <ActionsMenu
              label="Menu"
              items={
                <MenuGroup>
                  <CopyReportItem readReport={store.describeProblem} />
                  {phase === "ready" && (
                    <MenuItem onClick={store.disconnect}>
                      <UnplugIcon aria-hidden />
                      Disconnect
                    </MenuItem>
                  )}
                </MenuGroup>
              }
            />
          }
        />
      </div>
      {phase === "ready" || phase === "sending" ? (
        <FeedbackForm
          state={state}
          onCommentChange={store.setComment}
          onTogglePicking={store.togglePicking}
          onRemoveElement={store.removeElement}
          onScreenshotChange={store.setHasScreenshot}
          onProjectSelect={store.selectProject}
          onDestinationSelect={store.selectDestination}
          onModelSelect={store.selectModel}
          onSend={store.send}
        />
      ) : phase === "sent" ? (
        <SentMessage url={state.sent?.url ?? null} onStartAnother={store.startAnother} />
      ) : (
        <SetupMessage phase={phase} problem={state.problem} onConnect={store.connect} onRetry={store.open} />
      )}
    </main>
  );
}
