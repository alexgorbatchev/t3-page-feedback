import { describe, expect, test } from "bun:test";
import { decodeNativeMessages, encodeNativeMessage } from "../nativeMessages";

async function* streamOf(chunks: readonly Uint8Array[]): AsyncGenerator<Uint8Array> {
  yield* chunks;
}

describe("native messages", () => {
  test("reads messages however the stream splits them", async () => {
    const messages = [{ text: "naïve ✓" }, { text: "" }, [1, 2, 3]];
    const bytes = Buffer.concat(messages.map((message) => encodeNativeMessage(message)));
    const single = [...bytes].map((byte) => Uint8Array.of(byte));

    expect(await Array.fromAsync(decodeNativeMessages(streamOf([bytes])))).toEqual(messages);
    expect(await Array.fromAsync(decodeNativeMessages(streamOf(single)))).toEqual(messages);
  });

  test("refuses a reply Chrome would drop the connection over", () => {
    expect(() => encodeNativeMessage("x".repeat(1024 * 1024))).toThrow("The reply is too large for the browser.");
  });

  test("refuses an oversized incoming message before reading it", async () => {
    const header = new Uint8Array(4);
    new DataView(header.buffer).setUint32(0, 65 * 1024 * 1024, true);
    expect(Array.fromAsync(decodeNativeMessages(streamOf([header])))).rejects.toThrow(
      "The browser sent an oversized message.",
    );
  });
});
