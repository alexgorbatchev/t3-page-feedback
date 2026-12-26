import { join } from "node:path";
import { z } from "zod";

const DEFAULT_ENDPOINT = "http://127.0.0.1:3773/mcp";
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

const configSchema = z.object({ endpoint: z.string().optional() });

type Environment = Record<string, string | undefined>;

/** Accepts an address T3 Code can sign in on: https, or http on this machine. */
export function parseEndpoint(value: string): string {
  const url = URL.canParse(value) ? new URL(value) : undefined;
  const isAllowed = url?.protocol === "https:" || (url?.protocol === "http:" && LOOPBACK_HOSTS.has(url.hostname));
  if (url === undefined || !isAllowed) {
    throw new Error(`Use an https:// address, or http:// on this machine: ${value}`);
  }
  return url.href;
}

export function getConfigPath(environment: Environment, home: string): string {
  return join(environment.XDG_CONFIG_HOME ?? join(home, ".config"), "t3-page-feedback", "config.json");
}

export async function readEndpoint(configPath: string): Promise<string> {
  const file = Bun.file(configPath);
  if (!(await file.exists())) return DEFAULT_ENDPOINT;
  const { endpoint } = configSchema.parse(await file.json());
  return endpoint === undefined ? DEFAULT_ENDPOINT : parseEndpoint(endpoint);
}

export async function writeEndpoint(configPath: string, endpoint: string): Promise<void> {
  await Bun.write(configPath, `${JSON.stringify({ endpoint: parseEndpoint(endpoint) }, null, 2)}\n`);
}
