import { Button, ButtonLink, Stack } from "@alexgorbatchev/shadcn";
import type { ReactElement } from "react";
import type { ActionHandler } from "../../types";
import { PanelMessage } from "./PanelMessage";

export type SentMessageProps = {
  readonly url: string | null;
  readonly onStartAnother: ActionHandler;
};

export function SentMessage({ url, onStartAnother }: SentMessageProps): ReactElement {
  return (
    <div data-testid="SentMessage" className="p-4">
      <PanelMessage
        title="Feedback sent"
        description="Your next feedback on this site goes to the same thread while it is open."
      >
        <Stack gap="control" align="center">
          {url !== null && (
            <ButtonLink href={url} target="_blank" rel="noreferrer">
              Open thread
            </ButtonLink>
          )}
          <Button variant="outline" onClick={onStartAnother}>
            Send more feedback
          </Button>
        </Stack>
      </PanelMessage>
    </div>
  );
}
