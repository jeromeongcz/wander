import { spawn } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { access, constants, lstat, mkdir, open, realpath, rename, rm, stat, statfs, writeFile } from 'node:fs/promises';
import { RECEIPT } from './zonos3-removal.mjs';
import { matchesCheckpoint } from './zonos3-integrity.mjs';
import { delimiter, join, resolve } from 'node:path';

// Downloading ZONOS3-Mini, only ever after the person confirms it. The code is pinned to the commit this integration was tested with, the Python packages
// come from that commit's lock file, and every model file is checked against its SHA-256 before it is kept.
export const REPOSITORY = 'https://github.com/Zyphra/ZONOS3-Mini.git';
export const COMMIT = '77a3bafdeb2eb2b99d1c15d2bf3339b6062bfc74';
const MODEL_BASE = 'https://huggingface.co/Zyphra/ZONOS3-Mini/resolve/main/gguf/';
export const MODEL_FILES = Object.freeze({
  'backbone-ptq.gguf': { size: 663150624, sha256: '66fceb6d73a8c30bde80249e4112bb308380ab7f3384fa11c8e4048115e4ceec' },
  'spk-encoder.gguf': { size: 45385728, sha256: '9539f340b70be246005403b9c254732e180e85e0b3c57fb1973f0d6bc6c59bdc' },
  'zac-keep2.gguf': { size: 452325440, sha256: '834e5b70b88294afc3c702a478487e0664dcc6b574c16fc6167d72444aabeafd' },
});
const NEEDED_BYTES = 6e9;

async function defaultFindTool(name, env) {
  for (const dir of [...(env.PATH ?? '').split(delimiter), '/opt/homebrew/bin', '/usr/local/bin', '/usr/bin'].filter(Boolean)) {
    const path = join(dir, name);
    if (await access(path, constants.X_OK).then(() => true, () => false)) return path;
  }
  return null;
}
function defaultRun(command, args, { cwd, env, signal }) {
  return new Promise((resolve, reject) => {
    // Its own process group, so cancelling also stops what git or uv started.
    const child = spawn(command, args, { cwd, env, stdio: ['ignore', 'ignore', 'pipe'], detached: true });
    let tail = '';
    const stop = () => { try { process.kill(-child.pid, 'SIGTERM'); } catch { /* already gone */ } };
    if (signal.aborted) stop(); else signal.addEventListener('abort', stop, { once: true });
    child.stderr.on('data', chunk => { tail = (tail + chunk).slice(-2000); });
    child.once('error', reject);
    child.once('close', code => { signal.removeEventListener('abort', stop); if (code === 0) resolve(); else reject(new Error(tail.trim().split('\n').filter(Boolean).pop()?.slice(0, 220) || `${command} stopped`)); });
  });
}

