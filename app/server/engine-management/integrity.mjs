import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';

export async function inspectArtifact(path, expected = {}) {
  const info = await stat(path);
  if (!info.isFile()) throw new Error('Artifact is not a regular file.');
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  const sha256 = hash.digest('hex');
  const valid = (expected.bytes === undefined || expected.bytes === info.size) &&
    (expected.sha256 === undefined || expected.sha256.toLowerCase() === sha256);
  return { bytes: info.size, sha256, valid };
}
