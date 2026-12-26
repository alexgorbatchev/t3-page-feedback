import { Button, CopyButton, ErrorAlert, Spinner, Stack, Text } from "@alexgorbatchev/shadcn";
import type { ReactElement } from "react";
import type { ActionHandler } from "../../types";
import type { PanelPhase } from "../types";
import { PanelMessage } from "./PanelMessage";

export type SetupMessageProps = {
  readonly phase: Extract<PanelPhase, "loading" | "blocked" | "helper-missing" | "disconnected" | "connecting">;
  readonly problem: string | null;
  readonly onConnect: ActionHandler;
  readonly onRetry: ActionHandler;
};

const INSTALL_COMMAND = "./t3-page-feedback install";

export function SetupMessage({ phase, problem, onConnect, onRetry }: SetupMessageProps): ReactElement {
  return (
    <div data-testid="SetupMessage" className="p-4">
      {phase === "loading" && (
        <PanelMessage title="Reading the page">
          <Spinner />
        </PanelMessage>
      )}
      {phase === "blocked" && (
        <ErrorAlert title="Could not get started" onRetry={onRetry}>
          {problem}
        </ErrorAlert>
      )}
      {phase === "helper-missing" && (
        <PanelMessage
          title="Set up the helper"
          description="A small program on this computer passes your feedback to T3 Code. Run this command in the folder you unpacked."
        >
          <Stack gap="field" align="center">
            <div className="flex items-center gap-2">
              <code>{INSTALL_COMMAND}</code>
              <CopyButton size="icon-sm" value={INSTALL_COMMAND} label="Copy command" />
            </div>
            <Button onClick={onRetry}>Check again</Button>
          </Stack>
        </PanelMessage>
      )}
      {(phase === "disconnected" || phase === "connecting") && (
        <PanelMessage
          title="Connect to T3 Code"
          description="T3 Code opens in a new tab and asks you to approve access. Allow this extension, T3 Page Feedback, to start and message threads."
        >
          <Stack gap="control" align="center">
            <Button loading={phase === "connecting"} onClick={onConnect}>
              Connect
            </Button>
            {phase === "connecting" && <Text tone="muted">Waiting for your approval in T3 Code</Text>}
            {problem !== null && <ErrorAlert title="Not connected">{problem}</ErrorAlert>}
          </Stack>
        </PanelMessage>
      )}
    </div>
  );
}
