import { afterEach, beforeEach, expect, test } from "bun:test";
import { FakeT3Server } from "../../testing/FakeT3Server";
import { signIn } from "../signIn";

let server: FakeT3Server;

beforeEach(() => {
  server = new FakeT3Server();
});

afterEach(() => server.stop());

test("gives up when nobody answers", () => {
  expect(signIn({ endpoint: server.endpoint, openUrl: async () => undefined, timeoutMs: 1 })).rejects.toMatchObject({
    code: "not-connected",
    message: "T3 Code was not approved in time. Try again.",
  });
});

test("serves nothing but the answer to this sign-in", async () => {
  let status = 0;
  await signIn({
    endpoint: server.endpoint,
    timeoutMs: 5_000,
    openUrl: async (url) => {
      ({ status } = await fetch(new URL("/", url.searchParams.get("redirect_uri") ?? "")));
      await fetch(url);
    },
  });
  expect(status).toBe(404);
});
