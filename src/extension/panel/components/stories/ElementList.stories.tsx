import type { Meta, StoryObj } from "storybook-react-rsbuild";
import { expect, fn, userEvent } from "storybook/test";
import { ElementList } from "../ElementList";
import { fixture_elements } from "./fixtures";

const meta: Meta<typeof ElementList> = {
  component: ElementList,
  title: "t3-page-feedback/extension/panel/components/ElementList",
  args: { elements: fixture_elements, isDisabled: false, onRemove: fn() },
};

export default meta;
type Story = StoryObj<typeof ElementList>;

const Default: Story = {
  play: async ({ args, canvas }) => {
    await expect(canvas.getByText("Check out")).toBeVisible();
    await expect(canvas.getByText("Green running shoes, side view")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Remove element 2" }));
    await expect(args.onRemove).toHaveBeenCalledWith(2);
  },
};

export { Default as ElementList };
