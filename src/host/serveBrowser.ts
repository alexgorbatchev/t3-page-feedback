import { requestSchema } from "../protocol/schemas";
import { handleRequest } from "./handleRequest";
import type { IT3Connection } from "./IT3Connection";
import { decodeNativeMessages, encodeNativeMessage } from "./nativeMessages";

type WriteBytes = (bytes: Uint8Array) => Promise<unknown>;

/** Answers the browser until it closes the stream. */
export async function serveBrowser(
  input: AsyncIterable<Uint8Array>,
  write: WriteBytes,
  connection: IT3Connection,
): Promise<void> {
  const replies = new Set<Promise<void>>();
  // One frame at a time: two large replies written together could mix their bytes.
  let lastWrite: Promise<unknown> = Promise.resolve();
  for await (const message of decodeNativeMessages(input)) {
    const request = requestSchema.parse(message);
    // Requests overlap, because a sign-in can wait minutes for the person.
    const reply = handleRequest(request, connection)
      .then((response) => {
        const frame = encodeNativeMessage(response);
        lastWrite = lastWrite.then(() => write(frame));
        return lastWrite;
      })
      .then(() => undefined)
      .finally(() => replies.delete(reply));
    replies.add(reply);
  }
  await Promise.all(replies);
}
