import { randomUUID } from 'node:crypto';

/** One heavy managed inference/install operation at a time; the existing machine/workspace lock remains authoritative across processes. */
export function createResourceManager({ lock, maxConcurrent = 1, maxEstimatedMemoryBytes = null, profile = 'limited-memory-default' } = {}) {
  const leases = new Map();
  if (!Number.isInteger(maxConcurrent) || maxConcurrent < 1) throw new TypeError('maxConcurrent must be a positive integer.');
  function acquire(kind, owner = randomUUID(), { estimatedMemoryBytes = null, signal } = {}) {
    if (signal?.aborted) return { acquired: false, reason: 'cancelled' };
    if (Number.isFinite(maxEstimatedMemoryBytes) && Number.isFinite(estimatedMemoryBytes) && estimatedMemoryBytes > maxEstimatedMemoryBytes)
      return { acquired: false, reason: 'memory-limit', limitBytes: maxEstimatedMemoryBytes };
    if (leases.size >= maxConcurrent) return { acquired: false, reason: 'busy', active: [...leases.values()] };
    if (leases.has(owner)) return { acquired: false, reason: 'duplicate-owner' };
    if (lock && !lock.acquire(kind, owner)) return { acquired: false, reason: 'machine-busy' };
    const lease = { owner, kind, estimatedMemoryBytes, acquiredAt: Date.now(), profile };
    leases.set(owner, lease);
    return { acquired: true, lease };
  }
  function release(owner) {
    if (!leases.has(owner)) return false;
    leases.delete(owner);
    lock?.release(owner);
    return true;
  }
  function heartbeat(owner) { if (leases.has(owner)) lock?.beat(owner); }
  return { acquire, release, heartbeat, active: () => [...leases.values()], profile };
}
