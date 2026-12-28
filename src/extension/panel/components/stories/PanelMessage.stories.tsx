import type { Meta, StoryObj } from "storybook-react-rsbuild";
import { expect } from "storybook/test";
import { PanelMessage } from "../PanelMessage";

const meta: Meta<typeof PanelMessage> = {
  component: PanelMessage,
  title: "t3-page-feedback/extension/panel/components/PanelMessage",
  args: { title: "Reading the page", description: "This takes a second.", children: "One moment" },
};

export default meta;
type Story = StoryObj<typeof PanelMessage>;

const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "Reading the page" })).toBeVisible();
    await expect(canvas.getByText("This takes a second.")).toBeVisible();
    await expect(canvas.getByText("One moment")).toBeVisible();
  },
};

export { Default as PanelMessage };
