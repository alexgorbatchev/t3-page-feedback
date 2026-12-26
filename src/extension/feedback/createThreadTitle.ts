const MAX_TITLE_LENGTH = 72;

export function createThreadTitle(comment: string): string {
  const [firstLine = ""] = comment.trim().split("\n");
  return firstLine.length > MAX_TITLE_LENGTH ? `${firstLine.slice(0, MAX_TITLE_LENGTH - 1).trimEnd()}…` : firstLine;
}
