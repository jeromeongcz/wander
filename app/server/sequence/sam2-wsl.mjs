import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { win32, posix } from 'node:path';
import { cleanEnvironment } from '../platform.mjs';

const exec = promisify(execFile);
const distroName = /^Ubuntu(?:[-.][A-Za-z0-9.]+)*$/i;
export const validSam2Distro = value => typeof value === 'string' && value.length <= 80 && distroName.test(value);
export function parseUbuntuDistros(bytes) {
  const text = Buffer.isBuffer(bytes) ? bytes.toString(bytes.includes(0) ? 'utf16le' : 'utf8') : String(bytes);
  return [...new Set(text.replace(/^\uFEFF/, '').replace(/\0/g, '').split(/\r?\n/).map(x => x.trim()).filter(validSam2Distro))];
}
export async function wslExec(args, options = {}) {
  return exec('wsl.exe', args, { windowsHide: true, timeout: 15000, maxBuffer: 32000, env:cleanEnvironment(process.env,'win32'), ...options });
}
export const wslArgs = (distro, args) => {
  if (!validSam2Distro(distro)) throw new TypeError('Choose an installed Ubuntu WSL distribution.');
  return ['--distribution', distro, '--exec', ...args];
};
export async function inspectSam2Wsl(run = wslExec) {
  try {
    const { stdout } = await run(['--list', '--quiet'], { encoding: 'buffer' });
    const distros = await Promise.all(parseUbuntuDistros(stdout).map(async name => {
      try {
        const { stdout } = await run(wslArgs(name, ['python3', '-c',
          'import sys,platform,shutil,venv,ensurepip,json; print(json.dumps([platform.machine(),list(sys.version_info[:3]),bool(shutil.which("git"))]))']));
        const [arch, version, git] = JSON.parse(stdout.trim());
        const ready = arch === 'x86_64' && version[0] === 3 && [10,11,12].includes(version[1]) && git;
        return { name, ready, detail: ready ? 'Ready for CPU runtime setup.' : 'Requires x64 Ubuntu, Python 3.10–3.12, python3-venv and git.' };
      } catch { return { name, ready: false, detail: 'Install python3, python3-venv and git in this Ubuntu distribution, then check again.' }; }
    }));
    return { available: true, distros, detail: distros.length ? 'Select an Ubuntu distribution.' : 'Install Ubuntu in WSL, then check again.' };
  } catch { return { available: false, distros: [], detail: 'WSL is unavailable. Install WSL and Ubuntu from an administrator PowerShell, then check again.' }; }
}

// The Linux supervisor owns only a newly created UUID directory. Cancellation is
// signalled through that directory so the Linux pip process group also stops.
export const WSL_INSTALL = `
import os, sys, uuid, pathlib, shutil, subprocess, signal, time, tempfile
identity, revision = sys.argv[1:3]
assert str(uuid.UUID(identity)) == identity
root = pathlib.Path.home() / ".local/share/wanderhub/sam2"
root.mkdir(parents=True, exist_ok=True)
assert root.resolve() == root
assert shutil.disk_usage(root).free >= 8000000000, "At least 8 GB free space is required"
folder = root / identity
folder.mkdir(mode=0o700)
cancel = folder / "cancel"
try:
    env = dict(os.environ, PYTHONNOUSERSITE="1", PIP_NO_INPUT="1", PIP_CONFIG_FILE="/dev/null", PIP_DISABLE_PIP_VERSION_CHECK="1", SAM2_BUILD_CUDA="0")
    def step(args):
        if cancel.exists(): raise RuntimeError("Cancelled")
        with tempfile.TemporaryFile() as log:
            child = subprocess.Popen(args, env=env, stdout=subprocess.DEVNULL, stderr=log, start_new_session=True)
            while child.poll() is None:
                if cancel.exists():
                    os.killpg(child.pid, signal.SIGTERM)
                    try: child.wait(timeout=5)
                    except subprocess.TimeoutExpired: os.killpg(child.pid, signal.SIGKILL); child.wait()
                    raise RuntimeError("Cancelled")
                time.sleep(.2)
            if child.returncode:
                log.seek(0, 2); log.seek(max(0, log.tell()-1000))
                raise RuntimeError(log.read().decode(errors="replace")[-500:])
    py = str(folder / "venv/bin/python")
    step([sys.executable, "-m", "venv", str(folder / "venv")])
    step([py, "-m", "pip", "install", "--index-url", "https://pypi.org/simple", "setuptools==75.8.0", "wheel==0.45.1"])
    step([py, "-m", "pip", "install", "--index-url", "https://pypi.org/simple", "--extra-index-url", "https://download.pytorch.org/whl/cpu", "torch==2.5.1+cpu", "torchvision==0.20.1+cpu"])
    constraints = folder / "constraints.txt"
    constraints.write_text("torch==2.5.1+cpu\\ntorchvision==0.20.1+cpu\\n")
    step([py, "-m", "pip", "install", "--index-url", "https://pypi.org/simple", "--no-build-isolation", "-c", str(constraints), "git+https://github.com/facebookresearch/sam2.git@" + revision])
    step([py, "-c", "import torch,torchvision,sam2; from sam2.build_sam import build_sam2"])
    (folder / "ready").write_text(revision)
    cancel.unlink(missing_ok=True)
except BaseException:
    shutil.rmtree(folder)
    raise
`;
export const WSL_CANCEL = `
import pathlib, sys, uuid, time
identity = sys.argv[1]
assert str(uuid.UUID(identity)) == identity
folder = pathlib.Path.home() / ".local/share/wanderhub/sam2" / identity
for _ in range(150):
    if folder.is_dir() and folder.resolve() == folder:
        if not (folder / "ready").exists(): (folder / "cancel").touch()
        break
    time.sleep(.1)
`;
export const WSL_PYTHON = `
import pathlib, sys, uuid, os
identity = sys.argv[1]
assert str(uuid.UUID(identity)) == identity
folder = pathlib.Path.home() / ".local/share/wanderhub/sam2" / identity
assert folder.resolve() == folder and (folder / "ready").read_text() == sys.argv[2]
python = str(folder / "venv/bin/python")
os.execv(python, [python, *sys.argv[3:]])
`;

/** Translate only server-owned Windows paths; never accept client paths here. */
export async function mapSam2WslInput(input, distro, worker, run = wslExec) {
  const cache = new Map();
  async function translate(path) {
    if (typeof path !== 'string' || !/^[A-Za-z]:[\\/]/.test(path)) throw new Error('SAM 2 WSL requires files on a Windows drive, such as C:.');
    if (!cache.has(path)) cache.set(path, run(wslArgs(distro, ['wslpath', '-a', '-u', path])).then(({ stdout }) => {
      const result = stdout.trim();
      if (!result.startsWith('/') || result.includes('\n')) throw new Error('Could not translate a Windows path for WSL.');
      return result;
    }));
    return cache.get(path);
  }
  const mapped = { ...input };
  for (const key of ['image','output','checkpoint','framesDir','outputDir']) if (input[key]) mapped[key] = await translate(input[key]);
  if (input.sourceFrames) {
    mapped.sourceFrames = await Promise.all(input.sourceFrames.map(async path => posix.join(await translate(win32.dirname(path)), win32.basename(path))));
  }
  return { input: mapped, worker: await translate(worker) };
}
