import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { cleanEnvironment } from '../platform.mjs';

const exec = promisify(execFile);
export const validWindowsDevice = device => device === 'cpu' || device === 'cuda';
export async function inspectSam2Windows(run = async (command, args) =>
  exec(command, args, { windowsHide:true, timeout:15000, maxBuffer:16000, env:cleanEnvironment(process.env,'win32') })) {
  let python = null, git = false, gpu = null;
  try { python = (await run('py', ['-3.11','-c','import sys; print(".".join(map(str,sys.version_info[:3])))'])).stdout.trim(); } catch {}
  try { await run('git', ['--version']); git = true; } catch {}
  try { gpu = (await run('nvidia-smi', ['--query-gpu=name,driver_version','--format=csv,noheader'])).stdout.trim() || null; } catch {}
  const ready = /^3\.11\.\d+$/.test(python ?? '') && git;
  return { ready, python, git, gpu, detail:ready
    ? 'Python 3.11 and git are available. NVIDIA CUDA requires a compatible driver and a successful PyTorch check.'
    : 'Install Python 3.11 with the Windows Python launcher and Git, then check again.' };
}
