import { FeedbackError } from "../protocol/FeedbackError";
import type { HostRequest, HostResponse } from "../protocol/types";
import type { IT3Connection } from "./IT3Connection";

/** Answers one request from the extension. Failures become replies, so one never ends the helper. */
export async function handleRequest(request: HostRequest, connection: IT3Connection): Promise<HostResponse> {
  try {
    return { id: request.id, ok: true, value: await run(request, connection) };
  } catch (error) {
    if (error instanceof FeedbackError) {
      return { id: request.id, ok: false, error: { code: error.code, message: error.message } };
    }
    console.error(error);
    return {
      id: request.id,
      ok: false,
      error: { code: "refused", message: "T3 Code gave an answer this extension does not understand." },
    };
  }
}

async function run(request: HostRequest, connection: IT3Connection): Promise<unknown> {
  switch (request.method) {
    case "status":
      return { isConnected: await connection.isConnected(), endpoint: connection.endpoint };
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
    case "send":
      return connection.send(request.feedback);
  }
}
