import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {operation} from '../app/server/export/native.mjs';
test('render errors report disk exhaustion without exposing raw tool output',async()=>{
 await assert.rejects(operation(process.execPath,['-e',"console.error('Low disk space at /private/test-workspace: secret diagnostic');process.exit(1)"]),error=>{
  assert.match(error.message,/Not enough free disk space/);assert.match(error.message,/at least 1 GB/);assert.doesNotMatch(error.message,/private|secret diagnostic/);return true;
 });
});

const talks="let n=0;const t=setInterval(()=>{console.log('frame '+ ++n);if(n===16)clearInterval(t);},250)";
test('a long render goes on while it reports progress, and stops when it goes silent',async()=>{
 assert.match(await operation(process.execPath,['-e',talks],{timeout:2000,idle:true}),/frame 16/);
 await assert.rejects(operation(process.execPath,['-e',"console.log('frame 1');setInterval(()=>{},1000)"],{timeout:2000,idle:true}),/stopped responding/);
});
test('other programs keep a fixed time limit, however much they print',async()=>{
 await assert.rejects(operation(process.execPath,['-e',talks],{timeout:2000}),/exceeded its time limit/);
});
test('cancelling a render that reports progress stops it',async()=>{
 await assert.rejects(operation(process.execPath,['-e',talks],{timeout:2000,idle:true,signal:AbortSignal.timeout(800)}),/Rendering cancelled/);
});
test('no step of an export gives up within two minutes, so a busy computer can finish it',()=>{
 const source=readFileSync(new URL('../app/server/export/native.mjs',import.meta.url),'utf8');
 const limits=[...source.matchAll(/\btimeout[:=]\s*([\d_*]+)/g)].map(m=>m[1].replaceAll('_','').split('*').reduce((a,b)=>a*Number(b),1));
 assert.ok(limits.length>=2);assert.ok(Math.min(...limits)>=120_000,'the shortest limit is '+Math.min(...limits)/1000+' s');
});
