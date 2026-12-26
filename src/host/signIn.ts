import { auth } from "@modelcontextprotocol/sdk/client/auth.js";
import { FeedbackError } from "../protocol/FeedbackError";
import { T3OAuthProvider } from "./T3OAuthProvider";
import type { SignInOptions } from "./types";

const CALLBACK_PATH = "/callback";

/** Opens T3 Code's approval page and resolves with an access token once the person approves. */
export async function signIn({ endpoint, openUrl, timeoutMs }: SignInOptions): Promise<string> {
  const callback = Promise.withResolvers<URL>();
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      if (url.pathname !== CALLBACK_PATH) return new Response("Not found", { status: 404 });
      // Anything on this machine can call the port, so only this sign-in's own answer counts.
      if (url.searchParams.get("state") !== provider.expectedState) {
        return new Response("This sign-in link has expired. Start again from the extension.", { status: 400 });
      }
      callback.resolve(url);
      return new Response("You can close this tab and go back to the page you were on.");
    },
  });
  const provider = new T3OAuthProvider(`http://127.0.0.1:${server.port}${CALLBACK_PATH}`, openUrl);
  let timer: Timer | undefined;
  try {
    await auth(provider, { serverUrl: endpoint });
    timer = setTimeout(
      () => callback.reject(new FeedbackError("not-connected", "T3 Code was not approved in time. Try again.")),
      timeoutMs,
    );
    const authorizationCode = (await callback.promise).searchParams.get("code");
    if (authorizationCode === null) throw new FeedbackError("not-connected", "Access to T3 Code was not approved.");
    await auth(provider, { serverUrl: endpoint, authorizationCode });
    const tokens = provider.tokens();
    if (tokens === undefined) throw new FeedbackError("not-connected", "T3 Code did not finish the sign-in.");
    return tokens.access_token;
  } finally {
    clearTimeout(timer);
    // Let the browser finish reading the closing message.
    await server.stop();
  }
}
