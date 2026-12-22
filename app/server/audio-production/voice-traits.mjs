const NONE = Object.freeze({ gender: null, ageGroup: null, pitchHz: null });
const MIN_HZ = 70, MAX_HZ = 500, CLARITY = 0.5, MIN_FRAMES = 10, SECONDS = 20;

/** The mono 16-bit PCM samples of a WAV file, or null for anything else. */
function samplesOf(wav) {
  if (!Buffer.isBuffer(wav) || wav.length < 44 || wav.toString('ascii', 0, 4) !== 'RIFF' || wav.toString('ascii', 8, 12) !== 'WAVE') return null;
  let rate = 0, offset = 12;
  while (offset + 8 <= wav.length) {
    const id = wav.toString('ascii', offset, offset + 4), size = wav.readUInt32LE(offset + 4), body = offset + 8;
    if (id === 'fmt ') {
      if (wav.readUInt16LE(body) !== 1 || wav.readUInt16LE(body + 2) !== 1 || wav.readUInt16LE(body + 14) !== 16) return null;
      rate = wav.readUInt32LE(body + 4);
    } else if (id === 'data') {
      if (!rate) return null;
      const count = Math.floor(Math.min(size, wav.length - body, rate * SECONDS * 2) / 2), out = new Float32Array(count);
      for (let i = 0; i < count; i++) out[i] = wav.readInt16LE(body + i * 2);
      return { samples: out, rate };
    }
    offset = body + size + (size % 2);
  }
  return null;
}

/**
 * A rule-of-thumb guess of who is speaking from the median speaking pitch: under 165 Hz an adult man, up to 255 Hz an adult woman,
 * above that a child (whose pitch does not say a gender). Noise, silence and anything unreadable give no guess.
 * shortcut: pitch only, so a low-voiced woman or a high-voiced man can be wrong; a trained model is the upgrade if the guesses prove poor.
 */
export function guessTraits(wav) {
  const audio = samplesOf(wav);
  if (!audio) return NONE;
  const { samples, rate } = audio, frame = Math.round(rate * 0.04), minLag = Math.floor(rate / MAX_HZ), maxLag = Math.ceil(rate / MIN_HZ);
  if (samples.length < frame * 2 || frame <= maxLag) return NONE;
  const levels = [];
  for (let start = 0; start + frame <= samples.length; start += frame) {
    let sum = 0; for (let i = 0; i < frame; i++) sum += samples[start + i] ** 2;
    levels.push(Math.sqrt(sum / frame));
  }
  const gate = Math.max(300, 0.1 * Math.max(...levels));
  const pitches = [];
  for (let n = 0; n < levels.length; n++) {
    if (levels[n] < gate) continue;
    const start = n * frame;
    let zero = 0; for (let i = 0; i < frame; i++) zero += samples[start + i] ** 2;
    const corr = new Float64Array(maxLag + 1);
    let best = 0;
    for (let lag = minLag; lag <= maxLag; lag++) {
      let sum = 0; for (let i = 0; i + lag < frame; i++) sum += samples[start + i] * samples[start + i + lag];
      corr[lag] = sum / zero; if (corr[lag] > best) best = corr[lag];
    }
    if (best < CLARITY) continue;
    // The shortest lag that is nearly as strong as the best one, so a repeat of the pitch is not taken for the pitch.
    for (let lag = minLag; lag <= maxLag; lag++) if (corr[lag] >= 0.9 * best && corr[lag] >= corr[lag - 1] && corr[lag] >= (corr[lag + 1] ?? 0)) { pitches.push(rate / lag); break; }
  }
  if (pitches.length < MIN_FRAMES) return NONE;
  pitches.sort((a, b) => a - b);
  const hz = pitches[Math.floor(pitches.length / 2)];
  const pitchHz = Math.round(hz * 10) / 10;
  if (hz < 165) return { gender: 'male', ageGroup: 'adult', pitchHz };
  if (hz <= 255) return { gender: 'female', ageGroup: 'adult', pitchHz };
  return { gender: null, ageGroup: 'child', pitchHz };
}
