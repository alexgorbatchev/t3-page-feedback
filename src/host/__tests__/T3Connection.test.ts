import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import assert from "node:assert";
import { FakeT3Server } from "../../testing/FakeT3Server";
import type { Feedback } from "../../protocol/types";
import { T3Connection } from "../T3Connection";
import { MemoryCredentialStore } from "../../testing/MemoryCredentialStore";

let server: FakeT3Server;
let credentials: MemoryCredentialStore;
let connection: T3Connection;
let log: string[];

const THREAD_FEEDBACK: Feedback = {
  requestId: "request",
  target: { kind: "thread", projectId: "project-shop", threadId: "thread-cart" },
  message: "The total is wrong",
  screenshot: null,
};

async function approve(url: URL): Promise<void> {
  await fetch(url);
}

beforeEach(() => {
  server = new FakeT3Server();
  log = [];
  credentials = new MemoryCredentialStore();
  connection = new T3Connection(server.endpoint, credentials, approve, { write: (entry) => log.push(entry) });
});

afterEach(async () => {
  await connection.disconnect().catch(() => undefined);
  await server.stop();
});

describe("signing in", () => {
  test("keeps access until the person disconnects", async () => {
    expect(await connection.isConnected()).toBe(false);
    await connection.connect();
    expect(await connection.isConnected()).toBe(true);
    expect(server.tokens.size).toBe(1);

    await connection.disconnect();
    expect(await connection.isConnected()).toBe(false);
    expect(server.tokens.size).toBe(0);
  });

  test("explains a refusal", async () => {
    server.isApproving = false;
    expect(connection.connect()).rejects.toMatchObject({
      code: "not-connected",
      message: "Access to T3 Code was not approved.",
    });
  });

  test("ignores an answer that belongs to another sign-in", async () => {
    let status = 0;
    const answerTwice = async (url: URL): Promise<void> => {
      const forged = new URL(url.searchParams.get("redirect_uri") ?? "");
      forged.searchParams.set("state", "forged");
      forged.searchParams.set("code", "stolen");
      ({ status } = await fetch(forged));
      await fetch(url);
    };
    connection = new T3Connection(server.endpoint, credentials, answerTwice, { write: (entry) => log.push(entry) });
    await connection.connect();
    expect(status).toBe(400);
    expect(await connection.isConnected()).toBe(true);
  });

  test("does not blame T3 Code when the sign-in cannot be saved", async () => {
    credentials.write = () => Promise.reject(new Error("The keychain is locked"));
    expect(connection.connect()).rejects.toThrow("The keychain is locked");
  });

  test("asks for a new sign-in after access is revoked in T3 Code", async () => {
    await connection.connect();
    server.tokens.clear();
    expect(connection.listProjects()).rejects.toMatchObject({ code: "not-connected" });
  });

  test("says when T3 Code is not running", async () => {
    await connection.connect();
    await server.stop();
    expect(connection.listProjects()).rejects.toMatchObject({ code: "unreachable" });
    expect(connection.disconnect()).rejects.toMatchObject({ code: "unreachable" });
  });
});

describe("listing", () => {
  test("reads every page, without archived projects", async () => {
    await connection.connect();
    expect(await connection.listProjects()).toEqual([
      { id: "project-admin", title: "admin", repository: null },
      { id: "project-docs", title: "docs", repository: null },
      { id: "project-shop", title: "shop", repository: "github.com/acme/shop" },
    ]);
  });

  test("offers only a person's own open threads, latest first", async () => {
    await connection.connect();
    const threads = await connection.listOpenThreads("project-shop");
    expect(threads.map((thread) => thread.id)).toEqual(["thread-cart", "thread-search"]);
  });
});

