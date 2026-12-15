import { analyseFile, run } from '../audio/source-analysis.mjs';

// Quality checks and reference-sample candidates for a recording. Deterministic: FFmpeg measures the file, plain arithmetic does the rest.
// "Speech" here means sound that is clearly louder than the pauses around it. Nothing recognises words or voices, so music or a second
// speaker counts too; the person decides which candidates to keep.
export const ANALYSIS_VERSION = 1;
const FRAME = 0.05;
const MIN_SAMPLE = 5, MAX_SAMPLE = 25, TARGET_SAMPLE = 15, PAD = 0.15, JOIN_GAP = 1.2, MERGE_GAP = 0.35, PAUSE_RUN = 8;
const round = (value, places = 2) => Math.round(value * 10 ** places) / 10 ** places;

/** Loudness (dBFS, RMS) and peak (0 to 1) of every 50 ms frame of mono 16-bit samples. */
export function frameStats(pcm, rate = 16000, frameSeconds = FRAME) {
  const size = Math.max(1, Math.round(rate * frameSeconds)), frames = Math.ceil(pcm.length / size);
  const db = new Float32Array(frames), peak = new Float32Array(frames);
  for (let f = 0; f < frames; f++) {
    let sum = 0, top = 0;
    const from = f * size, to = Math.min(pcm.length, from + size);
    for (let i = from; i < to; i++) { const v = pcm[i] / 32768; sum += v * v; top = Math.max(top, Math.abs(v)); }
    const rms = Math.sqrt(sum / Math.max(1, to - from));
    db[f] = rms > 0 ? Math.max(-100, 20 * Math.log10(rms)) : -100; peak[f] = top;
  }
  return { rate, frameSeconds, db, peak, frames };
}

const percentile = (values, p) => { const sorted = Float32Array.from(values).sort(); return sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))]; };
const median = values => percentile(values, 0.5);

/** Segments of sound, the noise floor and the plain-language warnings for one recording. */
export function assess(stats, { duration, sampleRate, peakDb, clipping }) {
  const { db, frames, frameSeconds } = stats;
  const warnings = [];
  // The voice level is the middle of everything within 30 dB of the loud parts, so one very loud passage does not make normal speech look like a pause.
  const loud = frames ? percentile(db, 0.9) : -100;
  const near = []; for (let f = 0; f < frames; f++) if (db[f] > loud - 30) near.push(db[f]);
  const level = near.length ? median(near) : loud;
  // Pauses are runs of at least 0.4 s clearly below the loud parts. Syllable gaps are too short to count, so continuous speech reports no noise reading.
  const pauseFrames = [];
  for (let f = 0, run = []; f <= frames; f++) {
    if (f < frames && db[f] < level - 8) run.push(f);
    else { if (run.length >= PAUSE_RUN) pauseFrames.push(...run); run = []; }
  }
  const noiseFloorDb = pauseFrames.length ? round(median(pauseFrames.map(f => db[f])), 1) : null;
  const snrDb = noiseFloorDb === null ? null : round(Math.min(90, level - noiseFloorDb), 1);
  const threshold = Math.max((noiseFloorDb ?? -100) + 9, level - 35);
  const segments = [];
  if (level > -70) {
    let start = null, last = null;
    const close = () => { if (start !== null) segments.push([start, last + 1]); start = null; };
    for (let f = 0; f < frames; f++) {
      if (db[f] > threshold) { if (start !== null && f - last - 1 > MERGE_GAP / frameSeconds) close(); if (start === null) start = f; last = f; }
    }
    close();
  }
  const found = segments.filter(([a, b]) => (b - a) * frameSeconds >= 0.3)
    .map(([a, b]) => ({ start: round(a * frameSeconds), end: round(Math.min(duration, b * frameSeconds)) }));
  const speechSeconds = round(found.reduce((n, s) => n + s.end - s.start, 0), 1);

  if (!found.length) warnings.push({ code: 'no-speech', severity: 'error', message: 'No clear sound was found. The recording may be silent or too quiet.' });
  else if (speechSeconds < 6) warnings.push({ code: 'short-speech', severity: 'error', message: `Only ${speechSeconds} seconds of sound. A voice needs at least about 6 seconds, and 20 or more works better.` });
  else if (speechSeconds < 20) warnings.push({ code: 'short-speech', severity: 'warning', message: `${speechSeconds} seconds of sound. 20 seconds or more gives a better match.` });
  if (clipping) warnings.push({ code: 'clipping', severity: 'warning', message: 'The loudest peaks hit the maximum level, so parts may be distorted. Record again a little quieter if you can.' });
  if (found.length && level < -36) warnings.push({ code: 'quiet', severity: 'warning', message: 'The recording is very quiet, so background noise will be more noticeable. Record closer to the microphone if you can.' });
  if (snrDb !== null && snrDb < 10) warnings.push({ code: 'noisy', severity: 'error', message: `Background noise is only ${snrDb} dB below the voice. This is too noisy for a good voice.` });
  else if (snrDb !== null && snrDb < 20) warnings.push({ code: 'noisy', severity: 'warning', message: `Background noise is ${snrDb} dB below the voice. A quieter room gives a cleaner voice.` });
  if (sampleRate && sampleRate < 16000) warnings.push({ code: 'low-rate', severity: 'warning', message: `The sample rate is ${sampleRate} Hz. Higher quality recordings sound closer.` });

  const quality = warnings.some(w => w.severity === 'error') ? 'poor' : warnings.length ? 'usable' : 'good';
  return { quality, warnings, segments: found, speechSeconds, speechLevelDb: frames ? round(level, 1) : null, noiseFloorDb, snrDb, peakDb: peakDb ?? null, clipping: !!clipping };
}

