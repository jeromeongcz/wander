import { request as httpRequest } from 'node:http';
const DEFAULT_BASE = 'http://127.0.0.1:3900';
const MAX_AUDIO_BYTES = 64 * 1024 * 1024;
const MAX_JSON_BYTES = 4 * 1024 * 1024;

async function readBounded(response, limit, label) {
  if (!response.body) throw new Error(`VoiceStudio returned an empty ${label} response.`);
  const reader = response.body.getReader(), chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel().catch(() => {});
        throw new Error(`VoiceStudio ${label} response is too large.`);
      }
      chunks.push(Buffer.from(value));
    }
  } finally { reader.releaseLock(); }
  return Buffer.concat(chunks, size);
}

function safeBase(value = DEFAULT_BASE) {
  let url;
  try { url = new URL(value); } catch { throw new TypeError('Enter a valid VoiceStudio URL.'); }
  const loopback = ['127.0.0.1', '[::1]'].includes(url.hostname.toLowerCase());
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new TypeError('VoiceStudio connections must use HTTP or HTTPS.');
  if (!loopback || url.username || url.password || url.search || url.hash || (url.pathname !== '/' && url.pathname !== ''))
    throw new TypeError('VoiceStudio must be reached through a loopback address.');
  return url.origin;
}

/** Probe the same loopback ports used by the VoiceStudio desktop backend. */
export async function discoverLocalVoiceStudio({ fetchFn = fetch, timeoutMs = 1200 } = {}) {
  const results = await Promise.all(Array.from({ length: 17 }, async (_, index) => {
    const baseUrl = `http://127.0.0.1:${3900 + index * 1000}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetchFn(baseUrl + '/health', {
        headers: { accept: 'application/json' }, redirect: 'error', signal: controller.signal,
      });
      if (!res.headers.get('x-omnivoice-backend') || ![200, 503].includes(res.status)) {
        await res.body?.cancel().catch(() => {});
        return null;
      }
      const health = JSON.parse((await readBounded(res, 16 * 1024, 'health')).toString('utf8'));
      if (res.status === 200 && health.status === 'ok') return { baseUrl, state: 'ready' };
      if (res.status === 503 && health.status === 'starting') return { baseUrl, state: 'starting' };
      return null;
    } catch { return null; }
    finally { clearTimeout(timer); }
  }));
  return results.filter(Boolean);
}

/** Local-only VoiceStudio API client. Auth is injected by the caller; this module never reads browser cookies or stores credentials. */
// A cloned sentence takes about five minutes on a computer without a graphics card, so a sentence may take far longer than a request normally would; Cancel still stops it.
const SPEAK_TIMEOUT_MS = 20 * 60_000;
/**
 * VoiceStudio keeps a transcript with Windows line endings and can garble symbols such as a dash, so compare the plain letters, digits and
 * punctuation with spacing ignored. shortcut: a transcript with no plain characters at all is compared exactly, and a changed symbol alone is not noticed.
 */
const plain = value => String(value ?? '').replace(/[^\x21-\x7e]+/g, ' ').replace(/\s+/g, ' ').trim();
const sameTranscript = (kept, expected) => kept === expected || (plain(expected) !== '' && plain(kept) === plain(expected));
/**
 * The default way to reach VoiceStudio. Node's built-in fetch gives up waiting for a reply after five minutes whatever timeout is set, and one
 * cloned sentence takes about that long without a graphics card; this waits as long as the request's own time limit or Cancel allows.
 * shortcut: it reads the whole reply into memory (the caller bounds it anyway) and does not follow redirects.
 */
async function patientFetch(url, { method = 'GET', headers = {}, body, signal } = {}) {
  if (typeof FormData !== 'undefined' && body instanceof FormData) {
    const packed = new Response(body);
    headers = { ...headers, 'content-type': packed.headers.get('content-type') }; body = Buffer.from(await packed.arrayBuffer());
  }
  return new Promise((resolve, reject) => {
    const target = new URL(url);
    if (target.protocol !== 'http:') return resolve(fetch(url, { method, headers, body, signal, redirect: 'error' }));
    const fail = () => reject(Object.assign(new Error('The request was cancelled.'), { name: 'AbortError' }));
    if (signal?.aborted) return fail();
    const request = httpRequest(target, { method, headers: body && !headers['content-length'] ? { ...headers, 'content-length': Buffer.byteLength(body) } : headers }, reply => {
      const chunks = [];
      reply.on('data', chunk => chunks.push(chunk));
      reply.on('end', () => {
        const kept = new Headers(); for (const [name, value] of Object.entries(reply.headers)) kept.set(name, [].concat(value).join(', '));
        resolve(new Response([204, 205, 304].includes(reply.statusCode) ? null : Buffer.concat(chunks), { status: reply.statusCode, headers: kept }));
      });
      reply.on('error', reject);
    });
    request.on('error', reject);
    signal?.addEventListener('abort', () => { request.destroy(); fail(); }, { once: true });
    request.end(body);
  });
}
export function createVoiceStudioConnection({ baseUrl = DEFAULT_BASE, fetchFn = patientFetch, timeoutMs = 5_000, authorization = null } = {}) {
  const base = safeBase(baseUrl);
  async function request(path, { method = 'GET', body, signal, response = 'json', timeout: requestTimeoutMs = timeoutMs } = {}) {
    const fixed = /^\/(health|models|models\/install\/status|models\/install|models\/install\/cancel|v1\/models|v1\/audio\/voices|v1\/audio\/speech|v1\/audio\/transcriptions|profiles|engines)$/.test(path);
    const profilePath = /^\/profiles\/[A-Za-z0-9_-]{1,64}(?:\/audio)?$/.test(path);
    const deleting = /^\/models\/[A-Za-z0-9][A-Za-z0-9_.-]*\/[A-Za-z0-9][A-Za-z0-9_.-]*(?::[A-Za-z0-9_.-]+)?$/.test(path);
    if (!fixed && !(deleting && method === 'DELETE') && !(profilePath && ['GET','DELETE'].includes(method))) throw new TypeError('Unsupported VoiceStudio API path.');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), requestTimeoutMs);
    const abort = () => controller.abort();
    if (signal?.aborted) abort(); else signal?.addEventListener('abort', abort, { once: true });
    try {
      const headers = { accept: response === 'audio' ? 'audio/*' : 'application/json' };
      if (authorization) headers.authorization = authorization;
      const multipart = typeof FormData !== 'undefined' && body instanceof FormData;
      if (body !== undefined && !multipart) headers['content-type'] = 'application/json';
      const res = await fetchFn(base + path, { method, headers, body: body === undefined ? undefined : multipart ? body : JSON.stringify(body), signal: controller.signal, redirect: 'error' });
      if (!res.ok) throw Object.assign(new Error(`VoiceStudio returned HTTP ${res.status}.`), { status: res.status });
      if (response === 'audio') {
        const type = res.headers.get('content-type') ?? '';
        if (!/^audio\/(wav|mpeg|ogg|flac|webm)(?:;|$)/i.test(type)) throw new Error('VoiceStudio returned an unsupported audio content type.');
        const bytes = await readBounded(res, MAX_AUDIO_BYTES, 'audio');
        if (!bytes.length) throw new Error('VoiceStudio audio response is empty.');
        return { bytes, contentType: type };
      }
      const type = res.headers.get('content-type') ?? '';
      if (!/^application\/(?:[a-z0-9.+-]+\+)?json(?:;|$)/i.test(type)) throw new Error('VoiceStudio returned a non-JSON response.');
      const announced = Number(res.headers.get('content-length'));
      if (Number.isFinite(announced) && announced > MAX_JSON_BYTES) throw new Error('VoiceStudio response is too large.');
      const bytes = await readBounded(res, MAX_JSON_BYTES, 'JSON');
      if (!bytes.length) throw new Error('VoiceStudio response is empty.');
      let value;
      try { value = JSON.parse(bytes.toString('utf8')); }
      catch { throw new Error('VoiceStudio returned invalid JSON.'); }
      if (!value || typeof value !== 'object') throw new Error('VoiceStudio returned an invalid response.');
      return value;
    } catch (error) {
      if (controller.signal.aborted) throw Object.assign(new Error(signal?.aborted ? 'VoiceStudio request cancelled.' : 'VoiceStudio request timed out.'), { cancelled: !!signal?.aborted });
      throw error;
    } finally { clearTimeout(timer); signal?.removeEventListener('abort', abort); }
  }
  return Object.freeze({
    baseUrl: base,
    health: () => request('/health'),
    models: async () => { const value = await request('/v1/models'); if (!Array.isArray(value.data)) throw new Error('VoiceStudio model response did not include a data list.'); return value.data; },
    modelCatalog: async () => { const value = await request('/models'); if (!Array.isArray(value.models)) throw new Error('VoiceStudio catalog response did not include a models list.'); return value; },
    installStatus: async () => { const value = await request('/models/install/status'); if (!Array.isArray(value.jobs)) throw new Error('VoiceStudio install status did not include a jobs list.'); return value.jobs; },
    engineStatus: async () => request('/engines'),
    profiles: async () => { const value = await request('/profiles'); if (!Array.isArray(value)) throw new Error('VoiceStudio profile response did not include a profiles list.'); return value; },
    assertProfileMatches: async ({ id, name, transcript }) => {
      if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(id)) throw new TypeError('Invalid VoiceStudio profile identity.');
      const profiles = await request('/profiles');
      const profile = Array.isArray(profiles) ? profiles.find(item => item.id === id) : null;
      if (!profile || profile.name !== name || !sameTranscript(profile.ref_text, transcript)) throw Object.assign(new Error('The connected VoiceStudio service does not contain the same reference profile. Recreate and verify it from WanderHub before generating; WanderHub will not use another profile with a matching ID.'), { status: 409 });
      return { id, name };
    },
    assertModelActive: async ({ repoId, engineId }) => {
      const [catalog, engines] = await Promise.all([request('/models'), request('/engines')]);
      const item = Array.isArray(catalog.models) ? catalog.models.find(model => model.repo_id === repoId) : null;
      if (!item?.installed) throw Object.assign(new Error(`The pinned VoiceStudio model ${repoId} is not installed. Reinstall that model before generating; no replacement was selected.`), { status: 409 });
      if (!(item.engines ?? []).includes(engineId)) throw Object.assign(new Error('The pinned model does not list the selected VoiceStudio engine.'), { status: 409 });
      const tts = engines.tts;
      const activeModel = typeof tts?.active_model === 'string' ? tts.active_model : '';
      // An engine that runs in its own process reports no model until it has spoken. It is accepted only when the pinned model is the one installed model that engine can use, so nothing is guessed.
      const only = !activeModel && (catalog.models ?? []).filter(model => model.installed && (model.engines ?? []).includes(engineId)).length === 1;
      if (tts?.active !== engineId || !(only || activeModel.includes(repoId))) throw Object.assign(new Error(`VoiceStudio is not using the exact selected model ${repoId}. Select its engine and model in VoiceStudio, then retry. WanderHub will not switch VoiceStudio settings automatically.`), { status: 409 });
      return { repoId, engineId, activeModel };
    },
    installModel: ({ repoId, confirmed = false, target = 'local' } = {}) => {
      if (confirmed !== true) throw new Error('Confirm the selected VoiceStudio model before installation.');
      if (target !== 'local' || typeof repoId !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_.-]*\/[A-Za-z0-9][A-Za-z0-9_.-]*(?::[A-Za-z0-9_.-]+)?$/.test(repoId)) throw new TypeError('Select a valid local VoiceStudio catalog entry.');
      return request('/models/install', { method: 'POST', body: { repo_id: repoId, target } });
    },
    cancelModelInstall: ({ repoId, target = 'local' } = {}) => {
      if (target !== 'local' || typeof repoId !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_.-]*\/[A-Za-z0-9][A-Za-z0-9_.-]*(?::[A-Za-z0-9_.-]+)?$/.test(repoId)) throw new TypeError('Select a valid local VoiceStudio catalog entry.');
      return request('/models/install/cancel', { method: 'POST', body: { repo_id: repoId, target } });
    },
    removeModel: async ({ repoId, confirmed = false } = {}) => {
      if (confirmed !== true) throw new Error('Confirm removal of the selected VoiceStudio model first.');
      if (typeof repoId !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_.-]*\/[A-Za-z0-9][A-Za-z0-9_.-]*(?::[A-Za-z0-9_.-]+)?$/.test(repoId)) throw new TypeError('Select a valid VoiceStudio catalog entry.');
      const path = '/models/' + repoId;
      return request(path, { method: 'DELETE' });
    },
    voices: async () => { const value = await request('/v1/audio/voices'); if (!Array.isArray(value.voices)) throw new Error('VoiceStudio voice response did not include a voices list.'); return value.voices; },
    speak: (requestBody, { signal } = {}) => request('/v1/audio/speech', { method: 'POST', body: requestBody, response: 'audio', timeout: SPEAK_TIMEOUT_MS, signal }),
    createProfile: async ({ name, audio, filename, transcript, language = 'Auto', engine = 'omnivoice' }) => {
      if (typeof name !== 'string' || !name.trim() || typeof transcript !== 'string' || !transcript.trim() || !Buffer.isBuffer(audio) || !audio.length || audio.length > MAX_AUDIO_BYTES) throw new TypeError('A named voice, reference recording and transcript are required.');
      const form = new FormData();
      form.set('name', name.trim().slice(0, 80)); form.set('kind', 'clone'); form.set('ref_text', transcript.trim().slice(0, 10000)); form.set('language', language); form.set('engine', engine);
      form.set('ref_audio', new Blob([audio], { type: 'audio/wav' }), String(filename || 'reference.wav').replace(/[\\/\r\n]/g, '_').slice(0, 120));
      const value = await request('/profiles', { method: 'POST', body: form, timeout: 120_000 });
      if (typeof value.id !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(value.id)) throw new Error('VoiceStudio returned an invalid profile identity.');
      return value;
    },
    /** Speech to text for one short sample. Slow on a computer without a graphics card, so it waits up to five minutes. */
    transcribe: async ({ audio, filename = 'sample.wav', language, signal } = {}) => {
      if (!Buffer.isBuffer(audio) || !audio.length || audio.length > MAX_AUDIO_BYTES) throw new TypeError('A sample recording is required.');
      const form = new FormData();
      form.set('model', 'whisper-1');
      if (typeof language === 'string' && /^[a-z]{2,3}$/.test(language)) form.set('language', language);
      form.set('file', new Blob([audio], { type: 'audio/wav' }), String(filename).replace(/[\\/\r\n]/g, '_').slice(0, 120));
      const value = await request('/v1/audio/transcriptions', { method: 'POST', body: form, timeout: 300_000, signal });
      if (typeof value.text !== 'string') throw new Error('VoiceStudio did not return text for this sample.');
      return { text: value.text.trim() };
    },
    /** The reference sample a voice was made from, as VoiceStudio holds it. */
    profileAudio: id => {
      if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(id)) throw new TypeError('Invalid VoiceStudio profile identity.');
      return request('/profiles/' + id + '/audio', { response: 'audio' });
    },
    deleteProfile: id => { if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(id)) throw new TypeError('Invalid VoiceStudio profile identity.'); return request('/profiles/' + id, { method: 'DELETE' }); },
  });
}
