/** Stable engine adapter contract and lookup. Optional adapters may be absent without breaking the workspace. */
export function createEngineRegistry(adapters = []) {
  const entries = new Map();
  for (const adapter of adapters) {
    if (!adapter || typeof adapter.id !== 'string' || !adapter.id || entries.has(adapter.id)) throw new TypeError('Engine adapters need unique stable ids.');
    for (const method of ['status', 'capabilities']) if (typeof adapter[method] !== 'function') throw new TypeError(`Engine adapter ${adapter.id} must implement ${method}().`);
    entries.set(adapter.id, Object.freeze(adapter));
  }
  return Object.freeze({
    ids: () => [...entries.keys()],
    get: id => entries.get(id) ?? null,
    list: async () => Promise.all([...entries.values()].map(async adapter => {
      try { return { id: adapter.id, status: await adapter.status(), capabilities: await adapter.capabilities() }; }
      catch (error) { return { id: adapter.id, status: { state: 'unavailable', detail: String(error.message ?? 'Engine status failed.') }, capabilities: await adapter.capabilities() }; }
    })),
  });
}
