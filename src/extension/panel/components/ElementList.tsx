import {
  Badge,
  Button,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@alexgorbatchev/shadcn";
import { XIcon } from "lucide-react";
import type { ReactElement } from "react";
import type { PageElement } from "../../page/types";
import type { NumberHandler } from "../../types";

export type ElementListProps = {
  readonly elements: readonly PageElement[];
  readonly isDisabled: boolean;
  readonly onRemove: NumberHandler;
};

function describe(element: PageElement): string {
  return element.label ?? (element.text === "" ? `<${element.tag}>` : element.text);
}

export function ElementList({ elements, isDisabled, onRemove }: ElementListProps): ReactElement {
  return (
    <ItemGroup data-testid="ElementList" aria-label="Selected elements">
      {elements.map((element) => (
        <Item key={element.number} variant="outline" size="xs" role="listitem">
          <ItemMedia>
            <Badge>{element.number}</Badge>
          </ItemMedia>
          <ItemContent>
            <ItemTitle>
              <span className="line-clamp-1">{describe(element)}</span>
            </ItemTitle>
            <ItemDescription>
              <span className="line-clamp-2 break-all">{element.selector}</span>
            </ItemDescription>
          </ItemContent>
          <ItemActions>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Remove element ${element.number}`}
              disabled={isDisabled}
              onClick={() => onRemove(element.number)}
            >
              <XIcon aria-hidden />
            </Button>
          </ItemActions>
        </Item>
      ))}
    </ItemGroup>
  );
}
