import {
  Button,
  ErrorAlert,
  Field,
  FieldDescription,
  FieldLabel,
  OptionSelect,
  Stack,
  Switch,
  Textarea,
  type OptionSelectOption,
} from "@alexgorbatchev/shadcn";
import { MousePointerClickIcon, SendIcon } from "lucide-react";
import { useEffect, useId, useRef, type ReactElement } from "react";
import type { Destination } from "../../feedback/types";
import type { ActionHandler, NumberHandler, TextHandler } from "../../types";
import type { PanelState } from "../types";
import { ElementList } from "./ElementList";
import { OptionPicker } from "./OptionPicker";

type FlagHandler = (value: boolean) => void;
type DestinationHandler = (destination: Destination) => void;

export type FeedbackFormProps = {
  readonly state: PanelState;
  readonly onCommentChange: TextHandler;
  readonly onTogglePicking: ActionHandler;
  readonly onRemoveElement: NumberHandler;
  readonly onScreenshotChange: FlagHandler;
  readonly onProjectSelect: TextHandler;
  readonly onDestinationSelect: DestinationHandler;
  readonly onModelSelect: TextHandler;
  readonly onSend: ActionHandler;
};

/** T3 Code generates thread IDs as UUIDs, so this cannot be mistaken for one. */
const NEW_THREAD_VALUE = "new";

const FINDING_THREADS = "Finding open threads";
const FINDING_MODELS = "Finding models";

function explainSendBlock(state: PanelState): string | undefined {
  if (state.comment.trim() === "") return "Describe the problem first";
  if (state.projectId === null) return "Choose a project first";
  if (state.threads === null) return FINDING_THREADS;
  if (state.destination.kind === "thread" || state.modelId !== null) return undefined;
  return state.models === null ? FINDING_MODELS : "Choose a model first";
}

function describeModel({ models, modelId }: PanelState): string | undefined {
  if (models === null) return FINDING_MODELS;
  if (modelId === null) return "No model is set for this project in T3 Code, so choose one.";
  const isFromThread =
    modelId === models.suggestedId &&
    models.choices.some((choice) => choice.id === modelId && choice.selection !== null);
  return isFromThread ? "Same model and settings as this project's latest thread." : undefined;
}

export function FeedbackForm({
  state,
  onCommentChange,
  onTogglePicking,
  onRemoveElement,
  onScreenshotChange,
  onProjectSelect,
  onDestinationSelect,
  onModelSelect,
  onSend,
}: FeedbackFormProps): ReactElement {
  const id = useId();
  const actionsRef = useRef<HTMLDivElement>(null);
  const { problem } = state;
  useEffect(() => {
    // The message can push the Send button it talks about out of sight.
    if (problem !== null) actionsRef.current?.scrollIntoView({ block: "nearest" });
  }, [problem]);
  const isSending = state.phase === "sending";
  const { destination, threads, models } = state;
  const modelHelp = describeModel(state);
  const destinations: OptionSelectOption[] = [
    { value: NEW_THREAD_VALUE, label: "New thread" },
    ...(threads ?? []).map((thread) => ({ value: thread.id, label: thread.title })),
  ];
  return (
    <form
      data-testid="FeedbackForm"
      className="p-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSend();
      }}
    >
      <Stack gap="field">
        <Field>
          <FieldLabel htmlFor={`${id}-comment`}>What should change?</FieldLabel>
          <Textarea
            id={`${id}-comment`}
            bounded
            autoFocus
            value={state.comment}
            disabled={isSending}
            placeholder="Refer to selected elements as #1, #2"
            onChange={(event) => onCommentChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey)) return;
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }}
          />
        </Field>
        <Stack gap="control">
          <Button type="button" variant="outline" fullWidth disabled={isSending} onClick={onTogglePicking}>
            <MousePointerClickIcon aria-hidden data-icon="inline-start" />
            {state.isPicking ? "Cancel selection" : "Select an element"}
          </Button>
          {state.elements.length > 0 && (
            <ElementList elements={state.elements} isDisabled={isSending} onRemove={onRemoveElement} />
          )}
        </Stack>
        <Field orientation="horizontal">
          <Switch
            id={`${id}-screenshot`}
            checked={state.hasScreenshot}
            disabled={isSending}
            onCheckedChange={onScreenshotChange}
          />
          <FieldLabel htmlFor={`${id}-screenshot`}>Attach a screenshot of the page</FieldLabel>
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-project`}>Project</FieldLabel>
          <OptionPicker
            id={`${id}-project`}
            options={state.projects}
            selectedId={state.projectId}
            placeholder="Choose a project"
            emptyText="No project matches."
            isDisabled={isSending}
            onSelect={onProjectSelect}
          />
        </Field>
        {state.projectId !== null && (
          <Field>
            <FieldLabel htmlFor={`${id}-destination`}>Send to</FieldLabel>
            <OptionSelect
              id={`${id}-destination`}
              width="full"
              options={destinations}
              value={destination.kind === "thread" ? destination.threadId : NEW_THREAD_VALUE}
              disabled={isSending || threads === null}
              aria-describedby={`${id}-destination-help`}
              onValueChange={(value) =>
                onDestinationSelect(value === NEW_THREAD_VALUE ? { kind: "new" } : { kind: "thread", threadId: value })
              }
            />
            <FieldDescription id={`${id}-destination-help`}>
              {threads === null
                ? FINDING_THREADS
                : destination.kind === "thread"
                  ? "The thread keeps its own model. If it is busy, it gets your feedback when it is ready."
                  : "Starts working as soon as you send."}
            </FieldDescription>
          </Field>
        )}
        {state.projectId !== null && destination.kind === "new" && (
          <Field>
            <FieldLabel htmlFor={`${id}-model`}>Model</FieldLabel>
            <OptionPicker
              id={`${id}-model`}
              options={models?.choices ?? []}
              selectedId={state.modelId}
              placeholder="Choose a model"
              emptyText="No model matches."
              isDisabled={isSending || models === null}
              describedBy={modelHelp && `${id}-model-help`}
              onSelect={onModelSelect}
            />
            {modelHelp && <FieldDescription id={`${id}-model-help`}>{modelHelp}</FieldDescription>}
          </Field>
        )}
        <div ref={actionsRef}>
          <Stack gap="field">
            {problem !== null && <ErrorAlert title="That did not work">{problem}</ErrorAlert>}
            <Button type="submit" fullWidth loading={isSending} disabledReason={explainSendBlock(state)}>
              <SendIcon aria-hidden data-icon="inline-start" />
              Send
            </Button>
          </Stack>
        </div>
      </Stack>
    </form>
  );
}
