import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile, stat, statfs, mkdir, rename, writeFile, realpath, lstat } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { totalmem } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { downloadVerifiedArtifact } from '../../engine-management/download-manager.mjs';
import { EngineError } from './zonos3.mjs';
import { guardMachine } from './machine.mjs';

const exec = promisify(execFile);
const manifest = JSON.parse(await readFile(new URL('./voxcpm2-manifest.json', import.meta.url), 'utf8'));
export const VOX_REVISION = '7936080b41163874f38610f46f438e2c0757f9fd';
export const VOX_VERSION = 'voxcpm-2.0.3/torch-2.8.0';
const worker = fileURLToPath(new URL('./voxcpm2-worker.py', import.meta.url));
const fail = (status, message) => { throw new EngineError(status, message); };
/** Plain characters only: curly quotes, the ellipsis character and long dashes can trip the engine's text reader. */
export const plainText = text => String(text).replace(/[“”„«»]/g, '"').replace(/[‘’‚]/g, "'").replace(/…/g, '...').replace(/\s*[–—]\s*/g, ' - ').replace(/\s+/g, ' ').trim();
const receipt = 'wanderhub-voxcpm2.json';
const ownerFile = '.wanderhub-voxcpm2-managed';
async function diskSpace(path) {
  for (let current = resolve(path);;) {
    try { const s = await statfs(current); return Number(s.bavail) * Number(s.bsize); }
    catch { const parent = dirname(current); if (parent === current) return null; current = parent; }
  }
}
async function digest(path) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest('hex');
}
const cleanEnv = env => ({
  PATH: env.PATH ?? '', HOME: env.HOME ?? '', USERPROFILE: env.USERPROFILE ?? '',
  SYSTEMROOT: env.SYSTEMROOT ?? env.SystemRoot ?? '', TEMP: env.TEMP ?? '', TMP: env.TMP ?? '',
  LANG: env.LANG ?? 'en_US.UTF-8', PIP_DISABLE_PIP_VERSION_CHECK: '1', PIP_NO_INPUT: '1',
  PYTHONNOUSERSITE: '1', HF_HUB_OFFLINE: '1', TRANSFORMERS_OFFLINE: '1',
});
async function findPython(platform, env) {
  const candidates = platform === 'win32' ? [['py', ['-3.12']], ['py', ['-3.11']], ['python', []]] : [['python3.12', []], ['python3.11', []], ['python3', []]];
  for (const [command, args] of candidates) {
    try {
      const { stdout } = await exec(command, [...args, '-c', 'import sys; print(sys.version_info.major, sys.version_info.minor)'],
        { env: cleanEnv(env), timeout: 4000, windowsHide: true });
      if (['3 11', '3 12'].includes(stdout.trim())) return { command, args };
    } catch { /* try the next supported interpreter */ }
  }
  return null;
}
function run(command, args, { env, signal, cwd }) {
  signal.throwIfAborted();
  return new Promise((resolveRun, reject) => {
    const child = spawn(command, args, { cwd, env, detached: process.platform !== 'win32', windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
    let tail = '';
    const stop = () => {
      if (!child.pid) return;
      if (process.platform === 'win32') {
        const killer = spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
        killer.on('error', () => child.kill());
      } else {
        try { process.kill(-child.pid, 'SIGTERM'); } catch { /* already stopped */ }
      }
    };
    signal.addEventListener('abort', stop, { once: true });
    child.stderr.on('data', chunk => { tail = (tail + chunk).slice(-2000); });
    child.once('error', reject);
    child.once('close', code => {
      signal.removeEventListener('abort', stop);
      if (signal.aborted) reject(signal.reason);
      else if (code === 0) resolveRun();
      else reject(new Error(tail.trim().split('\n').at(-1) || 'Installation step failed.'));
    });
  });
}
export function createVoxCpm2({ home, platform = process.platform, arch = process.arch, env = process.env,
  fetchFn = fetch, runFn = run, findPythonFn = findPython, files = manifest, diskSpaceFn = diskSpace } = {}) {
  const modelBytes = Object.values(files).reduce((sum, f) => sum + f.size, 0);
  const dir = home ? join(dirname(home), 'voxcpm2') : null;
  const python = dir && join(dir, 'venv', platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
  const model = dir && join(dir, 'model');
  const checked = new Map();
  let invalid = false;
  const supported = (platform === 'win32' && arch === 'x64') || (platform === 'darwin' && arch === 'arm64') || (platform === 'linux' && arch === 'x64');
  async function status() {
    const base = { id: 'voxcpm2', name: 'VoxCPM2', optional: true, dir, version: VOX_VERSION,
      licence: { code: 'Apache-2.0', weights: 'Apache-2.0' }, languages: { verified: ['en', 'tl'], untested: [] },
      verification: 'CPU smoke-tested on Linux with synthetic reference audio. Windows and macOS require validation on the host.',
      detail: 'CPU only. Generation can be slow and needs substantial free memory.' };
    if (!supported || !dir) return { ...base, state: 'unsupported', configured: false, detail: 'A supported local desktop host is required.' };
    const record = await readFile(join(dir, receipt), 'utf8').then(JSON.parse).catch(() => null);
    const ready = !invalid && record?.revision === VOX_REVISION && record?.version === VOX_VERSION &&
      await stat(python).then(s => s.isFile(), () => false) &&
      (await Promise.all(Object.entries(files).map(async ([name, f]) =>
        (await stat(join(model, name)).catch(() => null))?.size === f.size))).every(Boolean);
    if (ready) return { ...base, state: 'ready', configured: true };
    return { ...base, state: 'setup', configured: false, detail: 'Install the optional CPU runtime and pinned model to use VoxCPM2.' };
  }
  async function plan() {
    const current = await status();
    const interpreter = supported && dir ? await findPythonFn(platform, env) : null;
    const freeBytes = dir ? await diskSpaceFn(dirname(home)) : null;
    return { available: supported && !!dir && !!interpreter && current.state !== 'ready' && freeBytes !== null && freeBytes >= 15e9,
      reason: !supported ? 'This host is unsupported.' : current.state === 'ready' ? 'Already installed.' :
        !interpreter ? 'Install Python 3.11 or 3.12 on this computer first.' :
        freeBytes === null || freeBytes < 15e9 ? 'At least 15 GB of free disk space is required.' : null,
      bytes: modelBytes, requiredFreeBytes: 15e9, freeBytes, dir, revision: VOX_REVISION, version: VOX_VERSION,
      memoryBytes: totalmem(), source: 'Hugging Face openbmb/VoxCPM2, PyPI and PyTorch CPU wheels',
      consequence: 'Installs a private Python environment and CPU packages. Model download is about 5 GB. No voice assignments change.' };
  }
  async function install({ signal, stage }) {
    const p = await plan();
    if (!p.available) fail(409, p.reason ?? 'Installation unavailable.');
    const interpreter = await findPythonFn(platform, env);
    if (!interpreter) fail(409, 'Python 3.11 or 3.12 was not found.');
    await mkdir(dirname(dir), { recursive: true, mode: 0o700 });
    const existing = await lstat(dir).catch(error => { if (error.code === 'ENOENT') return null; throw error; });
    if (existing && (!existing.isDirectory() || existing.isSymbolicLink() ||
        !(await readFile(join(dir, ownerFile), 'utf8').then(s => s === 'wanderhub-voxcpm2', () => false))))
      fail(409, 'The target folder is not owned by WanderHub. It was left untouched.');
    if (!existing) {
      await mkdir(dir, { mode: 0o700 });
      await writeFile(join(dir, ownerFile), 'wanderhub-voxcpm2', { flag: 'wx', mode: 0o600 });
    }
    const canonical = path => platform === 'win32' ? path.toLowerCase() : path;
    if (canonical(await realpath(dir)) !== canonical(resolve(dir))) fail(409, 'The managed folder must not be a symbolic link.');
    // Never delete or overwrite existing user files. A partial installation can be retried.
    const options = { env: cleanEnv(env), signal, cwd: dir };
    const step = async (cmd, args) => { signal.throwIfAborted(); await runFn(cmd, args, options); };
    stage('Creating private Python environment', 2);
    await step(interpreter.command, [...interpreter.args, '-m', 'venv', join(dir, 'venv')]);
    stage('Installing PyTorch CPU packages', 8);
    const index = platform === 'darwin' ? 'https://pypi.org/simple' : 'https://download.pytorch.org/whl/cpu';
    await step(python, ['-m', 'pip', 'install', '--no-cache-dir', '--index-url', index, 'torch==2.8.0', 'torchaudio==2.8.0']);
    stage('Installing VoxCPM2 runtime', 20);
    await step(python, ['-m', 'pip', 'install', '--no-cache-dir', '--index-url', 'https://pypi.org/simple',
      'torch==2.8.0', 'torchaudio==2.8.0', 'voxcpm==2.0.3', 'socksio']);
    await step(python, ['-m', 'pip', 'check']);
    await mkdir(model, { recursive: true, mode: 0o700 });
    if (canonical(await realpath(model)) !== canonical(resolve(model))) fail(409, 'The managed model folder must not be a symbolic link.');
    let done = 0, shown = -1;
    for (const [filename, file] of Object.entries(files)) {
      signal.throwIfAborted();
      const target = join(model, filename);
      const existing = await lstat(target).catch(error => { if (error.code === 'ENOENT') return null; throw error; });
      if (existing && (!existing.isFile() || existing.isSymbolicLink() || existing.nlink !== 1))
        fail(409, 'A managed model file is not a regular unshared file. It was left untouched.');
      if (existing?.size === file.size && await digest(target) === file.sha256) {
        done += file.size;
        stage('Reusing verified model files', Math.min(98, 25 + Math.floor(done / modelBytes * 73)));
        continue;
      }
      const artifact = { filename, bytes: file.size, sha256: file.sha256,
        url: 'https://huggingface.co/openbmb/VoxCPM2/resolve/' + VOX_REVISION + '/' + filename };
      const result = await downloadVerifiedArtifact({ artifact, destination: model, fetchFn, signal,
        onProgress: ({ bytes }) => { const percent = 25 + Math.floor((done + bytes) / modelBytes * 73);
          if (percent !== shown) { shown = percent; stage('Downloading and verifying model files', Math.min(98, percent)); } } });
      await rename(result.path, join(model, filename));
      done += file.size;
    }
    const temp = join(dir, receipt + '.' + randomUUID());
    await writeFile(temp, JSON.stringify({ revision: VOX_REVISION, version: VOX_VERSION }), { flag: 'wx', mode: 0o600 });
    await rename(temp, join(dir, receipt));
    invalid = false; checked.clear();
    return status();
  }
  async function synthesize({ ref, items, signal, onEvent = () => {}, timeoutMs = 60 * 60_000 }) {
    const current = await status();
    if (current.state !== 'ready') fail(409, current.detail);
    signal?.throwIfAborted();
    for (const [name, expected] of Object.entries(files)) {
      const path = join(model, name), s = await lstat(path);
      if (!s.isFile() || s.isSymbolicLink() || s.nlink !== 1) fail(409, 'The managed model contains an unexpected file.');
      const key = [s.dev, s.ino, s.size, s.mtimeMs, s.ctimeMs].join(':');
      if (checked.get(path) !== key) {
        if (await digest(path) !== expected.sha256) { invalid = true; fail(409, 'A VoxCPM2 model file failed verification. Reinstall the managed model.'); }
        checked.set(path, key);
      }
      signal?.throwIfAborted();
    }
    const child = spawn(python, [worker], { cwd: dir, env: cleanEnv(env), windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    let buffer = '', tail = '', cancelled = false, stoppedFor = null, killTimer;
    const failedOuts = new Set();
    const stop = () => { child.kill(); killTimer = setTimeout(() => child.kill('SIGKILL'), 3000); };
    const guard = guardMachine({ intervalMs: 2000, timeoutMs, onStop: reason => { stoppedFor = reason; stop(); } });
    const abort = () => { cancelled = true; stop(); };
    signal?.addEventListener('abort', abort, { once: true });
    child.stdout.on('data', chunk => {
      buffer += chunk;
      const lines = buffer.split('\n'); buffer = lines.pop();
      for (const line of lines) { try { const event = JSON.parse(line); if (event.event) { if (event.event === 'failed') failedOuts.add(event.out); onEvent(event); } } catch { /* library output */ } }
    });
    child.stderr.on('data', chunk => { tail = (tail + chunk).slice(-2000); });
    child.stdin.on('error', () => {});
    child.stdin.end(JSON.stringify({ model, ref, items: items.map(i => ({ text: plainText(i.text), seed: i.seed, max_tokens: i.maxTokens, out: i.out, ref: i.ref })) }));
    try {
      const code = await new Promise((resolveExit, reject) => { child.once('error', reject); child.once('close', resolveExit); });
      if (cancelled) throw new EngineError(499, 'Cancelled.', { cancelled: true });
      if (stoppedFor) fail(507, 'Voice generation stopped because ' + stoppedFor + '.');
      if (code !== 0) fail(502, 'VoxCPM2 stopped: ' + (tail.trim().split('\n').at(-1)?.slice(0, 200) || 'worker failed'));
      for (const item of items) if (!failedOuts.has(item.out) && !(await stat(item.out).then(s => s.size > 44, () => false))) fail(502, 'VoxCPM2 did not produce audio.');
    } finally { clearTimeout(killTimer); guard.end(); signal?.removeEventListener('abort', abort); }
  }
  return { status, plan, install, synthesize };
}
