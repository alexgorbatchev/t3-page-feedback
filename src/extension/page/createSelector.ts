const TEST_ID_ATTRIBUTES = ["data-testid", "data-test-id", "data-test"];

function isUnique(root: ParentNode, selector: string, element: Element): boolean {
  const matches = root.querySelectorAll(selector);
  return matches.length === 1 && matches[0] === element;
}

function createAnchor(root: ParentNode, element: Element): string | null {
  if (element.id !== "") {
    const selector = `#${CSS.escape(element.id)}`;
    if (isUnique(root, selector, element)) return selector;
  }
  for (const attribute of TEST_ID_ATTRIBUTES) {
    const value = element.getAttribute(attribute);
    if (value === null) continue;
    const selector = `[${attribute}="${CSS.escape(value)}"]`;
    if (isUnique(root, selector, element)) return selector;
  }
  return null;
}

function createStep(element: Element): string {
  const tag = CSS.escape(element.localName);
  const siblings = [...(element.parentElement?.children ?? [])].filter(
    (other) => other.localName === element.localName,
  );
  return siblings.length > 1 ? `${tag}:nth-of-type(${siblings.indexOf(element) + 1})` : tag;
}

function createSelectorWithin(root: ParentNode, element: Element): string {
  const steps: string[] = [];
  for (let current: Element | null = element; current !== null; current = current.parentElement) {
    const anchor = createAnchor(root, current);
    if (anchor !== null) return [anchor, ...steps].join(" > ");
    steps.unshift(createStep(current));
  }
  return steps.join(" > ");
}

/** Finds a selector for one element. `>>>` separates the shadow roots it sits in. */
export function createSelector(element: Element): string {
  const root = element.getRootNode();
  if (root instanceof ShadowRoot) {
    return `${createSelector(root.host)} >>> ${createSelectorWithin(root, element)}`;
  }
  return createSelectorWithin(element.ownerDocument, element);
}
