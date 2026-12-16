import { chmod, mkdir, truncate, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { EXPECTED_FILES } from '../../app/server/audio-production/engines/zonos3.mjs';

/** The stand-in "python" is a shell script, so tests that use it are skipped on Windows (where the real engine is unavailable anyway). */
export const NO_SHELL = process.platform === 'win32' ? 'the stand-in voice engine is a shell script' : false;

/** A stand-in for the engine folder: the three model files at their real sizes (sparse), and a "python" that runs a fake worker with the real protocol. */
export async function fakeEngine(root) {
  const dir = join(root, 'zonos3');
  await mkdir(join(dir, 'gguf'), { recursive: true });
  await mkdir(join(dir, 'src', '.venv', 'bin'), { recursive: true });
  for (const [name, size] of Object.entries(EXPECTED_FILES)) { const file = join(dir, 'gguf', name); await writeFile(file, ''); await truncate(file, size); }
  const worker = join(root, 'fake-worker.mjs'), pidFile = join(root, 'worker.pid'), modeFile = join(root, 'worker.mode');
  await writeFile(worker, `
import { writeFileSync, renameSync, existsSync, readFileSync } from 'node:fs';
const job = JSON.parse(process.argv[3]);
const say = (event, fields = {}) => console.log(JSON.stringify({ event, ...fields }));
writeFileSync(${JSON.stringify(pidFile)}, String(process.pid));
say('loaded', { load_s: 0.1, mlx_peak_gb: 1.5, peak_rss_gb: 2, saw_secret: !!process.env.WANDERHUB_TEST_SECRET, offline: process.env.HF_HUB_OFFLINE });
say('ref_embedding', { seconds: 0.1 });
const { wavOf } = await import(${JSON.stringify(new URL('./synthetic-recording.mjs', import.meta.url).href)});
for (const item of job.items) {
  const forced = existsSync(${JSON.stringify(modeFile)}) ? readFileSync(${JSON.stringify(modeFile)}, 'utf8') : '';
  if (item.text.includes('MODE:crash') || forced === 'crash') { console.error('Traceback: the model file is broken'); process.exit(1); }
  if (item.text.includes('MODE:slow') || forced === 'slow') await new Promise(r => setTimeout(r, 60000));
  if (!item.text.includes('MODE:nofile')) { writeFileSync(item.out + '.part', wavOf([['tone', 2]], 24000)); renameSync(item.out + '.part', item.out); }
  say('done', { out: item.out, ref: item.ref ?? job.ref, gen_s: 0.5, audio_s: 2, rtf: 0.25, mlx_peak_gb: 1.6, peak_rss_gb: 2.1 });
}
`);
  const python = join(dir, 'src', '.venv', 'bin', 'python');
  await writeFile(python, `#!/bin/sh\nexec node ${JSON.stringify(worker)} "$@"\n`);
  await chmod(python, 0o755);
  /** Make every sentence crash or hang from now on, whatever its words; an empty string goes back to normal. */
  const force = mode => writeFile(modeFile, mode);
  return { dir, pidFile, force };
}
