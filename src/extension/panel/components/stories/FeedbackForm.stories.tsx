import type { Meta, StoryObj } from "storybook-react-rsbuild";
import { expect, fn, userEvent, within } from "storybook/test";
import { FeedbackForm } from "../FeedbackForm";
import { fixture_elements, fixture_models, fixture_readyState } from "./fixtures";

const meta: Meta<typeof FeedbackForm> = {
  component: FeedbackForm,
  title: "t3-page-feedback/extension/panel/components/FeedbackForm",
  args: {
    state: fixture_readyState,
    onCommentChange: fn(),
    onTogglePicking: fn(),
    onRemoveElement: fn(),
    onScreenshotChange: fn(),
    onProjectSelect: fn(),
    onDestinationSelect: fn(),
    onModelSelect: fn(),
    onSend: fn(),
  },
};

export default meta;
type Story = StoryObj<typeof FeedbackForm>;

export const Empty: Story = {
  play: async ({ args, canvas }) => {
    await expect(canvas.getByLabelText("What should change?")).toHaveFocus();
    await userEvent.click(canvas.getByRole("button", { name: "Send" }));
    await expect(args.onSend).not.toHaveBeenCalled();
    await userEvent.click(canvas.getByRole("switch", { name: "Attach a screenshot of the page" }));
    await expect(args.onScreenshotChange).toHaveBeenCalled();
  },
};

export const ReadyToSend: Story = {
  args: { state: { ...fixture_readyState, comment: "#1 should stay visible", elements: fixture_elements } },
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByLabelText("Send to"));
    await userEvent.click(await within(document.body).findByRole("option", { name: "Rebuild search" }));
    await expect(args.onDestinationSelect).toHaveBeenCalledWith({ kind: "thread", threadId: "thread-search" });
    await userEvent.type(canvas.getByLabelText("What should change?"), "{Control>}{Enter}{/Control}");
    await expect(args.onSend).toHaveBeenCalledOnce();
  },
};

export const Picking: Story = {
  args: { state: { ...fixture_readyState, isPicking: true } },
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Cancel selection" }));
    await expect(args.onTogglePicking).toHaveBeenCalledOnce();
  },
};

export const NoProject: Story = {
  args: { state: { ...fixture_readyState, projectId: null, threads: null, comment: "Too small" } },
  play: async ({ canvas }) => {
    await expect(canvas.queryByLabelText("Send to")).not.toBeInTheDocument();
    await expect(canvas.getByLabelText("Project")).toHaveValue("");
  },
};

export const Loading: Story = {
  args: { state: { ...fixture_readyState, threads: null, models: null, modelId: null } },
  play: async ({ canvas }) => {
    await expect(canvas.getByLabelText("Send to")).toBeDisabled();
    await expect(canvas.getByLabelText("Model")).toBeDisabled();
  },
};

export const NewThread: Story = {
  args: { state: { ...fixture_readyState, comment: "Too small" } },
  play: async ({ args, canvas }) => {
    await expect(canvas.getByLabelText("Model")).toHaveValue("Claude Opus · Claude (work)");
    await expect(canvas.getByLabelText("Model")).toHaveAccessibleDescription(/latest thread/);
    await userEvent.click(canvas.getByLabelText("Model"));
    await userEvent.click(await within(document.body).findByRole("option", { name: /Claude \(personal\)/ }));
    await expect(args.onModelSelect).toHaveBeenCalledWith("claude/opus");
  },
};

export const ProjectDefaultModel: Story = {
  args: {
    state: {
      ...fixture_readyState,
      models: {
        choices: [{ id: "default", title: "Project default", detail: "Claude Opus", selection: null }],
        suggestedId: "default",
      },
      modelId: "default",
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByLabelText("Model")).toHaveValue("Project default · Claude Opus");
    await expect(canvas.getByLabelText("Model")).not.toHaveAccessibleDescription();
  },
};

export const NoSuggestedModel: Story = {
  args: {
    state: {
      ...fixture_readyState,
      comment: "Too small",
      models: { ...fixture_models, suggestedId: null },
      modelId: null,
    },
  },
  play: async ({ args, canvas }) => {
    await expect(canvas.getByLabelText("Model")).toHaveValue("");
    await userEvent.click(canvas.getByRole("button", { name: "Send" }));
    await expect(args.onSend).not.toHaveBeenCalled();
  },
};

export const ExistingThread: Story = {
  args: { state: { ...fixture_readyState, destination: { kind: "thread", threadId: "thread-cart" } } },
  play: async ({ canvas }) => {
    await expect(canvas.queryByLabelText("Model")).not.toBeInTheDocument();
  },
};

export const ThreadClosed: Story = {
  args: {
    state: {
      ...fixture_readyState,
      comment: "The total is wrong",
      problem: "That thread is no longer open. Choose where to send this instead.",
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("alert")).toHaveTextContent("That thread is no longer open.");
    await expect(canvas.getByLabelText("Send to")).toHaveTextContent("New thread");
  },
};

export const Sending: Story = {
  args: { state: { ...fixture_readyState, phase: "sending", comment: "The total is wrong" } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Send" })).toHaveAttribute("aria-busy", "true");
    await expect(canvas.getByLabelText("What should change?")).toBeDisabled();
  },
};
