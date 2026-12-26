import type { Project } from "../../protocol/types";
import type { ProjectChoiceInput } from "./types";

const DEFAULT_REPOSITORY_HOST = "github.com";
const SHORT_NAME_PARTS = 2;

function normalizeRepository(value: string): string {
  const path = value
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\.git$/, "")
    .replace(/\/+$/, "");
  return path.split("/").length === SHORT_NAME_PARTS ? `${DEFAULT_REPOSITORY_HOST}/${path}` : path;
}

/** Prefers the project the app says it was built from, then the one last used on this site. */
export function chooseProject({ projects, page, memory }: ProjectChoiceInput): Project | null {
  const { project: declared } = page;
  if (declared !== null) {
    const repository = normalizeRepository(declared);
    const matches = projects.filter((project) => project.repository?.toLowerCase() === repository);
    const remembered = matches.find((project) => project.id === memory.projectId);
    if (remembered !== undefined) return remembered;
    // Two checkouts of one repository are a real choice, so neither is assumed.
    if (matches.length === 1) return matches[0] ?? null;
    if (matches.length > 1) return null;
  }
  return projects.find((project) => project.id === memory.projectId) ?? null;
}
