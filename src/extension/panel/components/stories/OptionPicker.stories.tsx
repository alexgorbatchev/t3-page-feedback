import type { Meta, StoryObj } from "storybook-react-rsbuild";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { OptionPicker } from "../OptionPicker";
import { fixture_projects } from "./fixtures";

const meta: Meta<typeof OptionPicker> = {
  component: OptionPicker,
  title: "t3-page-feedback/extension/panel/components/OptionPicker",
  args: {
    id: "project",
    options: fixture_projects,
    selectedId: null,
    placeholder: "Choose a project",
    emptyText: "No project matches.",
    isDisabled: false,
    onSelect: fn(),
  },
};

export default meta;
type Story = StoryObj<typeof OptionPicker>;

const Default: Story = {
  play: async ({ args, canvas }) => {
    await userEvent.type(canvas.getByRole("combobox"), "adm");
    const popup = within(document.body);
    await userEvent.click(await popup.findByRole("option", { name: "admin" }));
    await expect(args.onSelect).toHaveBeenCalledWith("project-admin");
    await userEvent.type(canvas.getByRole("combobox"), "zzz");
    const emptyText = await popup.findByText("No project matches.");
    await waitFor(() => expect(emptyText).toBeVisible());
  },
};

export { Default as OptionPicker };
