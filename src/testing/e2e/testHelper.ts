import { serveBrowser } from "../../host/serveBrowser";
import { T3Connection } from "../../host/T3Connection";
import { MemoryCredentialStore } from "../MemoryCredentialStore";

// The real helper, except that it approves its own sign-in and leaves the person's credential store alone.
const [endpoint = ""] = Bun.argv.slice(2);
const connection = new T3Connection(
  endpoint,
  new MemoryCredentialStore(),
  async (url) => {
    await fetch(url);
  },
  { write: () => undefined },
);
await serveBrowser(Bun.stdin.stream(), (bytes) => Bun.write(Bun.stdout, bytes), connection, { write: () => undefined });
process.exit(0);
