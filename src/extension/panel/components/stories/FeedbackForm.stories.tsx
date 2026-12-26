import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { FeedbackForm } from "../FeedbackForm";
import { fixture_elements, fixture_readyState } from "./fixtures";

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

export const LoadingThreads: Story = {
  args: { state: { ...fixture_readyState, threads: null } },
  play: async ({ canvas }) => {
    await expect(canvas.getByLabelText("Send to")).toBeDisabled();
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
