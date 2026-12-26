import type { PageDetails } from "./types";

function readMeta(page: Document, name: string): string | null {
  const content = page.querySelector(`meta[name="${name}"]`)?.getAttribute("content")?.trim();
  return content === undefined || content === "" ? null : content;
}

/** Reads the page's address, and the project and commit the app says it was built from. */
export function readPageDetails(page: Document): PageDetails {
  return {
    url: page.location.href,
    title: page.title,
    project: readMeta(page, "t3-feedback:project"),
    commit: readMeta(page, "t3-feedback:commit"),
    viewport: { width: window.innerWidth, height: window.innerHeight },
  };
}
