import type { Project } from "../../../protocol/types";
import type { PageDetails } from "../../page/types";
import type { FeedbackDraft, SiteMemory } from "../types";

export const fixture_noMemory: SiteMemory = { projectId: null, threadId: null };

export const fixture_page: PageDetails = {
  url: "https://shop.example.com/cart",
  title: "Your cart",
  project: null,
  commit: null,
  viewport: { width: 1280, height: 800 },
};

export const fixture_shop: Project = { id: "shop", title: "shop", repository: "github.com/acme/shop" };
export const fixture_shopCopy: Project = { id: "shop-copy", title: "shop copy", repository: "github.com/Acme/Shop" };
export const fixture_admin: Project = { id: "admin", title: "admin", repository: "gitlab.com/acme/admin" };

export const fixture_draft: FeedbackDraft = {
  comment: "  The total is wrong  ",
  elements: [],
  page: fixture_page,
  hasScreenshot: false,
};
