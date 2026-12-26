import { beforeEach, describe, expect, mock, test } from "bun:test";
import { FeedbackError } from "../../../protocol/FeedbackError";
import type { Feedback, Thread } from "../../../protocol/types";
import { createServices } from "../components/stories/helpers";
import type { IPanelServices } from "../IPanelServices";
import { PanelStore } from "../PanelStore";

type Rejection = () => Promise<never>;

let sent: Feedback[];
let services: IPanelServices;
let store: PanelStore;

function createStore(changes: Partial<IPanelServices["host"]> = {}): PanelStore {
  return new PanelStore({ ...services, host: { ...services.host, ...changes } });
}

function rejecting(code: FeedbackError["code"]): Rejection {
  return async () => {
    throw new FeedbackError(code, `Failed: ${code}`);
  };
}

beforeEach(async () => {
  sent = [];
  services = createServices((feedback) => sent.push(feedback));
  await services.host.connect();
  store = createStore();
});

describe("opening", () => {
  test("chooses the app's project and a new thread on a first visit", async () => {
    const listener = mock();
    const unsubscribe = store.subscribe(listener);
    await store.open();
    expect(store.getState()).toMatchObject({
      phase: "ready",
      projectId: "project-shop",
      threads: await services.host.listThreads("project-shop"),
      destination: { kind: "new" },
    });
    const { length: callCount } = listener.mock.calls;
    expect(callCount).toBeGreaterThan(0);
    unsubscribe();
    store.setComment("Unheard");
    expect(listener).toHaveBeenCalledTimes(callCount);
  });

  test.each([
    ["helper-missing", "helper-missing"],
    ["not-connected", "disconnected"],
    ["unreachable", "blocked"],
  ] as const)("a %s failure shows the %s step", async (code, phase) => {
    store = createStore({ readStatus: rejecting(code) });
    await store.open();
    expect(store.getState()).toMatchObject({ phase, problem: `Failed: ${code}` });
  });

  test("goes back to signing in after disconnecting, and can connect again", async () => {
    await store.open();
    await store.disconnect();
    expect(store.getState().phase).toBe("disconnected");
    await store.open();
    expect(store.getState().phase).toBe("disconnected");
    await store.connect();
    expect(store.getState().phase).toBe("ready");
  });
});

describe("choosing where feedback goes", () => {
  test("a slow answer for the previous project is ignored", async () => {
    const slow = Promise.withResolvers<Thread[]>();
    const answers: Record<string, Promise<Thread[]>> = {
      "project-shop": slow.promise,
      "project-admin": Promise.resolve([]),
    };
    store = createStore({ listThreads: (projectId) => answers[projectId] ?? Promise.resolve([]) });
    const opening = store.open();
    await Bun.sleep(1);
    await store.selectProject("project-admin");
    slow.resolve(await services.host.listThreads("project-shop"));
    await opening;
    expect(store.getState()).toMatchObject({ projectId: "project-admin", threads: [] });
  });

  test("returns to the thread used last on this site", async () => {
    await store.open();
    store.selectDestination({ kind: "thread", threadId: "thread-cart" });
    store.setComment("Wrong total");
    store.setHasScreenshot(false);
    await store.send();
    expect(sent).toMatchObject([
      { target: { kind: "thread", projectId: "project-shop", threadId: "thread-cart" }, screenshot: null },
    ]);
    await store.startAnother();
    expect(store.getState()).toMatchObject({ comment: "", destination: { kind: "thread", threadId: "thread-cart" } });
  });
});

describe("choosing a model for a new thread", () => {
  test("sends the suggested one with its settings, or the one the person chose", async () => {
    await store.open();
    store.setComment("Wrong total");
    await store.send();
    await store.startAnother();
    store.selectDestination({ kind: "new" });
    store.selectModel("claude/opus");
    store.setComment("Wrong again");
    await store.send();
    expect(sent.map((feedback) => feedback.target)).toMatchObject([
      { model: { instanceId: "claude_work", model: "opus", options: [{ id: "effort", value: "high" }] } },
      { model: { instanceId: "claude", model: "opus" } },
    ]);
  });

  test("sends nothing until there is one, except to an open thread", async () => {
    const { choices } = await services.host.listModels("project-shop");
    store = createStore({ listModels: async () => ({ choices, suggestedId: null }) });
    await store.open();
    store.setComment("Wrong total");
    await store.send();
    expect(sent).toEqual([]);
    store.selectDestination({ kind: "thread", threadId: "thread-cart" });
    await store.send();
    expect(sent).toHaveLength(1);
  });
});

describe("going to another page of the same app", () => {
  test("keeps the project, thread and model the person chose", async () => {
    await store.open();
    store.selectDestination({ kind: "thread", threadId: "thread-search" });
    store.onNavigated();
    await Bun.sleep(1);
    expect(store.getState()).toMatchObject({
      phase: "ready",
      destination: { kind: "thread", threadId: "thread-search" },
    });
    store.selectDestination({ kind: "new" });
    store.selectModel("claude/opus");
    store.onNavigated();
    await Bun.sleep(1);
    expect(store.getState()).toMatchObject({ phase: "ready", destination: { kind: "new" }, modelId: "claude/opus" });
  });
});

