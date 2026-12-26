export type OpenUrl = (url: URL) => Promise<void>;

export type SignInOptions = {
  readonly endpoint: string;
  readonly openUrl: OpenUrl;
  readonly timeoutMs: number;
};
