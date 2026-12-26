import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@alexgorbatchev/shadcn";
import type { ReactElement } from "react";
import type { TextHandler } from "../../types";

type PickerOption = {
  readonly id: string;
  readonly title: string;
  /** Tells apart options with the same title. */
  readonly detail?: string;
};

export type OptionPickerProps = {
  readonly id: string;
  readonly options: readonly PickerOption[];
  readonly selectedId: string | null;
  readonly placeholder: string;
  readonly emptyText: string;
  readonly isDisabled: boolean;
  readonly describedBy?: string;
  readonly onSelect: TextHandler;
};

function describe({ title, detail }: PickerOption): string {
  return detail === undefined ? title : `${title} · ${detail}`;
}

/** A list that is searched by typing. */
export function OptionPicker({
  id,
  options,
  selectedId,
  placeholder,
  emptyText,
  isDisabled,
  describedBy,
  onSelect,
}: OptionPickerProps): ReactElement {
  return (
    <div data-testid="OptionPicker">
      <Combobox<PickerOption>
        items={options}
        value={options.find((option) => option.id === selectedId) ?? null}
        disabled={isDisabled}
        itemToStringLabel={describe}
        itemToStringValue={(option) => option.id}
        isItemEqualToValue={(option, value) => option.id === value.id}
        onValueChange={(option) => {
          if (option !== null) onSelect(option.id);
        }}
      >
        <ComboboxInput id={id} placeholder={placeholder} aria-describedby={describedBy} />
        <ComboboxContent>
          <ComboboxEmpty>{emptyText}</ComboboxEmpty>
          <ComboboxList>
            {(option: PickerOption) => (
              <ComboboxItem key={option.id} value={option}>
                <span className="flex min-w-0 flex-col">
                  <span>{option.title}</span>
                  {option.detail !== undefined && (
                    <span className="text-sm text-muted-foreground">{option.detail}</span>
                  )}
                </span>
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </div>
  );
}
