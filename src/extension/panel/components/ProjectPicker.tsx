import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@alexgorbatchev/shadcn";
import type { ReactElement } from "react";
import type { Project } from "../../../protocol/types";
import type { TextHandler } from "../../types";

export type ProjectPickerProps = {
  readonly id: string;
  readonly projects: readonly Project[];
  readonly projectId: string | null;
  readonly isDisabled: boolean;
  readonly onSelect: TextHandler;
};

export function ProjectPicker({ id, projects, projectId, isDisabled, onSelect }: ProjectPickerProps): ReactElement {
  return (
    <div data-testid="ProjectPicker">
      <Combobox<Project>
        items={projects}
        value={projects.find((project) => project.id === projectId) ?? null}
        disabled={isDisabled}
        itemToStringLabel={(project) => project.title}
        itemToStringValue={(project) => project.id}
        isItemEqualToValue={(project, value) => project.id === value.id}
        onValueChange={(project) => {
          if (project !== null) onSelect(project.id);
        }}
      >
        <ComboboxInput id={id} placeholder="Choose a project" />
        <ComboboxContent>
          <ComboboxEmpty>No project matches.</ComboboxEmpty>
          <ComboboxList>
            {(project: Project) => (
              <ComboboxItem key={project.id} value={project}>
                {project.title}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </div>
  );
}