describe("models for a new thread", () => {
  const WORK_CHOICE = {
    id: "claude_work/opus",
    title: "Claude Opus",
    detail: "Claude (work)",
    selection: { instanceId: "claude_work", model: "opus", options: [{ id: "effort", value: "high" }] },
  };

  beforeEach(() => connection.connect());

  test("suggests the account, model and settings of the project's latest thread, finished or not", async () => {
    for (const thread of server.threads) thread.settled = true;
    const { choices, suggestedId } = await connection.listModels("project-shop");
    expect(suggestedId).toBe(WORK_CHOICE.id);
    expect(choices).toContainEqual(WORK_CHOICE);
    expect(choices.map((choice) => `${choice.title} · ${choice.detail}`)).toEqual([
      "Claude Opus · Claude (personal)",
      "Claude Haiku · Claude (personal)",
      "Claude Opus · Claude (work)",
      "gpt · codex",
    ]);
  });

  test("prefers the project's default, and leaves it to T3 Code", async () => {
    const { choices, suggestedId } = await connection.listModels("project-admin");
    expect(suggestedId).toBe("default");
    expect(choices[0]).toEqual({ id: "default", title: "Project default", detail: "Claude Opus", selection: null });
  });

  test("suggests nothing when the project says nothing", async () => {
    expect((await connection.listModels("project-docs")).suggestedId).toBeNull();
  });

  test("finds a model that T3 Code leaves out of its list, and drops settings it does not have", async () => {
    server.addThread("project-docs", {
      instanceId: "claude",
      model: "opus-old",
      options: [{ id: "effort", value: "high" }],
    });
    const { choices, suggestedId } = await connection.listModels("project-docs");
    expect(suggestedId).toBe("claude/opus-old");
    expect(choices.find((choice) => choice.id === suggestedId)).toEqual({
      id: "claude/opus-old",
      title: "Claude Opus (old)",
      detail: "Claude (personal)",
      selection: { instanceId: "claude", model: "opus-old", options: [] },
    });
  });

  test("does not suggest a provider that cannot run", async () => {
    server.addThread("project-docs", { instanceId: "grok", model: "grok-build" });
    expect((await connection.listModels("project-docs")).suggestedId).toBeNull();
  });
});

describe("sending", () => {
  beforeEach(() => connection.connect());

  test("messages an open thread", async () => {
    expect(await connection.send(THREAD_FEEDBACK)).toEqual({
      threadId: "thread-cart",
      url: "https://app.t3.codes/threads/environment/thread-cart",
    });
    expect(server.deliveries).toEqual([
      { tool: "t3_thread_send", threadId: "thread-cart", message: "The total is wrong", attachmentIds: [] },
    ]);
  });

  test("never reopens a thread that was settled after it was chosen", async () => {
    const thread = server.threads.find((candidate) => candidate.threadId === "thread-cart");
    assert(thread);
    thread.settled = true;
    expect(connection.send(THREAD_FEEDBACK)).rejects.toMatchObject({ code: "thread-closed" });
    expect(server.deliveries).toEqual([]);
  });

  test("uploads the screenshot's exact bytes", async () => {
    await connection.send({ ...THREAD_FEEDBACK, screenshot: Buffer.from("image").toString("base64") });
    const [delivery] = server.deliveries;
    assert(delivery);
    expect(delivery.tool).toBe("t3_thread_send_attachments");
    const [attachmentId = ""] = delivery.attachmentIds;
    expect(new TextDecoder().decode(server.uploads.get(attachmentId))).toBe("image");
  });

  test("starts one thread when the same request is repeated", async () => {
    const feedback: Feedback = {
      ...THREAD_FEEDBACK,
      target: {
        kind: "new",
        projectId: "project-shop",
        title: "The total is wrong",
        model: { instanceId: "claude", model: "opus" },
      },
    };
    const first = await connection.send(feedback);
    expect(await connection.send(feedback)).toEqual(first);
    expect(server.deliveries.map((delivery) => delivery.tool)).toEqual(["t3_thread_launch"]);
    expect(server.deliveries).toMatchObject([{ modelSelection: { instanceId: "claude", model: "opus" } }]);
  });

  test("a new thread without a model uses the project's default, and says so when there is none", async () => {
    const target = { kind: "new", title: "The total is wrong", model: null } as const;
    await connection.send({ ...THREAD_FEEDBACK, target: { ...target, projectId: "project-admin" } });
    expect(server.deliveries.map((delivery) => delivery.modelSelection)).toEqual([undefined]);
    expect(
      connection.send({ ...THREAD_FEEDBACK, requestId: "other", target: { ...target, projectId: "project-docs" } }),
    ).rejects.toMatchObject({ code: "refused", message: expect.stringContaining("no default model") });
  });

  test("records which T3 Code answered, and nothing that was said", async () => {
    await connection.send(THREAD_FEEDBACK);
    const [token = ""] = server.tokens;
    expect(log).toEqual([expect.stringMatching(/^Connected to .* \d+\.\d+\.\d+$/)]);
    expect(log.join("\n")).not.toContain(token);
  });

  test("does not call a dropped delivery a failure", async () => {
    server.shouldDropDeliveries = true;
    expect(connection.send(THREAD_FEEDBACK)).rejects.toMatchObject({ code: "delivery-unknown" });
  });
});
