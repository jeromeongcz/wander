import { randomUUID } from 'node:crypto';
import { totalmem } from 'node:os';

/** A planning ceiling, not a measured model requirement. Unknown estimates remain unknown. */
export function memoryPlanningLimit(totalBytes=totalmem()) {
  return Number.isFinite(totalBytes)&&totalBytes>0?Math.floor(Math.min(totalBytes/2,8*1024**3)):null;
}

/** One heavy managed inference/install operation at a time; the existing machine/workspace lock remains authoritative across processes. */
export function createResourceManager({ lock, maxConcurrent = 1, maxEstimatedMemoryBytes = null, profile = 'limited-memory-default', heartbeatMs=10_000 } = {}) {
  const leases = new Map();
  const timers = new Map();
  if (!Number.isInteger(maxConcurrent) || maxConcurrent < 1) throw new TypeError('maxConcurrent must be a positive integer.');
  function acquire(kind, owner = randomUUID(), { estimatedMemoryBytes = null, signal } = {}) {
    if (signal?.aborted) return { acquired: false, reason: 'cancelled' };
    if (estimatedMemoryBytes!==null&&(!Number.isFinite(estimatedMemoryBytes)||estimatedMemoryBytes<0))
      return { acquired:false, reason:'invalid-estimate' };
    if (Number.isFinite(maxEstimatedMemoryBytes) && Number.isFinite(estimatedMemoryBytes) && estimatedMemoryBytes > maxEstimatedMemoryBytes)
      return { acquired: false, reason: 'memory-limit', limitBytes: maxEstimatedMemoryBytes };
    if (leases.size >= maxConcurrent) return { acquired: false, reason: 'busy', active: [...leases.values()] };
    if (leases.has(owner)) return { acquired: false, reason: 'duplicate-owner' };
    if (lock && !lock.acquire(kind, owner)) return { acquired: false, reason: 'machine-busy' };
    const lease = { owner, kind, estimatedMemoryBytes, acquiredAt: Date.now(), profile };
    leases.set(owner, lease);
    // Long-running workers must retain their cross-process lock even when their caller has no progress callback.
    if(lock&&heartbeatMs>0){
      const timer=setInterval(()=>{try{heartbeat(owner);}catch{/* a later heartbeat can retry */}},heartbeatMs);
      timer.unref?.();timers.set(owner,timer);
    }
    return { acquired: true, lease };
  }
  function release(owner) {
    if (!leases.has(owner)) return false;
    clearInterval(timers.get(owner));timers.delete(owner);
    leases.delete(owner);
    lock?.release(owner);
    return true;
  }
  function heartbeat(owner) { if (leases.has(owner)) lock?.beat(owner); }
  return { acquire, release, heartbeat, active: () => [...leases.values()], profile,
    policy:()=>({profile,maxConcurrent,maxEstimatedMemoryBytes,activeCount:leases.size,estimateRequired:false}) };
}
