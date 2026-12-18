import { cpus, freemem, hostname, platform, release, totalmem } from 'node:os';
import { createHash } from 'node:crypto';
import { statfs } from 'node:fs/promises';

/** Returns only host facts available through Node. GPU/accelerator facts remain unknown until a validated probe exists. */
export async function detectHardware({ os = { cpus, freemem, hostname, platform, release, totalmem }, architecture = process.arch, storagePath = null, diskUsage = statfs } = {}) {
  const cpuList = os.cpus?.() ?? [];
  const totalMemoryBytes = Number(os.totalmem?.());
  const availableMemoryBytes = Number(os.freemem?.());
  const base = {
    machine: os.hostname?.() ?? null,
    platform: os.platform?.() ?? null,
    osVersion: os.release?.() ?? null,
    architecture,
    cpuModel: cpuList[0]?.model ?? null,
    cpuCount: cpuList.length || null,
    totalMemoryBytes: Number.isFinite(totalMemoryBytes) ? totalMemoryBytes : null,
    availableMemoryBytes: Number.isFinite(availableMemoryBytes) ? availableMemoryBytes : null,
    gpu: null,
    acceleration: { metal: unknown, cuda: unknown, vulkan: unknown, rocm: unknown, coreml: unknown },
    storagePath,
    availableDiskBytes: null,
    validation: 'unvalidated',
  };
  if (storagePath) {
    try {
      const info = await diskUsage(storagePath);
      base.availableDiskBytes = Number(info.bavail) * Number(info.bsize);
      if (!Number.isFinite(base.availableDiskBytes)) base.availableDiskBytes = null;
    } catch { /* missing/unmounted storage is reported as unknown */ }
  }
  const fingerprintSource = [base.platform, base.osVersion, base.architecture, base.cpuModel, base.totalMemoryBytes].join('|');
  return Object.freeze({ ...base, fingerprint: createHash('sha256').update(fingerprintSource).digest('hex') });
}

const unknown = 'unknown';
