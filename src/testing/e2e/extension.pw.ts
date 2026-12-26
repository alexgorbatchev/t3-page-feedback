import { expect, test, type Locator, type Page } from "@playwright/test";
import assert from "node:assert";
import { z } from "zod";
import { FakeT3Server } from "../FakeT3Server";
import { addCoverage } from "./createCoverageReport";
import { ExtensionBrowser } from "./ExtensionBrowser";

const MARKER_HOST = "html > div[popover]";
const contextSchema = z.object({
  url: z.string(),
  deployedCommit: z.string(),
  elements: z.array(
    z.object({ number: z.number(), selector: z.string(), label: z.string().nullable(), text: z.string() }),
  ),
});

let server: FakeT3Server;
let app: Bun.Server<undefined>;
let browser: ExtensionBrowser;
let page: Page;
let panel: Page;

function readContext(message: string): z.infer<typeof contextSchema> {
  const [, json = ""] = message.split("```json\n");
  return contextSchema.parse(JSON.parse(json.replace(/\n```$/, "")));
}

function getDestination(): Locator {
  return panel.getByLabel("Send to").locator("[data-slot=select-value]");
}

async function pick(selector: string): Promise<void> {
  await panel.getByRole("button", { name: "Select an element" }).click();
  await page.locator(selector).click({ force: true });
  await expect(panel.getByRole("button", { name: "Select an element" })).toBeVisible();
}

async function chooseInMenu(name: string): Promise<void> {
  await panel.getByRole("button", { name: "Menu" }).click();
  await panel.getByRole("menuitem", { name }).click();
}

async function send(comment: string): Promise<void> {
  await panel.getByLabel("What should change?").fill(comment);
  await panel.getByRole("button", { name: "Send", exact: true }).click();
}

test.beforeEach(async () => {
  server = new FakeT3Server();
  app = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch: () => new Response(Bun.file("src/testing/e2e/shop.html"), { headers: { "content-type": "text/html" } }),
  });
  browser = await ExtensionBrowser.launch(server.endpoint);
  ({ page } = browser);
  await page.goto(app.url.href);
  await page.coverage.startJSCoverage({ resetOnNavigation: false });
  panel = await browser.openPanel();
  await panel.coverage.startJSCoverage({ resetOnNavigation: false });
  await panel.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(panel.getByLabel("Project")).toHaveValue("shop");
});

test.afterEach(async () => {
  await addCoverage(page);
  await addCoverage(panel);
  await browser.close();
  await app.stop(true);
  await server.stop();
});

test("feedback starts a thread, returns to it, and never reopens it", async () => {
  await pick("[data-testid=total]");
  await send("#1 should add up the prices");
  await expect(panel.getByRole("heading", { name: "Feedback sent" })).toBeVisible();
  const [launched] = server.deliveries;
  assert(launched);
  expect(launched.tool).toBe("t3_thread_launch");
  expect(launched.modelSelection).toEqual({
    instanceId: "claude_work",
    model: "opus",
    options: [{ id: "effort", value: "high" }],
  });
  expect(readContext(launched.message)).toEqual({
    url: app.url.href,
    deployedCommit: "0123abc",
    elements: [{ number: 1, selector: '[data-testid="total"]', label: null, text: "Total: $0.00" }],
  });
  const [attachmentId = ""] = launched.attachmentIds;
  expect(Buffer.from(server.uploads.get(attachmentId) ?? []).toString("latin1", 1, 4)).toBe("PNG");
  expect(await page.evaluate("document.documentElement.style.backgroundColor")).toBe("");
  await expect(page.locator(MARKER_HOST)).toHaveCount(0);

  await panel.getByRole("button", { name: "Send more feedback" }).click();
  await expect(getDestination()).toHaveText("#1 should add up the prices");
  const thread = server.threads.find((candidate) => candidate.threadId === launched.threadId);
  assert(thread);
  thread.settled = true;
  await send("Still wrong");
  await expect(panel.getByRole("alert")).toBeVisible();
  await expect(getDestination()).toHaveText("New thread");
  await expect(panel.getByRole("button", { name: "Send", exact: true })).toBeInViewport({ ratio: 1 });
  await expect(panel.getByLabel("What should change?")).toHaveValue("Still wrong");
  expect(server.deliveries).toHaveLength(1);

  await panel.getByRole("button", { name: "Send", exact: true }).click();
  await expect(panel.getByRole("heading", { name: "Feedback sent" })).toBeVisible();
  expect(server.deliveries.map((delivery) => delivery.tool)).toEqual(["t3_thread_launch", "t3_thread_launch"]);
});

test("a helper that stops while sending does not invite a second send", async () => {
  server.confirmation = Promise.withResolvers<void>().promise;
  await send("Wrong total");
  await expect.poll(() => server.deliveries.length).toBe(1);
  await browser.stopHelper();
  await expect(panel.getByRole("alert").getByText("The helper stopped while sending.")).toHaveText(
    "The helper stopped while sending. Check T3 Code before you send this again.",
  );
  await expect(panel.getByLabel("What should change?")).toHaveValue("Wrong total");
});

test("disconnecting ends access, and a missing helper explains how to install it", async () => {
  await chooseInMenu("Disconnect");
  await expect(panel.getByRole("heading", { name: "Connect to T3 Code" })).toBeVisible();
  expect(server.tokens.size).toBe(0);

  await browser.removeHelper();
  await browser.stopHelper();
  await panel.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(panel.getByRole("heading", { name: "Set up the helper" })).toBeVisible();
});

for (const { ending, commands, comment } of [
  { ending: "ends at once", commands: "sleep 0.2; exit 1", comment: "Secret plans" },
  // Longer than a pipe holds, so the browser is still writing when the helper gives up.
  { ending: "stops reading", commands: "exec 0<&-; sleep 1", comment: "Secret plans ".repeat(20_000) },
]) {
  test(`a helper that ${ending} is not called missing, and the report says what happened`, async () => {
    await browser.allowClipboardRead();
    await browser.breakHelper(commands);
    await send(comment);
    await expect(panel.getByRole("alert")).toContainText("The helper stopped as soon as it started.");
    await chooseInMenu("Copy problem report");
    await expect(panel.getByRole("menuitem", { name: "Copied to clipboard" })).toBeVisible();
    const report = await panel.evaluate(() => navigator.clipboard.readText());
    expect(report).toMatch(/Caused by: .*native/i);
    expect(report).toMatch(/Extension: \d+\.\d+\.\d+ \([0-9a-f]+(-dirty)?\)/);
    expect(report).toContain("describeLoss");
    expect(report).not.toContain("Secret plans");
  });
}

test("picking identifies elements without using them", async () => {
  await page.locator("#note").fill("private words");
  for (const selector of ["li:nth-of-type(2) b", "[aria-label='Check out']", "#note", "shop-badge i"])
    await pick(selector);
  expect(await page.evaluate("window.pressCount")).toBe(0);
  await expect(panel.getByRole("listitem")).toHaveCount(4);

  await send("Look at these");
  await expect(panel.getByRole("heading", { name: "Feedback sent" })).toBeVisible();
  const [delivery] = server.deliveries;
  assert(delivery);
  expect(readContext(delivery.message).elements).toEqual([
    { number: 1, selector: "html > body > ul > li:nth-of-type(2) > b", label: null, text: "$12.00" },
    { number: 2, selector: "html > body > p:nth-of-type(2) > button:nth-of-type(1)", label: "Check out", text: "Pay" },
    { number: 3, selector: "#note", label: "Anything we should know?", text: "" },
    { number: 4, selector: "html > body > shop-badge >>> p > i", label: null, text: "returns" },
  ]);
});

test("picking works inside a dialog and can be abandoned", async () => {
  await page.evaluate("document.querySelector('dialog').showModal()");
  await pick("dialog p");
  await expect(panel.getByRole("listitem")).toHaveCount(1);
  await expect(page.locator(MARKER_HOST)).toHaveCount(1);
  await page.setViewportSize({ width: 900, height: 700 });

  await panel.getByRole("button", { name: "Remove element 1" }).click();
  await expect(page.locator(MARKER_HOST)).toHaveCount(0);

  await panel.getByRole("button", { name: "Select an element" }).click();
  await panel.getByRole("button", { name: "Cancel selection" }).click();
  await expect(page.locator(MARKER_HOST)).toHaveCount(0);

  await panel.getByRole("button", { name: "Select an element" }).click();
  await expect(page.locator(MARKER_HOST)).toHaveCount(1);
  await page.keyboard.press("a");
  await page.keyboard.press("Escape");
  await expect(panel.getByRole("button", { name: "Select an element" })).toBeVisible();
  expect(await page.evaluate("document.querySelector('dialog').open")).toBe(true);
  await page.keyboard.press("Escape");
  expect(await page.evaluate("document.querySelector('dialog').open")).toBe(false);
});

test("a page that cannot be read says whether pressing the button would help", async () => {
  await page.goto("chrome://version");
  await expect(panel.getByRole("alert")).toContainText("Extensions cannot read this page");
  await page.goto(app.url.href.replace("127.0.0.1", "localhost"));
  await expect(panel.getByRole("alert")).toContainText("This page is not available yet. Press");
});

test("a draft survives a visit to another tab and a page reload", async () => {
  await pick("h1");
  await panel.getByLabel("What should change?").fill("Half a thought");
  const other = await page.context().newPage();
  await other.goto(app.url.href);
  // Vivaldi leaves this panel beside the other tab, where it must not send.
  await panel
    .getByRole("button", { name: "Send", exact: true })
    .evaluate((button: HTMLButtonElement) => button.click());
  await expect.poll(() => panel.getByRole("alert").textContent()).toContain("This panel belongs to another tab.");
  expect(server.deliveries).toEqual([]);
  await other.close();
  await page.bringToFront();
  await expect(panel.getByLabel("What should change?")).toHaveValue("Half a thought");

  await page.reload();
  await expect(panel.getByRole("listitem")).toHaveCount(0);
  await expect(panel.getByLabel("What should change?")).toHaveValue("Half a thought");

  await browser.stopHelper();
  await panel.reload();
  await panel.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(panel.getByLabel("What should change?")).toHaveValue("Half a thought");
});
