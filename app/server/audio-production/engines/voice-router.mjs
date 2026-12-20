import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {probe} from '../../export/native.mjs';
/** Route approved voice versions to their recorded engine. Never fall back to another engine. */
export function createVoiceRouter({ local, profiles, studio, probeAudio = probe }) {
  async function validate(versionId) {
    const voice = profiles.forGeneration(versionId);
    if (voice.engine === 'zonos3-mini') {
      const status = (await local.statusAll())[0];
      if (status?.state !== 'ready') throw Object.assign(new Error('Zonos3-Mini is unavailable. ' + (status?.detail ?? '')), { status: 409 });
    } else if (voice.engine === 'voxcpm2') {
      const status = await local.vox.status();
      if (status.state !== 'ready' || voice.modelVersion !== (await import('./voxcpm2.mjs')).VOX_REVISION)
        throw Object.assign(new Error('The pinned VoxCPM2 model is unavailable.'), { status: 409 });
    } else if (voice.engine === 'voicestudio') {
      if (!studio || !voice.modelId || !voice.externalProfileId) throw Object.assign(new Error('The pinned VoiceStudio model or profile is unavailable.'), { status: 409 });
      await studio.assertProfileMatches({ id: voice.externalProfileId, name: voice.settings.profileName, transcript: voice.settings.transcript });
      await studio.assertModelActive({ repoId: voice.modelId, engineId: voice.settings.modelEngine });
    } else throw Object.assign(new Error('This voice engine is unsupported for video generation.'), { status: 409 });
    return voice;
  }
  async function speakLines({ lines, signal, onLine, onProgress = () => {} }) {
    // Preserve the local engine's batch loading while routing mixed voices individually.
    for (let i = 0; i < lines.length;) {
      signal?.throwIfAborted();
      const voice = await validate(lines[i].versionId);
      if (['zonos3-mini', 'voxcpm2'].includes(voice.engine)) {
        let end = i + 1;
        while (end < lines.length && profiles.forGeneration(lines[end].versionId).engine === voice.engine) end++;
        const offset = i;
        await local.speakLines({ lines: lines.slice(i, end), signal, onProgress, onLine: (index, result) => onLine(offset + index, result) });
        i = end;
      } else {
        const audio = await studio.speak({ model: voice.settings.modelEngine, input: lines[i].text,
          voice: voice.externalProfileId, response_format: 'wav', language: lines[i].language === 'tl' ? 'Tagalog' : 'English', seed: 23 }, { signal });
        signal?.throwIfAborted();
        const dir = await mkdtemp(join(tmpdir(), 'wanderhub-voice-'));
        let duration;
        try {
          const path = join(dir, 'speech.wav');
          await writeFile(path, audio.bytes, { mode: 0o600 });
          const info = await probeAudio(path, signal);
          duration = Number(info.format?.duration);
          if (!Number.isFinite(duration) || duration <= 0) throw new Error('VoiceStudio returned invalid audio duration.');
        } finally { await rm(dir, { recursive: true, force: true }); }
        await onLine(i, { bytes: audio.bytes, duration, engine: 'VoiceStudio', phones: [], visemes: [],
          provenance: { voiceVersionId: lines[i].versionId, engine: 'voicestudio', modelId: voice.modelId,
            modelVersion: voice.modelVersion, externalProfileId: voice.externalProfileId } });
        i++;
      }
    }
  }
  return { validate, speakLines };
}
