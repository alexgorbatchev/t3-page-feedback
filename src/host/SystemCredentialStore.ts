import type { ICredentialStore } from "./ICredentialStore";

const SERVICE = "t3-page-feedback";

/** Keeps sign-ins in the operating system's credential store, never in a file. */
export class SystemCredentialStore implements ICredentialStore {
  read(key: string): Promise<string | null> {
    return Bun.secrets.get({ service: SERVICE, name: key });
  }

  async write(key: string, value: string): Promise<void> {
    await Bun.secrets.set({ service: SERVICE, name: key, value });
  }

  async remove(key: string): Promise<void> {
    await Bun.secrets.delete({ service: SERVICE, name: key });
  }
}
