// What every group of routes needs: reading a request, answering it, and refusing it.
import { gzipSync } from 'node:zlib';

/** A group of routes returns this when the address is not one of its own. */
export const next = Symbol('next');
export const uuid = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
export const idRoute = (base, tail = '') => new RegExp(`^/api/${base}/(${uuid})${tail}$`);
/** Let a refused upload's remaining bytes arrive (up to a cap), so the browser receives the refusal instead of a reset connection. */
export const drain=(req,limit=16*1024*1024,ms=3000)=>new Promise(resolve=>{
  let seen=0;const finish=()=>{clearTimeout(timer);req.off('data',onData);req.off('end',finish);req.off('close',finish);resolve();};
  const onData=chunk=>{seen+=chunk.length;if(seen>=limit)finish();};
  const timer=setTimeout(finish,ms);req.on('data',onData);req.once('end',finish);req.once('close',finish);
});
export class Fault extends Error { constructor(status, message) { super(message); this.status = status; } }
export function required(value, limit, name) {
  if (typeof value !== 'string' || !value.trim() || value.length > limit || /[\x00-\x1f]/.test(value))
    throw new Fault(400, `Enter a valid ${name} (1–${limit} characters).`);
  return value.trim();
}
export function member(x, values, name) {
  if (!values.includes(x)) throw new Fault(400, `Choose a supported ${name}.`);
  return x;
}
export function expect(row, name) {
  if (!row) throw new Fault(404, `${name} not found.`);
  return row;
}
/** A project's story idea may be long. Everything else in the request keeps the ordinary size limit. */
export async function projectBody(req) {
  const body=await jsonBody(req,200_000);
  if(body&&typeof body==='object'&&Buffer.byteLength(JSON.stringify({...body,premise:undefined}))>16_384)throw new Fault(413,'Request is too large.');
  return body;
}
export async function jsonBody(req,max=16_384) {
  if (req.headers['content-type'] !== 'application/json') throw new Fault(415, 'Expected JSON.');
  if (Number(req.headers['content-length']) > max) {req.resume();throw new Fault(413, 'Request is too large.');}
  let bytes = 0;
  const chunks = [];
  // Hard limit before allocating the request body.
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > max) throw new Fault(413, 'Request is too large.');
    chunks.push(chunk);
  }
  let body;
  try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw new Fault(400, 'Invalid JSON.'); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Fault(400, 'Expected a JSON object.');
  return body;
}
export async function rawBody(req,max){
  if(Number(req.headers['content-length'])>max){req.resume();throw new Fault(413,'The file is too large.');}
  let bytes=0;const chunks=[];
  for await(const chunk of req){bytes+=chunk.length;if(bytes>max)throw new Fault(413,'The file is too large.');chunks.push(chunk);}
  return Buffer.concat(chunks);
}
// WanderHub is also opened from a phone over a slow link: text goes compressed where the browser accepts it.
export const acceptsGzip = req => /(^|,)\s*gzip\s*(,|;(?!\s*q=0(\.0*)?\s*(,|$))|$)/i.test(String(req?.headers['accept-encoding'] ?? ''));
export function reply(res, status, value) {
  const headers = {'content-type':'application/json; charset=utf-8','cache-control':'no-store',vary:'Accept-Encoding'};
  let body = JSON.stringify(value);
  if (body !== undefined && body.length > 4096 && acceptsGzip(res.req)) {
    body = gzipSync(body, {level:4});
    headers['content-encoding'] = 'gzip';
    headers['content-length'] = body.length;
  }
  res.writeHead(status, headers);
  res.end(body);
}
