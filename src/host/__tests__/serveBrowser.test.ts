import { describe, expect, spyOn, test } from "bun:test";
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
  send: async () => ({ threadId: "thread", url: null }),
};

async function* streamOf(messages: readonly unknown[]): AsyncGenerator<Uint8Array> {
  for (const message of messages) yield encodeNativeMessage(message);
}

async function exchange(messages: readonly unknown[]): Promise<unknown[]> {
  const written: Uint8Array[] = [];
  await serveBrowser(streamOf(messages), async (bytes) => written.push(bytes), CONNECTION);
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
      ]),
    ).toEqual([
      { id: "1", ok: true, value: { isConnected: true, endpoint: CONNECTION.endpoint } },
      { id: "2", ok: true, value: null },
      { id: "3", ok: true, value: [{ id: "project", title: "shop", repository: null }] },
      { id: "4", ok: true, value: { threadId: "thread", url: null } },
    ]);
  });

  test("reports failures without internal details", async () => {
    const log = spyOn(console, "error").mockImplementation(() => undefined);
    expect(
      await exchange([
        { id: "1", method: "threads", projectId: "project" },
        { id: "2", method: "disconnect" },
      ]),
    ).toEqual([
      { id: "1", ok: false, error: { code: "not-connected", message: "Connect to T3 Code first." } },
      {
        id: "2",
        ok: false,
        error: { code: "refused", message: "T3 Code gave an answer this extension does not understand." },
      },
    ]);
    expect(log).toHaveBeenCalledTimes(1);
    log.mockRestore();
  });
});
