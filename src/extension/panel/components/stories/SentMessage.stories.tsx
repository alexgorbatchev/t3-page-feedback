import type { Meta, StoryObj } from "storybook-react-rsbuild";
import { expect, fn, userEvent } from "storybook/test";
import { SentMessage } from "../SentMessage";

const meta: Meta<typeof SentMessage> = {
  component: SentMessage,
  title: "t3-page-feedback/extension/panel/components/SentMessage",
  args: { url: "https://app.t3.codes/threads/environment/thread", onStartAnother: fn() },
};

export default meta;
type Story = StoryObj<typeof SentMessage>;

export const WithLink: Story = {
  play: async ({ args, canvas }) => {
    await expect(canvas.getByRole("link", { name: "Open thread" })).toHaveAttribute(
      "href",
      "https://app.t3.codes/threads/environment/thread",
    );
    await userEvent.click(canvas.getByRole("button", { name: "Send more feedback" }));
    await expect(args.onStartAnother).toHaveBeenCalledOnce();
  },
};

export const WithoutLink: Story = {
  args: { url: null },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "Feedback sent" })).toBeVisible();
    await expect(canvas.queryByRole("link")).not.toBeInTheDocument();
  },
};
