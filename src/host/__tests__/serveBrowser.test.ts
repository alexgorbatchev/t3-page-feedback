import { beforeEach, describe, expect, test } from "bun:test";
import { FeedbackError } from "../../protocol/FeedbackError";
import type { IT3Connection } from "../IT3Connection";
import { decodeNativeMessages, encodeNativeMessage } from "../nativeMessages";
import { serveBrowser } from "../serveBrowser";

const CONNECTION: IT3Connection = {
  endpoint: "http://127.0.0.1:3773/mcp",
  isConnected: async () => true,
  connect: async () => undefined,
  disconnect: async () => {
    throw new TypeError("private detail");
  },
  listProjects: async () => [{ id: "project", title: "shop", repository: null }],
  listOpenThreads: async () => {
    throw new FeedbackError("not-connected", "Connect to T3 Code first.");
  },
  listModels: async () => ({ choices: [], suggestedId: null }),
  send: async () => ({ threadId: "thread", url: null }),
};

let log: string[];

beforeEach(() => {
  log = [];
});

async function* streamOf(messages: readonly unknown[]): AsyncGenerator<Uint8Array> {
  for (const message of messages) yield encodeNativeMessage(message);
}

async function exchange(messages: readonly unknown[]): Promise<unknown[]> {
  const written: Uint8Array[] = [];
  await serveBrowser(streamOf(messages), async (bytes) => written.push(bytes), CONNECTION, {
    write: (entry) => log.push(entry),
  });
  async function* replies(): AsyncGenerator<Uint8Array> {
    yield* written;
  }
  return Array.fromAsync(decodeNativeMessages(replies()));
}

describe("serveBrowser", () => {
  test("answers every request before it ends", async () => {
    const feedback = {
      requestId: "request",
      target: { kind: "thread", projectId: "project", threadId: "thread" },
      message: "Too small",
      screenshot: null,
    };
    expect(
      await exchange([
        { id: "1", method: "status" },
        { id: "2", method: "connect" },
        { id: "3", method: "projects" },
        { id: "4", method: "send", feedback },
        { id: "5", method: "models", projectId: "project" },
      ]),
    ).toEqual([
      { id: "1", ok: true, value: { isConnected: true, endpoint: CONNECTION.endpoint, version: "development" } },
      { id: "2", ok: true, value: null },
      { id: "3", ok: true, value: [{ id: "project", title: "shop", repository: null }] },
      { id: "4", ok: true, value: { threadId: "thread", url: null } },
      { id: "5", ok: true, value: { choices: [], suggestedId: null } },
    ]);
    expect(log).toHaveLength(5);
    expect(log.join("\n")).not.toContain("Too small");
  });

  test("explains failures, and keeps the internal details apart from the message", async () => {
    expect(
      await exchange([
        { id: "1", method: "threads", projectId: "project" },
        { id: "2", method: "disconnect" },
      ]),
    ).toEqual([
      {
        id: "1",
        ok: false,
        error: { code: "not-connected", message: "Connect to T3 Code first.", detail: expect.any(String) },
      },
      {
        id: "2",
        ok: false,
        error: {
          code: "refused",
          message: "Something unexpected went wrong in the helper.",
          detail: expect.stringContaining("private detail"),
        },
      },
    ]);
    expect(log).toEqual([
      expect.stringMatching(/^threads, \d+ ms: failed\n.*Connect to T3 Code first\./),
      expect.stringMatching(/^disconnect, \d+ ms: failed\n.*private detail/),
    ]);
  });
});
