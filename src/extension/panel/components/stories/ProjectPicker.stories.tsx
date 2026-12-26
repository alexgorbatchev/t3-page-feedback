import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { ProjectPicker } from "../ProjectPicker";
import { fixture_projects } from "./fixtures";

const meta: Meta<typeof ProjectPicker> = {
  component: ProjectPicker,
  title: "t3-page-feedback/extension/panel/components/ProjectPicker",
  args: { id: "project", projects: fixture_projects, projectId: null, isDisabled: false, onSelect: fn() },
};

export default meta;
type Story = StoryObj<typeof ProjectPicker>;

const Default: Story = {
  play: async ({ args, canvas }) => {
    await userEvent.type(canvas.getByRole("combobox"), "adm");
    const popup = within(document.body);
    await userEvent.click(await popup.findByRole("option", { name: "admin" }));
    await expect(args.onSelect).toHaveBeenCalledWith("project-admin");
  },
};

export { Default as ProjectPicker };
