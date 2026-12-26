import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport, StreamableHTTPError } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { CallToolResultSchema } from "@modelcontextprotocol/sdk/types.js";
import type { z } from "zod";
import { describeError } from "../protocol/describeError";
import { FeedbackError } from "../protocol/FeedbackError";
import type { Feedback, ModelList, ModelSelection, Project, SentFeedback, Thread } from "../protocol/types";
import { VERSION } from "../version";
import type { ICredentialStore } from "./ICredentialStore";
import type { IHelperLog } from "./IHelperLog";
import type { IT3Connection } from "./IT3Connection";
import { listModelChoices } from "./listModelChoices";
import { signIn } from "./signIn";
import {
  t3CapabilitiesSchema,
  t3DeliverySchema,
  t3EnvironmentSchema,
  t3ProjectDefaultSchema,
  t3ProjectPageSchema,
  t3ThreadModelSchema,
  t3ThreadPageSchema,
  t3UploadSchema,
} from "./t3Schemas";
import type { OpenUrl } from "./types";

const PAGE_SIZE = 100;
const MAX_PAGES = 20;
const SIGN_IN_TIMEOUT_MS = 5 * 60_000;
const UNAUTHORIZED = 401;
const SCREENSHOT_NAME = "page.png";
const SCREENSHOT_TYPE = "image/png";

type ToolArguments = Record<string, unknown>;
type Interruption = "unreachable" | "delivery-unknown";

/** Reads and messages threads through T3 Code's MCP endpoint, as an outside client the person approved. */
export class T3Connection implements IT3Connection {
  #client: Promise<Client> | undefined;

  constructor(
    readonly endpoint: string,
    private readonly credentials: ICredentialStore,
    private readonly openUrl: OpenUrl,
    private readonly helperLog: IHelperLog,
  ) {}

  async isConnected(): Promise<boolean> {
    return (await this.credentials.read(this.endpoint)) !== null;
  }

  async connect(): Promise<void> {
    const token = await signIn({
      endpoint: this.endpoint,
      openUrl: this.openUrl,
      timeoutMs: SIGN_IN_TIMEOUT_MS,
    }).catch((error: unknown) => {
      throw this.#describe(error);
    });
    await this.#closeClient();
    await this.credentials.write(this.endpoint, token);
  }

  async disconnect(): Promise<void> {
    const token = await this.credentials.read(this.endpoint);
    await this.#closeClient();
    await this.credentials.remove(this.endpoint);
    if (token === null) return;
    const revocation = new URL("/oauth/mcp/revoke", this.endpoint);
    const response = await fetch(revocation, { method: "POST", body: new URLSearchParams({ token }) }).catch(
      () => undefined,
    );
    if (response?.ok !== true) {
      throw new FeedbackError(
        "unreachable",
        "Signed out here, but T3 Code did not confirm it. Remove T3 Page Feedback in T3 Code under Settings → Sharing & access.",
      );
    }
  }