export function createZonos3Installer({ home, env = process.env, run = defaultRun, fetchFn = fetch, files = MODEL_FILES,
  findTool = name => defaultFindTool(name, env), freeBytes = async dir => { const s = await statfs(dir); return s.bavail * s.bsize; } }) {
  const dir = home;
  async function availability() {
    const [git, uv] = await Promise.all([findTool('git'), findTool('uv')]);
    const reason = !git ? 'The download needs git. In Terminal, run: xcode-select --install' : !uv ? 'The download needs uv, a small Python installer. In Terminal, run: brew install uv — then open this page again.' : null;
    return { available: !reason, reason, dir, size: 'about 2.5 GB to download, about 4 GB on disk', git, uv };
  }

  async function fetchModel(name, expected, signal, onBytes) {
    const target = join(dir, 'gguf', name), part = target + '.' + randomUUID() + '.part';
    const existing = await lstat(target).catch(error => { if (error.code === 'ENOENT') return null; throw error; });
    if (existing && (!existing.isFile() || existing.isSymbolicLink() || existing.nlink !== 1))
      throw new Error('The existing checkpoint is not a regular unshared file. It was left untouched.');
    if (await matchesCheckpoint(target, expected)) { onBytes(expected.size); return; }
    const response = await fetchFn(MODEL_BASE + name, { signal, redirect: 'follow' });
    if (!response.ok || !response.body) throw new Error(`${name} could not be downloaded (the server answered ${response.status}).`);
    const hash = createHash('sha256'), handle = await open(part, 'wx', 0o600);
    let size = 0;
    try {
      try {
        for await (const chunk of response.body) {
          signal.throwIfAborted();
          size += chunk.length;
          if (size > expected.size) break;
          hash.update(chunk); await handle.write(chunk); onBytes(chunk.length);
        }
      } finally { await handle.close(); }
    } catch (error) { await rm(part, { force: true }); throw error; }
    if (size !== expected.size || hash.digest('hex') !== expected.sha256) { await rm(part, { force: true }); throw new Error(`${name} is not the expected file, so it was thrown away. Try again later.`); }
    await rename(part, target);
  }

  /** Do the whole download into the app's own folder. stage(text, percent) reports progress. A retry continues with what is already there. */
  async function install({ signal, stage }) {
    const { git, uv } = await availability();
    const src = join(dir, 'src');
    await mkdir(join(dir, 'gguf'), { recursive: true });
    if (await realpath(dir) !== resolve(dir) || await realpath(join(dir, 'gguf')) !== resolve(dir, 'gguf'))
      throw new Error('The managed engine and checkpoint folders cannot be symbolic links.');
    if (await freeBytes(dir) < NEEDED_BYTES) throw new Error('There is not enough free disk space. The voice engine needs about 6 GB free while it installs.');
    const base = { PATH: env.PATH ?? '/usr/bin:/bin:/opt/homebrew/bin:/usr/local/bin', HOME: env.HOME ?? '', TMPDIR: env.TMPDIR ?? '/tmp', LANG: env.LANG ?? 'en_US.UTF-8', GIT_TERMINAL_PROMPT: '0', GIT_LFS_SKIP_SMUDGE: '1' };
    const step = (command, args, cwd, extra = {}) => { signal.throwIfAborted(); return run(command, args, { cwd, env: { ...base, ...extra }, signal }); };
    stage('Downloading the engine code', 2);
    if (!(await stat(join(src, '.git')).catch(() => null))) await step(git, ['clone', '--filter=blob:none', '--no-checkout', REPOSITORY, src], dir);
    await step(git, ['-C', src, 'checkout', '--detach', COMMIT], dir);
    await step(git, ['-C', src, 'submodule', 'update', '--init', '--depth', '1', 'third_party/zyphra-textnorm', 'third_party/fusealign-multilingual'], dir);
    stage('Installing Python and the engine’s packages (several minutes)', 10);
    await step(uv, ['sync', '--locked', '--package', 'zonos3-mlx'], src, { UV_PYTHON_INSTALL_DIR: join(dir, 'uv-python'), UV_CACHE_DIR: join(dir, 'uv-cache'), UV_PYTHON_PREFERENCE: 'only-managed' });
    const total = Object.values(files).reduce((n, f) => n + f.size, 0);
    let done = 0, shown = -1;
    for (const [name, expected] of Object.entries(files)) await fetchModel(name, expected, signal, bytes => {
      done += bytes;
      const percent = 40 + Math.floor(done / total * 58);
      if (percent !== shown) { shown = percent; stage(`Downloading the voice model (${Math.floor(done / total * 100)}%)`, Math.min(98, percent)); }
    });
    const receiptTemp=join(dir,RECEIPT+'.'+randomUUID()+'.tmp');
    await writeFile(receiptTemp,JSON.stringify({owner:'wanderhub-zonos3',files}),{mode:0o600,flag:'wx'});
    await rename(receiptTemp,join(dir,RECEIPT));
    return dir;
  }
  return { availability, install };
}