describe("sending", () => {
  test("waits for the open threads, so that it cannot miss the one used last", async () => {
    store = createStore({ listThreads: () => Promise.withResolvers<Thread[]>().promise });
    void store.open();
    await Bun.sleep(1);
    store.setComment("Wrong total");
    await store.send();
    expect(store.getState()).toMatchObject({ phase: "ready", modelId: "claude_work/opus" });
    expect(sent).toEqual([]);
  });

  test("does nothing until there is a comment", async () => {
    await store.open();
    store.setComment("  ");
    await store.send();
    expect(sent).toEqual([]);
  });

  test("a closed thread keeps the draft and waits for a new decision", async () => {
    store = createStore({ send: rejecting("thread-closed") });
    await store.open();
    store.selectDestination({ kind: "thread", threadId: "thread-cart" });
    store.setComment("Wrong total");
    await store.send();
    expect(store.getState()).toMatchObject({
      phase: "ready",
      problem: "Failed: thread-closed",
      destination: { kind: "new" },
      comment: "Wrong total",
    });
  });

  test("nothing is sent while another tab is in front", async () => {
    services = {
      ...services,
      page: { ...services.page, requireVisible: () => Promise.reject(new FeedbackError("refused", "Another tab")) },
    };
    store = createStore();
    await store.open();
    store.setComment("Wrong total");
    store.setHasScreenshot(false);
    await store.send();
    expect(sent).toEqual([]);
    expect(store.getState()).toMatchObject({ phase: "ready", problem: "Another tab", comment: "Wrong total" });
  });

  test("a panel that was reloaded brings back what was not sent", async () => {
    await store.open();
    store.setComment("Half a thought");
    store = createStore();
    await store.open();
    expect(store.getState().comment).toBe("Half a thought");
    await store.send();
    store = createStore();
    await store.open();
    expect(store.getState().comment).toBe("");
  });

  test("repeating an unchanged send keeps its ID, and an edited one gets another", async () => {
    const ids: string[] = [];
    store = createStore({
      send: async (feedback) => {
        ids.push(feedback.requestId);
        throw new FeedbackError("delivery-unknown", "Unknown");
      },
    });
    await store.open();
    store.setComment("Wrong total");
    await store.send();
    await store.send();
    store.setComment("Wrong total again");
    await store.send();
    const [first, second, third] = ids;
    expect(second).toBe(first);
    expect(third).not.toBe(first);
  });

  test("feedback that arrived is not reported as failed when the site cannot be remembered", async () => {
    services = {
      ...services,
      memory: {
        ...services.memory,
        write: () => Promise.reject(new Error("Storage is full")),
      },
    };
    store = createStore();
    await store.open();
    store.setComment("Wrong total");
    await store.send();
    expect(store.getState()).toMatchObject({ phase: "sent", problem: null });
    expect(store.describeProblem()).toContain("Storage is full");
  });
});

describe("elements", () => {
  test("are collected, removed, and dropped when the page changes", async () => {
    await store.open();
    await store.togglePicking();
    expect(store.getState()).toMatchObject({ isPicking: false, elements: [{ number: 1 }] });
    await store.removeElement(1);
    expect(store.getState().elements).toEqual([]);
    await store.togglePicking();
    store.onNavigated();
    expect(store.getState().elements).toEqual([]);
  });

  test("picking can be cancelled", async () => {
    services = { ...services, page: { ...services.page, startPicking: async () => undefined } };
    store = createStore();
    await store.open();
    await store.togglePicking();
    expect(store.getState().isPicking).toBe(true);
    await store.togglePicking();
    expect(store.getState().isPicking).toBe(false);
  });
});

test("an unexpected failure still says something", async () => {
  store = createStore({ listProjects: () => Promise.reject("odd") });
  await store.open();
  expect(store.getState()).toMatchObject({ phase: "blocked", problem: "Something went wrong." });
});

describe("a problem report", () => {
  test("holds the failure behind the message, and nothing private", async () => {
    store = createStore({
      send: () => Promise.reject(new FeedbackError("unreachable", "No answer", { cause: "Error: socket closed" })),
    });
    await store.open();
    store.setComment("Secret plans");
    await store.send();
    const report = store.describeProblem();
    expect(report).toContain("Extension: 1.2.3 (0123abc)\nHelper: 1.2.3 (0123abc)\n");
    expect(report).toContain('Showing: ready, "No answer"');
    expect(report).toContain("Failed: unreachable");
    expect(report).toContain("Caused by: Error: socket closed");
    for (const text of ["Secret plans", "shop", "cart"]) expect(report).not.toContain(text);
  });

  test("can be made before anything answers, and keeps errors nothing handled", () => {
    store.recordError(new TypeError("Bad event"));
    const report = store.describeProblem();
    expect(report).toContain("Helper: has not answered");
    expect(report).toContain("Unhandled error\nTypeError: Bad event");
  });

  test("keeps the latest steps only", () => {
    for (let step = 0; step < 60; step += 1) store.recordError(`step-${step}.`);
    const report = store.describeProblem();
    expect(report).not.toContain("step-9.");
    expect(report).toContain("step-10.");
    expect(report).toContain("step-59.");
  });
});
