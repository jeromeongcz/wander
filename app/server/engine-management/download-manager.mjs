import { createWriteStream } from 'node:fs';
import { mkdir, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const allowedHosts = new Set(['huggingface.co', 'cdn-lfs.huggingface.co', 'cdn-lfs-us-1.hf.co', 'us.aws.cdn.hf.co', 'cas-bridge.xethub.hf.co']);
const safeName = name => typeof name === 'string' && name.length > 0 && name.length <= 160 && name === name.split(/[\\/]/).at(-1) && !name.includes('..') && !/[\x00-\x1f]/.test(name);

async function fetchPinnedArtifact(url,fetchFn,signal,hosts){
  let current=url;
  for(let hop=0;hop<=5;hop++){
    const response=await fetchFn(current,{signal,redirect:'manual',headers:{accept:'application/octet-stream'}});
    if(![301,302,303,307,308].includes(response.status))return response;
    if(hop===5)throw new Error('Artifact source exceeded the approved redirect limit.');
    const location=response.headers?.get?.('location');
    if(!location)throw new Error('Artifact source returned a redirect without a destination.');
    let next;try{next=new URL(location,current);}catch{throw new Error('Artifact source returned an invalid redirect.');}
    if(next.protocol!=='https:'||next.username||next.password||!hosts.has(next.hostname.toLowerCase()))
      throw new Error(`Artifact source redirected to an unapproved host (${next.hostname}). The download was stopped.`);
    await response.body?.cancel().catch(()=>{});
    current=next;
  }
  throw new Error('Artifact source exceeded the approved redirect limit.');
}

/** Bounded, non-resuming download. Resumability is deliberately unavailable until source range semantics are validated. */
export async function downloadVerifiedArtifact({ artifact, destination, fetchFn = fetch, signal, onProgress = () => {}, maxBytes = artifact?.bytes, hosts = allowedHosts }) {
  if (!artifact || !safeName(artifact.filename) || !Number.isSafeInteger(artifact.bytes) || artifact.bytes < 1 ||
      !/^[a-f0-9]{64}$/i.test(artifact.sha256 ?? '')) throw new TypeError('A pinned filename, byte size and SHA-256 are required.');
  let url;
  try { url = new URL(artifact.url); } catch { throw new TypeError('Invalid artifact source.'); }
  if (url.protocol !== 'https:' || url.username || url.password || !hosts.has(url.hostname.toLowerCase())) throw new TypeError('Artifact source is not allowlisted.');
  if (!Number.isSafeInteger(maxBytes) || maxBytes < artifact.bytes || artifact.bytes > maxBytes) throw new Error('Artifact exceeds the configured download limit.');
  await mkdir(destination, { recursive: true, mode: 0o700 });
  const target = join(destination, artifact.filename), part = target + '.part';
  await rm(part, { force: true });
  try {
    const response = await fetchPinnedArtifact(url,fetchFn,signal,hosts);
    if (!response.ok || !response.body) throw new Error(`Artifact source returned HTTP ${response.status}.`);
    const announced = Number(response.headers?.get?.('content-length'));
    if (Number.isFinite(announced) && announced > maxBytes) throw new Error('Artifact source exceeded the allowed size.');
    const hash = createHash('sha256'); let bytes = 0;
    const source = Readable.fromWeb(response.body);
    source.on('data', chunk => {
      bytes += chunk.length;
      if (bytes > maxBytes) source.destroy(new Error('Artifact source exceeded the allowed size.'));
      else { hash.update(chunk); onProgress({ bytes, total: artifact.bytes }); }
    });
    await pipeline(source, createWriteStream(part, { flags: 'wx', mode: 0o600 }), { signal });
    const info = await stat(part), actualHash = hash.digest('hex');
    if (info.size !== artifact.bytes || actualHash !== artifact.sha256.toLowerCase()) throw new Error('Artifact integrity check failed; incomplete or changed data was discarded.');
    return { path: part, bytes: info.size, sha256: actualHash };
  } catch (error) {
    await rm(part, { force: true }).catch(() => {});
    throw error;
  }
}
