import { execFile } from 'node:child_process';
import os from 'node:os';
import { statfs } from 'node:fs/promises';
import { cleanEnvironment } from '../platform.mjs';

const GB = 1024 ** 3;
const round1 = n => Math.round(n * 10) / 10;
const NAMES = { darwin: 'macOS', win32: 'Windows', linux: 'Linux' };
/** The ffmpeg filters each feature relies on. A computer whose FFmpeg lacks one loses that feature only. */
const NEEDS = {
  enhance: ['loudnorm', 'highpass', 'acompressor', 'aresample'],
  mix: ['loudnorm', 'sidechaincompress', 'amix', 'afade', 'apad', 'asplit', 'aresample', 'aformat', 'atrim', 'volume'],
  narrate: ['concat', 'apad', 'aresample', 'aformat'],
};
/** What was actually run, by the author, for this release. Nothing else is claimed. */
const TESTED = ['macOS on Apple silicon (an M1 Mac with 16 GB of memory, macOS 26)'];
const NOT_TESTED = ['Windows', 'Linux', 'Macs with an Intel processor'];

const run = (command, args) => new Promise((resolve, reject) => {
  execFile(command, args, { env: cleanEnvironment(), timeout: 10_000, maxBuffer: 4 * 1024 * 1024, windowsHide: true }, (error, stdout, stderr) => error ? reject(error) : resolve(String(stdout) + String(stderr)));
});

