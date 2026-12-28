import { ActionsMenu, MenuGroup } from "@alexgorbatchev/shadcn";
import type { Meta, StoryObj } from "storybook-react-rsbuild";
import { expect, spyOn, userEvent, within } from "storybook/test";
import { CopyReportItem } from "../CopyReportItem";

const meta: Meta<typeof CopyReportItem> = {
  component: CopyReportItem,
  title: "t3-page-feedback/extension/panel/components/CopyReportItem",
  args: { readReport: () => "What happened" },
  render: (args) => (
    <ActionsMenu
      label="Menu"
      items={
        <MenuGroup>
          <CopyReportItem {...args} />
        </MenuGroup>
      }
    />
  ),
};

export default meta;
type Story = StoryObj<typeof CopyReportItem>;

const Default: Story = {
  play: async ({ canvas }) => {
    const writeText = spyOn(navigator.clipboard, "writeText");
    writeText.mockRejectedValueOnce(new Error("Denied")).mockResolvedValueOnce();
    const popup = within(document.body);
    await userEvent.click(canvas.getByRole("button", { name: "Menu" }));
    await userEvent.click(await popup.findByRole("menuitem", { name: "Copy problem report" }));
    await userEvent.click(await popup.findByRole("menuitem", { name: "Could not be copied" }));
    await expect(await popup.findByRole("menuitem", { name: "Copied to clipboard" })).toBeVisible();
    await expect(writeText).toHaveBeenLastCalledWith("What happened");
  },
};

export { Default as CopyReportItem };