  async listProjects(): Promise<Project[]> {
    const projects: Project[] = [];
    let cursor: number | null | undefined = 0;
    for (let page = 0; page < MAX_PAGES && typeof cursor === "number"; page += 1) {
      const result: z.infer<typeof t3ProjectPageSchema> = await this.#call(
        "t3_project_list",
        { cursor, limit: PAGE_SIZE },
        t3ProjectPageSchema,
      );
      for (const project of result.projects) {
        if (project.archivedAt || project.deletedAt) continue;
        projects.push({
          id: project.id,
          title: project.title,
          repository: project.repositoryIdentity?.canonicalKey ?? null,
        });
      }
      cursor = result.nextCursor;
    }
    return projects.sort((left, right) => left.title.localeCompare(right.title));
  }

  async listOpenThreads(projectId: string): Promise<Thread[]> {
    const threads: Thread[] = [];
    let cursor: number | null | undefined = 0;
    for (let page = 0; page < MAX_PAGES && typeof cursor === "number"; page += 1) {
      const result: z.infer<typeof t3ThreadPageSchema> = await this.#call(
        "t3_thread_list",
        { projectId, settled: false, cursor, limit: PAGE_SIZE },
        t3ThreadPageSchema,
      );
      for (const thread of result.threads) {
        if (thread.settled || thread.parentThreadId) continue;
        threads.push({
          id: thread.threadId,
          title: thread.title,
          status: thread.status,
          updatedAt: thread.updatedAt,
        });
      }
      cursor = result.nextCursor;
    }
    return threads.sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
  }

  async listModels(projectId: string): Promise<ModelList> {
    const [{ defaultModelSelection }, latest, { providers }] = await Promise.all([
      this.#call("t3_project_read", { projectId }, t3ProjectDefaultSchema),
      this.#readLatestModel(projectId),
      this.#call("orchestrator_capabilities", {}, t3CapabilitiesSchema),
    ]);
    const latestProvider = providers.find((provider) => provider.providerInstanceId === latest?.instanceId);
    if (latest !== null && latestProvider?.models.every((model) => model.id !== latest.model)) {
      // T3 Code leaves less common models out of the list until they are searched for.
      const found = await this.#call("orchestrator_capabilities", { search: latest.model }, t3CapabilitiesSchema);
      const models =
        found.providers.find((provider) => provider.providerInstanceId === latest.instanceId)?.models ?? [];
      latestProvider.models.push(...models.filter((model) => model.id === latest.model));
    }
    return listModelChoices({ providers, projectDefault: defaultModelSelection ?? null, latest });
  }

  /** The model of the project's most recent thread, finished ones included. */
  async #readLatestModel(projectId: string): Promise<ModelSelection | null> {
    const { threads } = await this.#call("t3_thread_list", { projectId, limit: PAGE_SIZE }, t3ThreadPageSchema);
    const latest = threads.find((thread) => !thread.parentThreadId);
    if (latest === undefined) return null;
    const { modelSelection } = await this.#call(
      "t3_thread_configure",
      { threadId: latest.threadId },
      t3ThreadModelSchema,
    );
    return modelSelection;
  }

  async send(feedback: Feedback): Promise<SentFeedback> {
    const { target } = feedback;
    if (target.kind === "thread") {
      // Sending would reopen a settled thread, so its state is read again right before the send.
      const threads = await this.listOpenThreads(target.projectId);
      if (!threads.some((thread) => thread.id === target.threadId)) {
        throw new FeedbackError(
          "thread-closed",
          "That thread was closed, so nothing was sent. Send again to start a new thread, or choose another one.",
        );
      }
    }
    const attachments = feedback.screenshot === null ? [] : [await this.#upload(feedback.screenshot)];
    const { threadId } = await this.#deliver(feedback, attachments);
    return { threadId, url: await this.#threadUrl(threadId) };
  }

  #deliver(feedback: Feedback, attachments: readonly ToolArguments[]): Promise<z.infer<typeof t3DeliverySchema>> {
    const { target, message, requestId } = feedback;
    if (target.kind === "new") {
      return this.#call(
        "t3_thread_launch",
        {
          projectId: target.projectId,
          title: target.title,
          message,
          attachments,
          clientRequestId: requestId,
          ...(target.model === null ? {} : { modelSelection: target.model }),
        },
        t3DeliverySchema,
        "delivery-unknown",
      );
    }
    return attachments.length === 0
      ? this.#call(
          "t3_thread_send",
          { threadId: target.threadId, message, mode: "auto", clientRequestId: requestId },
          t3DeliverySchema,
          "delivery-unknown",
        )
      : this.#call(
          "t3_thread_send_attachments",
          { threadId: target.threadId, message, attachments },
          t3DeliverySchema,
          "delivery-unknown",
        );
  }

  async #upload(screenshot: string): Promise<ToolArguments> {
    const bytes = Buffer.from(screenshot, "base64");
    const upload = {
      type: "image",
      name: SCREENSHOT_NAME,
      mimeType: SCREENSHOT_TYPE,
      sizeBytes: bytes.byteLength,
    };
    const prepared = await this.#call("t3_attachment_prepare_upload", { upload }, t3UploadSchema);
    const response = await fetch(new URL(prepared.uploadUrl ?? prepared.relativeUrl, this.endpoint), {
      method: "POST",
      headers: { "content-type": SCREENSHOT_TYPE },
      body: bytes,
    }).catch((error: unknown) => {
      throw this.#describe(error);
    });
    if (!response.ok) {
      throw new FeedbackError("refused", `T3 Code did not accept the screenshot (HTTP ${response.status}).`);
    }
    return { id: prepared.attachmentId, ...upload };
  }

  /** The feedback has arrived by now, so a missing link must not look like a failed send. */
  async #threadUrl(threadId: string): Promise<string | null> {
    try {
      const { environmentId } = await this.#call("t3_environment_read", {}, t3EnvironmentSchema);
      return `https://app.t3.codes/threads/${encodeURIComponent(environmentId)}/${encodeURIComponent(threadId)}`;
    } catch (error) {
      this.helperLog.write(`No link to the thread\n${describeError(error)}`);
      return null;
    }
  }

  async #call<Output extends z.ZodType>(
    name: string,
    input: ToolArguments,
    output: Output,
    interrupted: Interruption = "unreachable",
  ): Promise<z.infer<Output>> {
    const client = await this.#openClient();
    const answer = await client
      .callTool({ name, arguments: input }, CallToolResultSchema)
      .catch(async (error: unknown) => {
        await this.#closeClient();
        throw this.#describe(error, interrupted);
      });
    const result = CallToolResultSchema.parse(answer);
    const text = result.content.map((part) => (part.type === "text" ? part.text : "")).join("");
    if (result.isError === true) throw new FeedbackError("refused", `T3 Code refused the request: ${text}`);
    return output.parse(result.structuredContent ?? JSON.parse(text));
  }

  /** Requests that arrive together share one connection. */
  #openClient(): Promise<Client> {
    if (this.#client !== undefined) return this.#client;
    const client = this.#startClient();
    this.#client = client;
    client.catch(() => {
      if (this.#client === client) this.#client = undefined;
    });
    return client;
  }

  async #startClient(): Promise<Client> {
    const token = await this.credentials.read(this.endpoint);
    if (token === null) throw new FeedbackError("not-connected", "Connect to T3 Code first.");
    const client = new Client({ name: "t3-page-feedback", version: VERSION });
    const transport = new StreamableHTTPClientTransport(new URL(this.endpoint), {
      requestInit: { headers: { authorization: `Bearer ${token}` } },
    });
    try {
      await client.connect(transport);
    } catch (error) {
      throw this.#describe(error);
    }
    const server = client.getServerVersion();
    this.helperLog.write(`Connected to ${server?.name} ${server?.version}`);
    return client;
  }

  async #closeClient(): Promise<void> {
    const client = this.#client;
    this.#client = undefined;
    await client?.then(
      (open) => open.close(),
      () => undefined,
    );
  }

  #describe(error: unknown, interrupted: Interruption = "unreachable"): FeedbackError {
    if (error instanceof FeedbackError) return error;
    if (error instanceof StreamableHTTPError && error.code === UNAUTHORIZED) {
      return new FeedbackError("not-connected", "Your T3 Code sign-in has ended. Connect again.", { cause: error });
    }
    return interrupted === "delivery-unknown"
      ? new FeedbackError(
          "delivery-unknown",
          "The connection dropped while sending. Check T3 Code before you send this again.",
          { cause: error },
        )
      : new FeedbackError("unreachable", `T3 Code did not answer at ${this.endpoint}. Check that it is running.`, {
          cause: error,
        });
  }
}
