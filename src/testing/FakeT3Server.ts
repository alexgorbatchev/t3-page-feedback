import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";

export type FakeThread = {
  readonly threadId: string;
  readonly projectId: string;
  readonly title: string;
  readonly status: string;
  readonly updatedAt: string;
  readonly parentThreadId: string | null;
  settled: boolean;
};

export type FakeDelivery = {
  readonly tool: string;
  readonly threadId: string;
  readonly message: string;
  readonly attachmentIds: readonly string[];
};

type PendingApproval = { readonly challenge: string; readonly redirectUri: string };
type RouteHandler = (request: Request, url: URL) => Response | Promise<Response>;

const PAGE_SIZE = 2;
const attachmentsSchema = z.array(z.looseObject({ id: z.string() })).optional();

function answer(value: Record<string, unknown>): CallToolResult {
  return { content: [{ type: "text", text: JSON.stringify(value) }], structuredContent: value };
}

/**
 * Stands in for T3 Code 0.1.13's MCP endpoint: the same sign-in, the same refusal of browser origins and the tools
 * the helper calls. Lists use tiny pages so that paging is always exercised.
 */
export class FakeT3Server {
  readonly deliveries: FakeDelivery[] = [];
  readonly uploads = new Map<string, Uint8Array>();
  readonly launches = new Map<string, string>();
  readonly tokens = new Set<string>();
  readonly projects = [
    { id: "project-shop", title: "shop", repositoryIdentity: { canonicalKey: "github.com/acme/shop" } },
    { id: "project-old", title: "old", repositoryIdentity: null, archivedAt: "2026-01-01T00:00:00.000Z" },
    { id: "project-admin", title: "admin", repositoryIdentity: null },
  ];
  readonly threads: FakeThread[] = [
    {
      threadId: "thread-search",
      projectId: "project-shop",
      title: "Rebuild search",
      status: "running",
      updatedAt: "2026-12-19T10:00:00.000Z",
      parentThreadId: null,
      settled: false,
    },
    {
      threadId: "thread-child",
      projectId: "project-shop",
      title: "Review search",
      status: "running",
      updatedAt: "2026-12-19T11:00:00.000Z",
      parentThreadId: "thread-search",
      settled: false,
    },
    {
      threadId: "thread-cart",
      projectId: "project-shop",
      title: "Fix the cart total",
      status: "completed",
      updatedAt: "2026-12-20T10:00:00.000Z",
      parentThreadId: null,
      settled: false,
    },
  ];
  isApproving = true;
  /** Ends the connection after a delivery is accepted and before it is confirmed. */
  shouldDropDeliveries = false;
  /** Deliveries wait for this before they are confirmed. */
  confirmation: Promise<void> = Promise.resolve();
  readonly #approvals = new Map<string, PendingApproval>();
  readonly #server: Bun.Server<undefined>;
  readonly #routes: Record<string, RouteHandler> = {
    "/mcp": (request) => this.#serveMcp(request),
    "/.well-known/oauth-protected-resource/mcp": () =>
      Response.json({ resource: this.endpoint, authorization_servers: [this.origin] }),
    "/.well-known/oauth-authorization-server": () =>
      Response.json({
        issuer: this.origin,
        authorization_endpoint: `${this.origin}/oauth/mcp/authorize`,
        token_endpoint: `${this.origin}/oauth/mcp/token`,
        registration_endpoint: `${this.origin}/oauth/mcp/register`,
        response_types_supported: ["code"],
        code_challenge_methods_supported: ["S256"],
        token_endpoint_auth_methods_supported: ["none"],
      }),
    "/oauth/mcp/register": async (request) =>
      Response.json(
        { ...z.looseObject({}).parse(await request.json()), client_id: "client", token_endpoint_auth_method: "none" },
        { status: 201 },
      ),
    "/oauth/mcp/authorize": (_request, url) => this.#authorize(url),
    "/oauth/mcp/token": (request) => this.#exchange(request),
    "/oauth/mcp/revoke": async (request) => {
      this.tokens.delete(new URLSearchParams(await request.text()).get("token") ?? "");
      return new Response();
    },
  };

  constructor() {
    this.#server = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      fetch: (request) => {
        const url = new URL(request.url);
        if (url.pathname.startsWith("/upload/")) return this.#receiveUpload(request, url);
        return this.#routes[url.pathname]?.(request, url) ?? new Response("Not found", { status: 404 });
      },
    });
  }

  get origin(): string {
    return `http://127.0.0.1:${this.#server.port}`;
  }

  get endpoint(): string {
    return `${this.origin}/mcp`;
  }

  stop(): Promise<void> {
    return this.#server.stop(true);
  }

  #authorize(url: URL): Response {
    const redirect = new URL(url.searchParams.get("redirect_uri") ?? "");
    redirect.searchParams.set("state", url.searchParams.get("state") ?? "");
    if (this.isApproving) {
      const code = randomUUID();
      this.#approvals.set(code, {
        challenge: url.searchParams.get("code_challenge") ?? "",
        redirectUri: url.searchParams.get("redirect_uri") ?? "",
      });
      redirect.searchParams.set("code", code);
    } else {
      redirect.searchParams.set("error", "access_denied");
    }
    return Response.redirect(redirect.href);
  }

  async #exchange(request: Request): Promise<Response> {
    const form = new URLSearchParams(await request.text());
    const approval = this.#approvals.get(form.get("code") ?? "");
    this.#approvals.delete(form.get("code") ?? "");
    const challenge = createHash("sha256")
      .update(form.get("code_verifier") ?? "")
      .digest("base64url");
    if (approval?.challenge !== challenge || approval.redirectUri !== form.get("redirect_uri")) {
      return Response.json({ error: "invalid_grant" }, { status: 400 });
    }
    const token = randomUUID();
    this.tokens.add(token);
    return Response.json({ access_token: token, token_type: "Bearer", expires_in: 3600 });
  }

  async #receiveUpload(request: Request, url: URL): Promise<Response> {
    this.uploads.set(url.pathname.slice("/upload/".length), await request.bytes());
    return new Response(null, { status: 204 });
  }

  async #serveMcp(request: Request): Promise<Response> {
    if (request.headers.has("origin")) return new Response(null, { status: 403 });
    if (!this.tokens.has(request.headers.get("authorization")?.replace("Bearer ", "") ?? "")) {
      return Response.json({ error: "invalid_mcp_credential" }, { status: 401 });
    }
    if (request.method !== "POST") return new Response(null, { status: 405 });
    const transport = new WebStandardStreamableHTTPServerTransport({ enableJsonResponse: true });
    await this.#createMcpServer().connect(transport);
    const deliveryCount = this.deliveries.length;
    const response = await transport.handleRequest(request);
    return this.shouldDropDeliveries && this.deliveries.length > deliveryCount
      ? new Response(null, { status: 502 })
      : response;
  }

  #page<Entry>(entries: readonly Entry[], cursor = 0): Record<string, unknown> {
    const end = cursor + PAGE_SIZE;
    return { entries: entries.slice(cursor, end), nextCursor: end < entries.length ? end : null };
  }

  #createMcpServer(): McpServer {
    const server = new McpServer({ name: "T3 Code", version: "0.1.13" });
    server.registerTool("t3_environment_read", {}, () => answer({ environmentId: "environment" }));
    server.registerTool(
      "t3_project_list",
      { inputSchema: { cursor: z.number().optional(), limit: z.number().optional() } },
      ({ cursor }) => {
        const { entries, nextCursor } = this.#page(this.projects, cursor);
        return answer({ projects: entries, nextCursor });
      },
    );
    server.registerTool(
      "t3_thread_list",
      {
        inputSchema: {
          projectId: z.string(),
          settled: z.boolean(),
          cursor: z.number().optional(),
          limit: z.number().optional(),
        },
      },
      ({ projectId, settled, cursor }) => {
        const threads = this.threads.filter((thread) => thread.projectId === projectId && thread.settled === settled);
        const { entries, nextCursor } = this.#page(threads, cursor);
        return answer({ threads: entries, nextCursor });
      },
    );
    server.registerTool(
      "t3_attachment_prepare_upload",
      {
        inputSchema: {
          upload: z.object({ type: z.string(), name: z.string(), mimeType: z.string(), sizeBytes: z.number() }),
        },
      },
      () => {
        const attachmentId = randomUUID();
        const relativeUrl = `/upload/${attachmentId}`;
        return answer({ attachmentId, relativeUrl, uploadUrl: `${this.origin}${relativeUrl}` });
      },
    );
    server.registerTool(
      "t3_thread_launch",
      {
        inputSchema: {
          projectId: z.string(),
          title: z.string(),
          message: z.string(),
          clientRequestId: z.string(),
          attachments: attachmentsSchema,
        },
      },
      ({ projectId, title, message, clientRequestId, attachments }) => {
        const existing = this.launches.get(clientRequestId);
        if (existing !== undefined) return answer({ threadId: existing });
        const threadId = `thread-${this.threads.length + 1}`;
        this.launches.set(clientRequestId, threadId);
        this.threads.push({
          threadId,
          projectId,
          title,
          status: "running",
          updatedAt: new Date().toISOString(),
          parentThreadId: null,
          settled: false,
        });
        return this.#deliver("t3_thread_launch", threadId, message, attachments);
      },
    );
    server.registerTool(
      "t3_thread_send",
      {
        inputSchema: { threadId: z.string(), message: z.string(), mode: z.string(), clientRequestId: z.string() },
      },
      ({ threadId, message }) => this.#deliver("t3_thread_send", threadId, message),
    );
    server.registerTool(
      "t3_thread_send_attachments",
      { inputSchema: { threadId: z.string(), message: z.string(), attachments: attachmentsSchema } },
      ({ threadId, message, attachments }) =>
        this.#deliver("t3_thread_send_attachments", threadId, message, attachments),
    );
    return server;
  }

  async #deliver(
    tool: string,
    threadId: string,
    message: string,
    attachments: z.infer<typeof attachmentsSchema> = [],
  ): Promise<CallToolResult> {
    this.deliveries.push({ tool, threadId, message, attachmentIds: attachments.map((attachment) => attachment.id) });
    await this.confirmation;
    return answer({ threadId });
  }
}
