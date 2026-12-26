import type { ICredentialStore } from "../host/ICredentialStore";

export class MemoryCredentialStore implements ICredentialStore {
  readonly #values = new Map<string, string>();

  async read(key: string): Promise<string | null> {
    return this.#values.get(key) ?? null;
  }

  async write(key: string, value: string): Promise<void> {
    this.#values.set(key, value);
  }

  async remove(key: string): Promise<void> {
    this.#values.delete(key);
  }
}
