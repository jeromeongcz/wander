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

/** Local-only VoiceStudio API client. Auth is injected by the caller; this module never reads browser cookies or stores credentials. */
export function createVoiceStudioConnection({ baseUrl = DEFAULT_BASE, fetchFn = fetch, timeoutMs = 5_000, authorization = null } = {}) {
  const base = safeBase(baseUrl);
  async function request(path, { method = 'GET', body, signal, response = 'json' } = {}) {
    const fixed = /^\/(health|models|models\/install\/status|models\/install|models\/install\/cancel|v1\/models|v1\/audio\/voices|v1\/audio\/speech)$/.test(path);
    const deleting = /^\/models\/[A-Za-z0-9][A-Za-z0-9_.-]*\/[A-Za-z0-9][A-Za-z0-9_.-]*(?::[A-Za-z0-9_.-]+)?$/.test(path);
    if (!fixed && !(deleting && method === 'DELETE')) throw new TypeError('Unsupported VoiceStudio API path.');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const abort = () => controller.abort();
    if (signal?.aborted) abort(); else signal?.addEventListener('abort', abort, { once: true });
    try {
      const headers = { accept: response === 'audio' ? 'audio/*' : 'application/json' };
      if (authorization) headers.authorization = authorization;
      if (body !== undefined) headers['content-type'] = 'application/json';
      const res = await fetchFn(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: controller.signal, redirect: 'error' });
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
    speak: requestBody => request('/v1/audio/speech', { method: 'POST', body: requestBody, response: 'audio' }),
  });
}
