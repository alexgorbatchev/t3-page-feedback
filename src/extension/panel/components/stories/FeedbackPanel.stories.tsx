import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { PanelStore } from "../../PanelStore";
import { FeedbackPanel } from "../FeedbackPanel";
import { createServices } from "./helpers";

const onSend = fn();

const meta: Meta<typeof FeedbackPanel> = {
  component: FeedbackPanel,
  title: "t3-page-feedback/extension/panel/components/FeedbackPanel",
  render: () => <FeedbackPanel store={new PanelStore(createServices(onSend))} />,
};

export default meta;
type Story = StoryObj<typeof FeedbackPanel>;

const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Copy problem report" })).toBeEnabled();
    await userEvent.click(await canvas.findByRole("button", { name: "Connect" }));
    await userEvent.type(await canvas.findByLabelText("What should change?"), "#1 is too small");
    await expect(canvas.getByLabelText("Project")).toHaveValue("shop");
    await userEvent.click(canvas.getByRole("button", { name: "Select an element" }));
    await expect(await canvas.findByText("Check out")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Send" }));
    await expect(await canvas.findByRole("heading", { name: "Feedback sent" })).toBeVisible();
    await expect(onSend).toHaveBeenCalledOnce();
    await userEvent.click(canvas.getByRole("button", { name: "Send more feedback" }));
    await expect(await canvas.findByLabelText("Send to")).toHaveTextContent("Fix the cart total");
  },
};

export { Default as FeedbackPanel };
