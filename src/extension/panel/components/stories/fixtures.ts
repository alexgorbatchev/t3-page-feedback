import type { ModelList, Project, Thread } from "../../../../protocol/types";
import type { PageDetails, PageElement } from "../../../page/types";
import type { PanelState } from "../../types";

export const fixture_projects: Project[] = [
  { id: "project-shop", title: "shop", repository: "github.com/acme/shop" },
  { id: "project-admin", title: "admin", repository: "github.com/acme/admin" },
];

export const fixture_threads: Thread[] = [
  { id: "thread-cart", title: "Fix the cart total", status: "completed", updatedAt: "2026-12-20T10:00:00.000Z" },
  { id: "thread-search", title: "Rebuild search", status: "running", updatedAt: "2026-12-19T10:00:00.000Z" },
];

export const fixture_models: ModelList = {
  choices: [
    {
      id: "claude/opus",
      title: "Claude Opus",
      detail: "Claude (personal)",
      selection: { instanceId: "claude", model: "opus" },
    },
    {
      id: "claude_work/opus",
      title: "Claude Opus",
      detail: "Claude (work)",
      selection: { instanceId: "claude_work", model: "opus", options: [{ id: "effort", value: "high" }] },
    },
  ],
  suggestedId: "claude_work/opus",
};

export const fixture_page: PageDetails = {
  url: "https://shop.example.com/cart",
  title: "Your cart",
  project: "acme/shop",
  commit: "0123abc",
  viewport: { width: 1280, height: 800 },
};

export const fixture_elements: PageElement[] = [
  {
    number: 1,
    selector: "#checkout",
    tag: "button",
    role: null,
    label: null,
    text: "Check out",
    bounds: { x: 10, y: 20, width: 120, height: 32 },
  },
  {
    number: 2,
    selector: "main > section:nth-of-type(2) > div > ul > li:nth-of-type(4)",
    tag: "img",
    role: null,
    label: "Green running shoes, side view",
    text: "",
    bounds: { x: 10, y: 80, width: 120, height: 90 },
  },
];

export const fixture_readyState: PanelState = {
  phase: "ready",
  problem: null,
  helper: { isConnected: true, endpoint: "http://127.0.0.1:3773/mcp", version: "1.2.3 (0123abc)" },
  page: fixture_page,
  projects: fixture_projects,
  projectId: "project-shop",
  threads: fixture_threads,
  destination: { kind: "new" },
  models: fixture_models,
  modelId: "claude_work/opus",
  comment: "",
  elements: [],
  isPicking: false,
  hasScreenshot: true,
  sent: null,
};