/** Reference-sample windows of 5 to 25 seconds, cut in the pauses, skipping clipped passages, best first. */
export function findSamples(stats, segments, { duration, limit = 8 }) {
  const { db, peak, frameSeconds } = stats;
  const clipped = (from, to) => { let n = 0; for (let f = Math.floor(from / frameSeconds); f < Math.min(peak.length, Math.ceil(to / frameSeconds)); f++) if (peak[f] >= 0.985) n++; return n >= 3; };
  // A very long stretch is cut where it is quietest, near the target length.
  const pieces = [];
  for (const segment of segments) {
    let start = segment.start;
    while (segment.end - start > MAX_SAMPLE) {
      const from = Math.round((start + TARGET_SAMPLE - 3) / frameSeconds), to = Math.round((start + TARGET_SAMPLE + 3) / frameSeconds);
      let cut = Math.round((start + TARGET_SAMPLE) / frameSeconds);
      for (let f = from; f <= to; f++) if (db[f] < db[cut] - 0.01 || (Math.abs(db[f] - db[cut]) <= 0.01 && Math.abs(f - (start + TARGET_SAMPLE) / frameSeconds) < Math.abs(cut - (start + TARGET_SAMPLE) / frameSeconds))) cut = f;
      pieces.push({ start, end: round(cut * frameSeconds) }); start = round(cut * frameSeconds);
    }
    pieces.push({ start, end: segment.end });
  }
  const windows = [];
  for (let i = 0; i < pieces.length;) {
    if (clipped(pieces[i].start, pieces[i].end)) { i++; continue; }
    let end = i;
    while (end + 1 < pieces.length && pieces[end + 1].start - pieces[end].end <= JOIN_GAP && !clipped(pieces[end + 1].start, pieces[end + 1].end)
      && pieces[end + 1].end - pieces[i].start + 2 * PAD <= MAX_SAMPLE) end++;
    const gapBefore = i ? pieces[i].start - pieces[i - 1].end : pieces[i].start, gapAfter = end + 1 < pieces.length ? pieces[end + 1].start - pieces[end].end : duration - pieces[end].end;
    const start = round(Math.max(0, pieces[i].start - Math.min(PAD, gapBefore / 2))), stop = round(Math.min(duration, pieces[end].end + Math.min(PAD, gapAfter / 2)));
    if (stop - start >= MIN_SAMPLE) windows.push({ start, end: stop });
    i = end + 1;
  }
  return windows.map(w => {
    const length = w.end - w.start, score = round(Math.min(1, Math.max(0.2, 1 - Math.abs(length - TARGET_SAMPLE) / TARGET_SAMPLE)));
    return { start: w.start, end: w.end, seconds: round(length, 1), score, note: `${round(length, 0)} seconds of continuous sound, cut in the pauses.` };
  }).sort((a, b) => b.score - a.score || a.start - b.start).slice(0, limit);
}

/** Measure a file: levels and silences from FFmpeg, then loudness frames from a 16 kHz mono decode. onStep(label, index, total) reports progress. */
export async function analyseRecording(path, { duration, sampleRate, signal, onStep = () => {} }) {
  onStep('Measuring levels', 0, 3);
  const measured = await analyseFile(path, { duration, signal });
  onStep('Finding sound', 1, 3);
  const { data } = await run(['-nostdin', '-v', 'error', '-i', path, '-vn', '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], { signal, collect: 'stdout' });
  const pcm = new Int16Array(data.buffer.slice(data.byteOffset, data.byteOffset + (data.length & ~1)));
  onStep('Choosing samples', 2, 3);
  const stats = frameStats(pcm, 16000);
  const verdict = assess(stats, { duration, sampleRate, peakDb: measured.peakDb, clipping: measured.clipping });
  return { version: ANALYSIS_VERSION, ...verdict, meanDb: measured.meanDb, silences: measured.silences, peaks: measured.peaks, candidates: findSamples(stats, verdict.segments, { duration }),
    method: 'Measured with FFmpeg by loudness. Speech is not recognised, so music or a second speaker also counts as sound.' };
}
