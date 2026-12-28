import type { Meta, StoryObj } from "storybook-react-rsbuild";
import { expect, fn, userEvent } from "storybook/test";
import { SetupMessage } from "../SetupMessage";

const meta: Meta<typeof SetupMessage> = {
  component: SetupMessage,
  title: "t3-page-feedback/extension/panel/components/SetupMessage",
  args: { phase: "loading", problem: null, onConnect: fn(), onRetry: fn() },
};

export default meta;
type Story = StoryObj<typeof SetupMessage>;

export const Loading: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "Reading the page" })).toBeVisible();
  },
};

export const Blocked: Story = {
  args: { phase: "blocked", problem: "T3 Code did not answer. Check that it is running." },
  play: async ({ args, canvas }) => {
    await expect(canvas.getByText("T3 Code did not answer. Check that it is running.")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Try again" }));
    await expect(args.onRetry).toHaveBeenCalledOnce();
  },
};

export const HelperMissing: Story = {
  args: { phase: "helper-missing" },
  play: async ({ args, canvas }) => {
    await expect(canvas.getByText("./t3-page-feedback install")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Check again" }));
    await expect(args.onRetry).toHaveBeenCalledOnce();
  },
};

export const Disconnected: Story = {
  args: { phase: "disconnected" },
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Connect" }));
    await expect(args.onConnect).toHaveBeenCalledOnce();
  },
};

export const Connecting: Story = {
  args: { phase: "connecting" },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Waiting for your approval in T3 Code")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Connect" })).toHaveAttribute("aria-busy", "true");
  },
};

export const ConnectionRefused: Story = {
  args: { phase: "disconnected", problem: "Access to T3 Code was not approved." },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Access to T3 Code was not approved.")).toBeVisible();
  },
};
