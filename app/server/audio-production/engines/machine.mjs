import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const exec = promisify(execFile);

/** Memory pressure (1 normal, 2 warning, 4 critical) and swap in use (MB) on a Mac. Null where this cannot be read, so only the time limit applies. */
export async function readMachine({ platform = process.platform } = {}) {
  if (platform !== 'darwin') return null;
  try {
    const [pressure, swap] = await Promise.all([exec('sysctl', ['-n', 'kern.memorystatus_vm_pressure_level']), exec('sysctl', ['-n', 'vm.swapusage'])]);
    return { pressure: Number(pressure.stdout.trim()) || 1, swapMb: Number(/used = ([\d.]+)M/.exec(swap.stdout)?.[1] ?? 0) };
  } catch { return null; }
}

/**
 * Watches the machine while a heavy engine runs and stops it before the Mac struggles: critical memory pressure at once, warning pressure that
 * lasts, swap growing well past where it started, or too much time. Returns the reason it stopped the work, if it did.
 */
export function guardMachine({ read = readMachine, intervalMs = 2000, warnMs = 10_000, swapGrowthMb = 2048, timeoutMs = 10 * 60_000, onStop }) {
  let stopped = null, timer = null, baseline = null, warnSince = null, busy = false;
  const started = Date.now();
  const stop = reason => { if (stopped) return; stopped = reason; onStop(reason); };
  const tick = async () => {
    if (stopped || busy) return;
    busy = true;
    try {
      if (Date.now() - started > timeoutMs) return stop('it took longer than the time limit');
      const now = await read();
      if (!now) return;
      baseline ??= now.swapMb;
      if (now.pressure >= 4) return stop('the Mac reached critical memory pressure');
      if (now.pressure >= 2) { warnSince ??= Date.now(); if (Date.now() - warnSince >= warnMs) return stop('memory pressure stayed at warning'); } else warnSince = null;
      if (now.swapMb - baseline > swapGrowthMb) stop(`swap use grew by more than ${swapGrowthMb >= 1024 ? Math.round(swapGrowthMb / 102.4) / 10 + ' GB' : swapGrowthMb + ' MB'}`);
    } finally { busy = false; }
  };
  timer = setInterval(() => void tick(), intervalMs);
  void tick();
  return { reason: () => stopped, end() { clearInterval(timer); } };
}
