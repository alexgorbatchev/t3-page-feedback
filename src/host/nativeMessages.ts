const HEADER_BYTES = 4;
/** Chrome drops the connection when a host sends more than 1 MB in one message. */
const MAX_OUTGOING_BYTES = 1024 * 1024;
/** Chrome's own limit for messages sent to a host. */
const MAX_INCOMING_BYTES = 64 * 1024 * 1024;

/** Encodes one message for Chrome: its byte length in native order, then UTF-8 JSON. */
export function encodeNativeMessage(message: unknown): Uint8Array {
  const body = new TextEncoder().encode(JSON.stringify(message));
  if (body.byteLength > MAX_OUTGOING_BYTES) throw new Error("The reply is too large for the browser.");
  const frame = new Uint8Array(HEADER_BYTES + body.byteLength);
  new DataView(frame.buffer).setUint32(0, body.byteLength, true);
  frame.set(body, HEADER_BYTES);
  return frame;
}

/** Yields each message in a stream of native messaging frames, however the stream splits them. */
export async function* decodeNativeMessages(chunks: AsyncIterable<Uint8Array>): AsyncGenerator<unknown> {
  let pending: Uint8Array[] = [];
  let pendingBytes = 0;
  let expectedBytes: number | undefined;
  for await (const chunk of chunks) {
    pending.push(chunk);
    pendingBytes += chunk.byteLength;
    while (pendingBytes >= (expectedBytes ?? HEADER_BYTES)) {
      const buffer = Buffer.concat(pending);
      const size: number = expectedBytes ?? HEADER_BYTES;
      const part = buffer.subarray(0, size);
      pending = [buffer.subarray(size)];
      pendingBytes -= size;
      if (expectedBytes === undefined) {
        expectedBytes = part.readUInt32LE(0);
        if (expectedBytes > MAX_INCOMING_BYTES) throw new Error("The browser sent an oversized message.");
      } else {
        expectedBytes = undefined;
        yield JSON.parse(part.toString("utf8"));
      }
    }
  }
}
