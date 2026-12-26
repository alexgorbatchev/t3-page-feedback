import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@alexgorbatchev/shadcn";
import type { ReactElement, ReactNode } from "react";

export type PanelMessageProps = {
  readonly title: string;
  readonly description?: string;
  readonly children: ReactNode;
};

/** Says one thing in place of the form. */
export function PanelMessage({ title, description, children }: PanelMessageProps): ReactElement {
  return (
    <Empty data-testid="PanelMessage">
      <EmptyHeader>
        <EmptyTitle>
          <h2>{title}</h2>
        </EmptyTitle>
        {description !== undefined && <EmptyDescription>{description}</EmptyDescription>}
      </EmptyHeader>
      <EmptyContent>{children}</EmptyContent>
    </Empty>
  );
}
