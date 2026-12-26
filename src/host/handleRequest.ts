import { describeError } from "../protocol/describeError";
import { FeedbackError } from "../protocol/FeedbackError";
import type { HostRequest, HostResponse } from "../protocol/types";
import { VERSION } from "../version";
import type { IHelperLog } from "./IHelperLog";
import type { IT3Connection } from "./IT3Connection";

/** Answers one request from the extension. Failures become replies, so one never ends the helper. */
export async function handleRequest(
  request: HostRequest,
  connection: IT3Connection,
  helperLog: IHelperLog,
): Promise<HostResponse> {
  const startedAt = performance.now();
  const log = (outcome: string): void =>
    helperLog.write(`${request.method}, ${Math.round(performance.now() - startedAt)} ms: ${outcome}`);
  try {
    const value = await run(request, connection);
    log("succeeded");
    return { id: request.id, ok: true, value };
  } catch (error) {
    const detail = describeError(error);
    log(`failed\n${detail}`);
    const { code, message } =
      error instanceof FeedbackError
        ? error
        : new FeedbackError("refused", "Something unexpected went wrong in the helper.");
    return { id: request.id, ok: false, error: { code, message, detail } };
  }
}

async function run(request: HostRequest, connection: IT3Connection): Promise<unknown> {
  switch (request.method) {
    case "status":
      return { isConnected: await connection.isConnected(), endpoint: connection.endpoint, version: VERSION };
    case "connect":
      await connection.connect();
      return null;
    case "disconnect":
      await connection.disconnect();
      return null;
    case "projects":
      return connection.listProjects();
    case "threads":
      return connection.listOpenThreads(request.projectId);
    case "models":
      return connection.listModels(request.projectId);
    case "send":
      return connection.send(request.feedback);
  }
}
