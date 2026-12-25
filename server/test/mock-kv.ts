/**
 * Lightweight in-memory KVNamespace mock for deterministic Vitest unit tests.
 */
export class MockKVNamespace {
  private readonly store = new Map<string, string>();

  async get(key: string): Promise<string | null> {
    return this.store.get(key) ?? null;
  }

  async put(key: string, value: string): Promise<void> {
    this.store.set(key, value);
  }

  async delete(key: string): Promise<void> {
    this.store.delete(key);
  }

  async list(options?: { prefix?: string; cursor?: string }): Promise<{
    keys: Array<{ name: string }>;
    list_complete: boolean;
    cursor?: string;
  }> {
    const prefix = options?.prefix ?? '';
    const matching = [...this.store.keys()]
      .filter((k) => k.startsWith(prefix))
      .sort()
      .map((name) => ({ name }));

    return {
      keys: matching,
      list_complete: true,
    };
  }

  size(): number {
    return this.store.size;
  }
}

export function createMockKV(): KVNamespace {
  return new MockKVNamespace() as unknown as KVNamespace;
}
