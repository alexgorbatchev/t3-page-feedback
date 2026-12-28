import type { Meta, StoryObj } from "storybook-react-rsbuild";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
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

export const Menu: Story = {
  play: async ({ canvas }) => {
    const popup = within(document.body);
    await canvas.findByRole("button", { name: "Connect" });
    await userEvent.click(canvas.getByRole("button", { name: "Menu" }));
    const copyItem = await popup.findByRole("menuitem", { name: "Copy problem report" });
    await waitFor(() => expect(copyItem).toBeVisible());
    await expect(popup.queryByRole("menuitem", { name: "Disconnect" })).not.toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await userEvent.click(canvas.getByRole("button", { name: "Connect" }));
    await canvas.findByLabelText("What should change?");
    await userEvent.click(canvas.getByRole("button", { name: "Menu" }));
    await userEvent.click(await popup.findByRole("menuitem", { name: "Disconnect" }));
    await expect(await canvas.findByRole("heading", { name: "Connect to T3 Code" })).toBeVisible();
  },
};

export const Sending: Story = {
  play: async ({ canvas }) => {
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
