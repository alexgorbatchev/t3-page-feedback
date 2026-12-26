import type { OAuthClientProvider } from "@modelcontextprotocol/sdk/client/auth.js";
import type {
  OAuthClientInformationMixed,
  OAuthClientMetadata,
  OAuthTokens,
} from "@modelcontextprotocol/sdk/shared/auth.js";
import type { OpenUrl } from "./types";

/** Holds the state of one sign-in to a T3 Code server. The caller keeps the tokens it ends with. */
export class T3OAuthProvider implements OAuthClientProvider {
  readonly expectedState = crypto.randomUUID();
  #codeVerifier: string | undefined;
  #client: OAuthClientInformationMixed | undefined;
  #tokens: OAuthTokens | undefined;

  constructor(
    readonly redirectUrl: string,
    private readonly openUrl: OpenUrl,
  ) {}

  get clientMetadata(): OAuthClientMetadata {
    return {
      client_name: "T3 Page Feedback",
      redirect_uris: [this.redirectUrl],
      grant_types: ["authorization_code"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    };
  }

  state(): string {
    return this.expectedState;
  }

  clientInformation(): OAuthClientInformationMixed | undefined {
    return this.#client;
  }

  saveClientInformation(information: OAuthClientInformationMixed): void {
    this.#client = information;
  }

  tokens(): OAuthTokens | undefined {
    return this.#tokens;
  }

  saveTokens(tokens: OAuthTokens): void {
    this.#tokens = tokens;
  }

  redirectToAuthorization(url: URL): Promise<void> {
    return this.openUrl(url);
  }

  saveCodeVerifier(codeVerifier: string): void {
    this.#codeVerifier = codeVerifier;
  }

  codeVerifier(): string {
    if (this.#codeVerifier === undefined) throw new Error("No sign-in is in progress.");
    return this.#codeVerifier;
  }
}
