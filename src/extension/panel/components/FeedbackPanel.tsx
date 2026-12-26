import { Button, CopyButton, PanelHeader } from "@alexgorbatchev/shadcn";
import { useEffect, useSyncExternalStore, type ReactElement } from "react";
import type { PanelStore } from "../PanelStore";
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
          title="Page feedback"
          actions={
            phase === "ready" && (
              <Button variant="outline" size="sm" onClick={store.disconnect}>
                Disconnect
              </Button>
            )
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
      <footer className="flex justify-center px-4 pb-4">
        <CopyButton
          variant="ghost"
          size="sm"
          value={store.describeProblem}
          label="Copy problem report"
          copiedLabel="Problem report copied"
        />
      </footer>
    </main>
  );
}
