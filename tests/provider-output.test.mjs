import assert from 'node:assert/strict';
import test from 'node:test';
import {command} from '../app/server/creative/providers.mjs';

test('letters that arrive in two pieces stay whole, in the answer and in the error text',async()=>{
  const script=`const b=Buffer.from('“Niño” — ₱5 '.repeat(40));let i=0;(function next(){if(i>=b.length)return;const part=b.subarray(i,i+=1);process.stderr.write(part);process.stdout.write(part,()=>setImmediate(next));})();`;
  const {out,err}=await command(process.execPath,['-e',script],{env:process.env});
  assert.equal(out,'“Niño” — ₱5 '.repeat(40));assert.equal(err,out);
});
