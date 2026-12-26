const MAX_DEPTH = 5;

/**
 * An error and what caused it, for a problem report. Only stacks are read, because an inspected error also shows fields
 * such as the address of a failed request, which can carry a one-time code.
 */
export function describeError(error: unknown): string {
  const parts: string[] = [];
  let current = error;
  while (current !== undefined && parts.length < MAX_DEPTH) {
    if (!(current instanceof Error)) {
      parts.push(String(current));
      break;
    }
    parts.push(current.stack ?? current.message);
    current = current.cause;
  }
  return parts.join("\nCaused by: ");
}
