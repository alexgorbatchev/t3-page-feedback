import { MenuItem } from "@alexgorbatchev/shadcn";
import { CheckIcon, CopyIcon, TriangleAlertIcon } from "lucide-react";
import { useState, type ReactElement } from "react";

type ReadReport = () => string;
type CopyOutcome = "none" | "copied" | "failed";

export type CopyReportItemProps = {
  readonly readReport: ReadReport;
};

/** Labels of one length, so that the menu does not change its width in the fixed-width font. */
const CONTENT = {
  none: { Icon: CopyIcon, label: "Copy problem report" },
  copied: { Icon: CheckIcon, label: "Copied to clipboard" },
  failed: { Icon: TriangleAlertIcon, label: "Could not be copied" },
};

/** Leaves the menu open, because the item itself says whether the report was copied. */
export function CopyReportItem({ readReport }: CopyReportItemProps): ReactElement {
  const [outcome, setOutcome] = useState<CopyOutcome>("none");
  const { Icon, label } = CONTENT[outcome];
  return (
    <MenuItem
      data-testid="CopyReportItem"
      closeOnClick={false}
      onClick={() => {
        navigator.clipboard.writeText(readReport()).then(
          () => setOutcome("copied"),
          () => setOutcome("failed"),
        );
      }}
    >
      <Icon aria-hidden />
      <span aria-live="polite">{label}</span>
    </MenuItem>
  );
}