/** What this computer can do for Audio Production, found by looking rather than assuming, with plain reasons and a report that can be shared. */
export function createValidation({ store, media, engines, recognizer, platform = process.platform, arch = process.arch, os: osInfo = os, freeDisk = async dir => { const s = await statfs(dir); return s.bavail * s.bsize; }, exec = run, now = () => Date.now() }) {
  const ffmpeg = () => process.env.HYPERFRAMES_FFMPEG_PATH || 'ffmpeg';
  const ffprobe = () => process.env.HYPERFRAMES_FFPROBE_PATH || 'ffprobe';

  async function tool(id, label, command, versionPattern) {
    try { const out = await exec(command, ['-version']); return { id, name: label, state: 'ready', detail: (versionPattern.exec(out)?.[0] ?? `${label} found`) }; }
    catch { return { id, name: label, state: 'missing', detail: `${label} was not found. Install it and restart WanderHub.` }; }
  }
  async function filters() {
    try {
      const out = await exec(ffmpeg(), ['-hide_banner', '-filters']);
      // Older FFmpeg lists three flag columns, newer ones two; a filter line always ends in its inputs and outputs, such as A->A.
      return new Set([...out.matchAll(/^\s*[TSC.]{2,3}\s+(\S+)\s+[AVN|]+->[AVN|]+/gm)].map(m => m[1]));
    } catch { return null; }
  }
  function measured() {
    let rows = [];
    try { rows = store.all('SELECT metrics FROM audio_generations ORDER BY created DESC LIMIT 20'); } catch { /* the library has not made its tables yet */ }
    const parsed = rows.map(r => { try { return JSON.parse(r.metrics); } catch { return {}; } }).filter(m => Number.isFinite(m.rtf) && Number.isFinite(m.load_s));
    if (parsed.length === 0) return null;
    const mean = key => parsed.reduce((n, m) => n + m[key], 0) / parsed.length;
    return { clips: parsed.length, loadSeconds: round1(mean('load_s')), realTimeFactor: round1(mean('rtf')), peakMemoryGb: round1(Math.max(...parsed.map(m => m.mlx_peak_gb ?? 0))) };
  }

  async function report() {
    const [ff, probe, available, engineList, speech, free] = await Promise.all([
      tool('ffmpeg', 'FFmpeg', ffmpeg(), /ffmpeg version \S+/), tool('ffprobe', 'FFprobe', ffprobe(), /ffprobe version \S+/), filters(),
      engines.statusAll().catch(() => []), recognizer?.status?.().catch(() => null) ?? null, freeDisk(media).catch(() => null),
    ]);
    const engine = engineList[0] ?? null, tested = platform === 'darwin' && arch === 'arm64';
    const note = tested ? '' : ' This has not been tested on this kind of computer, so it is expected to work but is not verified.';
    const filterGap = names => available === null ? 'FFmpeg could not list its filters' : names.find(n => !available.has(n));
    const media_ = (id, name, needsFilters, what) => {
      if (ff.state !== 'ready' || probe.state !== 'ready') return { id, name, state: 'unavailable', detail: `${what} needs FFmpeg and FFprobe, which were not found.` };
      const gap = filterGap(needsFilters);
      if (gap) return { id, name, state: 'unavailable', detail: `${what} needs the FFmpeg filter ${gap}, which this FFmpeg does not have. Install a full build of FFmpeg.` };
      return { id, name, state: 'works', detail: `Ready.${note}` };
    };
    const narrate = media_('narrate', 'Narration and dialogue in your voice', NEEDS.narrate, 'Joining narration');
    if (narrate.state === 'works') {
      if (!engine || engine.state === 'unsupported') Object.assign(narrate, { state: 'unavailable', detail: engine?.detail ?? 'No voice engine is available on this computer.' });
      else if (engine.state !== 'ready') Object.assign(narrate, { state: 'needs-setup', detail: engine.detail });
      else narrate.detail = `Ready: ${engine.name}.${note}`;
    }
    const features = [
      media_('upload', 'Recordings, videos and reference samples', [], 'Uploading and analysing'),
      media_('enhance', 'Enhanced copies', NEEDS.enhance, 'Enhancing'),
      media_('mix', 'Mixing with music', NEEDS.mix, 'Mixing'),
      narrate,
      media_('video', 'Using audio in a video', [], 'Using audio in a video'),
      { id: 'recognition', name: 'Placing cues by listening (optional)', state: speech?.engine?.found && speech?.model?.installed ? 'works' : 'needs-setup', detail: speech?.engine?.found && speech?.model?.installed ? 'Ready.' : 'Optional. It needs whisper.cpp and one model file you choose to download.' },
    ];
    const computer = { platform, arch, osName: NAMES[platform] ?? platform, osRelease: osInfo.release(), node: process.version, memoryGb: Math.round(osInfo.totalmem() / GB), cpus: osInfo.cpus().length, diskFreeGb: free == null ? null : round1(free / GB) };
    const warnings = [];
    if (computer.diskFreeGb !== null && computer.diskFreeGb < 10) warnings.push(`Low free disk space (${computer.diskFreeGb} GB). Videos, recordings and mixes need room; WanderHub checks before it accepts a file.`);
    if (engine?.state === 'ready' && computer.memoryGb < 12) warnings.push(`This computer has ${computer.memoryGb} GB of memory. The voice engine needs about 3 GB free, so close other apps before speaking.`);
    const verified = { tested: TESTED, notTested: NOT_TESTED, matchesThisComputer: tested };
    const m = measured();
    const lines = ['Audio Production report', `Made: ${new Date(now()).toISOString()}`, '',
      `Computer: ${computer.osName} ${computer.osRelease}, ${computer.arch}, ${computer.memoryGb} GB memory, ${computer.cpus} processors, Node ${computer.node}`,
      computer.diskFreeGb === null ? 'Free disk space: unknown' : `Free disk space: ${computer.diskFreeGb} GB`, '',
      'Tools:', ...[ff, probe].map(t => `- ${t.name}: ${t.state === 'ready' ? t.detail : 'not found'}`), '', 'Features:', ...features.map(f => `- ${f.name}: ${f.state} (${f.detail})`), '',
      `Tested by the author: ${TESTED.join('; ')}.`, `Not tested: ${NOT_TESTED.join(', ')}.`, `This computer matches what was tested: ${tested ? 'yes' : 'no'}.`,
      m ? `Measured here: ${m.clips} voice clips, engine load ${m.loadSeconds} s, ${m.realTimeFactor}x real time, peak memory ${m.peakMemoryGb} GB.` : 'Measured here: no voice clips made yet.',
      ...(warnings.length ? ['', 'Warnings:', ...warnings.map(w => `- ${w}`)] : [])];
    return { generated: now(), computer, tools: [ff, probe], features, verified, measured: { engine: m }, warnings, text: lines.join('\n') };
  }
  return { report };
}
