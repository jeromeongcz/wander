import test from 'node:test';
import assert from 'node:assert/strict';
import {operation} from '../app/server/export/native.mjs';
test('render errors report disk exhaustion without exposing raw tool output',async()=>{
 await assert.rejects(operation(process.execPath,['-e',"console.error('Low disk space at /private/test-workspace: secret diagnostic');process.exit(1)"]),error=>{
  assert.match(error.message,/Not enough free disk space/);assert.match(error.message,/at least 1 GB/);assert.doesNotMatch(error.message,/private|secret diagnostic/);return true;
 });
});
