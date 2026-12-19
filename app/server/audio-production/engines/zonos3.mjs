import { spawn } from 'node:child_process';
import { access, constants, readdir, readFile, realpath, stat } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { guardMachine, readMachine as defaultRead } from './machine.mjs';
import { MODEL_FILES } from './zonos3-install.mjs';
import { RECEIPT } from './zonos3-removal.mjs';
import { matchesCheckpoint } from './zonos3-integrity.mjs';

// ZONOS3-Mini (MLX) as an optional local voice engine. WanderHub uses the folder the person chose, or one it finds in a few known places, and downloads the
// engine only when the person confirms that (see zonos3-install.mjs). Each job runs in its own worker process, so the model is unloaded, and its memory returned to the Mac, when the job ends.
export const EXPECTED_FILES = Object.freeze({ 'backbone-ptq.gguf': 663150624, 'spk-encoder.gguf': 45385728, 'zac-keep2.gguf': 452325440 });
const WORKER = fileURLToPath(new URL('./zonos3-worker.py', import.meta.url));
const KEY = 'zonos3Dir', AUTO_OFF = 'zonos3AutoOff', AUTHORIZED = 'zonos3AuthorizedDir';
const LANGUAGES = { en: 'en_us', tl: 'tl' };

export class EngineError extends Error { constructor(status, message, extra = {}) { super(message); this.status = status; Object.assign(this, extra); } }
const fail = (status, message) => { throw new EngineError(status, message); };

