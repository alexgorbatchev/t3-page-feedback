import type { Destination, DestinationChoiceInput } from "./types";

/** Returns to the thread last used on this site while it is open, and otherwise starts a new one. */
export function chooseDestination({ threads, memory }: DestinationChoiceInput): Destination {
  const remembered = threads.find((thread) => thread.id === memory.threadId);
  return remembered === undefined ? { kind: "new" } : { kind: "thread", threadId: remembered.id };
}