export function createZonos3({ settings, env = process.env, platform = process.platform, arch = process.arch, readMachine = defaultRead, spawnFn = spawn, pollMs = 2000, timeoutMs = 10 * 60_000, searchRoots = [], expected = EXPECTED_FILES }) {
  const folder = () => settings.get(KEY) ?? env.WANDERHUB_ZONOS3_DIR ?? null;
  const verified = new Map();
  const python = dir => join(dir, 'src', '.venv', 'bin', 'python');
  async function problemsIn(dir) {
    const problems = [];
    for (const [name, size] of Object.entries(expected)) {
      const found = await stat(join(dir, 'gguf', name)).catch(() => null);
      if (!found) problems.push(`${name} is missing`); else if (found.size !== size) problems.push(`${name} has the wrong size`);
      else if (expected === EXPECTED_FILES && MODEL_FILES[name] && await stat(join(dir, RECEIPT)).catch(() => null)) {
        const key = [found.dev, found.ino, found.size, found.mtimeMs, found.ctimeMs].join(':');
        const path = join(dir, 'gguf', name);
        if (verified.get(path) !== key) {
          if (await matchesCheckpoint(path, MODEL_FILES[name])) verified.set(path, key);
          else { verified.delete(path); problems.push(`${name} failed its integrity check; reinstall the managed model`); }
        }
      }
    }
    if (!(await access(python(dir), constants.X_OK).then(() => true, () => false))) problems.push('src/.venv/bin/python was not found');
    return problems;
  }
  /** Look in the known places, and one folder below each, for a complete engine. */
  async function detect() {
    for (const root of searchRoots) {
      const children = (await readdir(root, { withFileTypes: true }).catch(() => [])).filter(e => e.isDirectory() && !e.name.startsWith('.')).slice(0, 100).map(e => join(root, e.name)).sort();
      for (const dir of [root, ...children]) if ((await problemsIn(dir)).length === 0) return dir;
    }
    return null;
  }

  async function status() {
    const base = { id: 'zonos3', name: 'ZONOS3-Mini', optional: true, licence: { code: 'MIT', weights: 'Apache-2.0' }, languages: { verified: ['en'], untested: ['tl'] },
      verification: 'Managed checkpoints are checked against SHA-256. External folders are checked by file size only. Nothing is downloaded until you confirm it.' };
    if (platform !== 'darwin' || arch !== 'arm64') return { ...base, state: 'unsupported', configured: false, dir: null, detail: 'ZONOS3-Mini runs through MLX, which needs a Mac with Apple silicon. This computer cannot run it.' };
    const chosen = folder(), dir = chosen ?? (settings.get(AUTO_OFF) ? null : await detect());
    const detected = !chosen && !!dir;
    if (!dir) return { ...base, state: 'setup', configured: false, detected, dir: null, detail: 'ZONOS3-Mini was not found on this Mac. Download it below, or enter the folder that already holds it.' };
    const problems = await problemsIn(dir);
    if (problems.length) return { ...base, state: 'setup', configured: true, detected, dir, detail: `The folder is not complete: ${problems.join('; ')}.` };
    const canonical=await realpath(dir);
    if(settings.get(AUTHORIZED)!==canonical)return { ...base, state: 'setup', configured: !!chosen, detected, dir, authorizationRequired: true,
      detail: 'Found a complete engine folder. On this computer, use Authorize this folder before running it. Remote access cannot authorize executable folders.' };
    return { ...base, state: 'ready', configured: true, detected, dir, version: await version(dir), detail: 'Authorized on this computer.' + ' Runs on this Mac only, loads when a job starts and unloads when it ends.' };
  }
  async function version(dir) {
    try {
      const head = (await readFile(join(dir, 'src', '.git', 'HEAD'), 'utf8')).trim();
      const sha = head.startsWith('ref:') ? (await readFile(join(dir, 'src', '.git', head.slice(5).trim()), 'utf8')).trim() : head;
      return /^[0-9a-f]{7,40}$/.test(sha) ? sha.slice(0, 12) : null;
    } catch { return null; }
  }
  async function setDir(path) {
    if (path === null || path === '') { settings.set(KEY, null); settings.set(AUTO_OFF, true); settings.set(AUTHORIZED, null); return status(); }
    if (typeof path !== 'string' || !isAbsolute(path) || path.includes('\0')) fail(400, 'Use the full path of the engine folder (an absolute path).');
    const found = await stat(path).catch(() => null);
    if (!found) fail(404, 'That folder was not found.');
    if (!found.isDirectory()) fail(400, 'That is a file, not a folder.');
    const canonical=await realpath(path);
    settings.set(KEY, path); settings.set(AUTO_OFF, null); settings.set(AUTHORIZED, canonical);
    return status();
  }
  /** Forget a disconnect and look in the known places again. */
  async function findAgain() { settings.set(KEY, null); settings.set(AUTO_OFF, null); settings.set(AUTHORIZED, null); return status(); }

  /** Run the worker on the given items. onEvent receives each JSON line the worker prints. Rejects with a plain reason; resolves with every event. */
  async function synthesize({ ref, items, onEvent = () => {}, signal, timeoutMs: limit = timeoutMs }) {
    const current = await status();
    if (current.state !== 'ready') fail(409, current.detail);
    const job = { gguf: join(current.dir, 'gguf'), ref, items: items.map(i => ({ text: i.text, language: LANGUAGES[i.language] ?? fail(400, 'That language is not available.'), seed: i.seed ?? 23, max_tokens: i.maxTokens, out: i.out, ...(i.ref ? { ref: i.ref } : {}) })) };
    // The worker gets only what it needs, never the app's secrets or keys.
    const environment = { PATH: env.PATH ?? '/usr/bin:/bin', HOME: env.HOME ?? '', TMPDIR: env.TMPDIR ?? '/tmp', LANG: env.LANG ?? 'en_US.UTF-8', HF_HUB_OFFLINE: '1', TRANSFORMERS_OFFLINE: '1', UV_OFFLINE: '1', OMP_NUM_THREADS: '2' };
    const child = spawnFn(python(current.dir), [WORKER, JSON.stringify(job)], { cwd: current.dir, env: environment, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    const events = [];
    let tail = '', buffer = '', stoppedFor = null, cancelled = false, killTimer = null;
    const stop = () => { if (child.exitCode === null && child.signalCode === null) { child.kill('SIGTERM'); killTimer = setTimeout(() => child.kill('SIGKILL'), 3000); } };
    const guard = guardMachine({ read: () => readMachine({ platform }), intervalMs: pollMs, timeoutMs: limit, onStop: reason => { stoppedFor = reason; stop(); } });
    const onAbort = () => { cancelled = true; stop(); };
    if (signal?.aborted) onAbort(); else signal?.addEventListener('abort', onAbort, { once: true });
    child.stdout.on('data', chunk => {
      buffer += chunk;
      const lines = buffer.split('\n'); buffer = lines.pop();
      for (const line of lines) { if (!line.startsWith('{')) continue; try { const event = JSON.parse(line); events.push(event); onEvent(event); } catch { /* not a protocol line */ } }
    });
    child.stderr.on('data', chunk => { tail = (tail + chunk).slice(-4000); });
    try {
      const code = await new Promise((resolve, reject) => { child.once('error', reject); child.once('close', (c, s) => resolve(c ?? (s ? 1 : 0))); });
      if (cancelled) throw new EngineError(499, 'Cancelled.', { cancelled: true });
      if (stoppedFor) throw new EngineError(507, `The voice engine was stopped because ${stoppedFor}. Close other apps and try again.`);
      if (code !== 0) { const last = tail.trim().split('\n').filter(Boolean).pop(); throw new EngineError(502, `The voice engine stopped${last ? `: ${last.slice(0, 200)}` : '.'}`); }
      for (const item of items) if (!(await stat(item.out).then(s => s.size > 44, () => false))) fail(502, 'The voice engine finished but did not produce an audio file.');
      return events;
    } finally { clearTimeout(killTimer); guard.end(); signal?.removeEventListener('abort', onAbort); }
  }
  return { status, setDir, findAgain, synthesize, folder };
}
