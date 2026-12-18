import assert from 'node:assert/strict';
import { crc32, deflateSync } from 'node:zlib';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { start } from '../../app/server/index.mjs';

// Test helpers: PNG pictures, a running app, a scene and waiting.
const chunk=(type,data)=>{
  const body=Buffer.concat([Buffer.from(type,'latin1'),data]);
  const out=Buffer.alloc(12+data.length);
  out.writeUInt32BE(data.length,0);body.copy(out,4);out.writeUInt32BE(crc32(body),8+data.length);return out;
};
export function png(width,height,{color=2,salt=0}={}){
  const header=Buffer.alloc(13);header.writeUInt32BE(width,0);header.writeUInt32BE(height,4);header[8]=8;header[9]=color;
  const rowBytes=width*(color===6?4:3);
  const raw=Buffer.alloc((rowBytes+1)*height);
  raw[1]=salt&255;raw[2]=(salt>>8)&255; // distinct images, so the library does not treat two candidates as one file
  return Buffer.concat([Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]),chunk('IHDR',header),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
}
export const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export async function app(t,{dir:given,creativeAdapters,recognizer,engine:engineOptions,engineManager,cloneSpeech}={}){
  // The voice engine is Apple Silicon only. Tests stub the engine itself, so pin the platform and the suite runs the same on any machine.
  const engine={platform:'darwin',arch:'arm64',...engineOptions};
  const dir=given??await mkdtemp(join(tmpdir(),'wanderer-imagegen-'));
  let server=await start({port:0,dir,creativeAdapters,recognizer,engine,engineManager,cloneSpeech});
  const api=()=>`http://127.0.0.1:${server.port}/api`;
  t.after(async()=>{await server?.close();if(!given)await rm(dir,{recursive:true,force:true});});
  const post=async(path,body)=>{const r=await fetch(api()+path,{method:'POST',headers:{'x-wanderer':'1','content-type':'application/json'},body:JSON.stringify(body??{})});return {status:r.status,body:await r.json()};};
  const state=()=>fetch(api()+'/state').then(r=>r.json());
  const f={dir,post,state,url:()=>api().slice(0,-4),file:path=>fetch(api()+path).then(async r=>{assert.equal(r.status,200);return Buffer.from(await r.arrayBuffer());}),get:path=>fetch(api()+path).then(async r=>({status:r.status,body:await r.json()})),
    stop:async()=>{await server.close();server=null;},restart:async()=>{await server?.close();server=await start({port:0,dir,creativeAdapters,recognizer,engine,engineManager,cloneSpeech});}};
  return f;
}
export async function sceneFor(f,format='16:9'){
  const {body:{id}}=await f.post('/projects',{title:'Gen',kind:'Folklore',format});
  const s=await f.post(`/projects/${id}/scenes`,{title:'Ridge'});
  return {project:id,scene:s.body.id};
}
export async function until(fn,message='timed out',ms=4000){
  const end=Date.now()+ms;
  for(;;){const v=await fn();if(v)return v;if(Date.now()>end)assert.fail(message);await sleep(20);}
}
export const job=async(f,id)=>(await f.state()).jobs.find(j=>j.id===id);

/** Upload one picture to a reference, the way a user does, and return the new candidate. */
export async function uploadReference(f,requirementId,bytes=png(576,1024,{salt:Math.floor(Math.random()*1e6)})){
  const uploaded=await fetch(f.url()+'/api/asset-list/'+requirementId+'/upload',{method:'POST',headers:{'Content-Type':'image/png','X-Wanderer':'1','X-File-Name':'reference.png'},body:bytes});
  if(uploaded.status!==201)throw new Error('Upload failed: '+await uploaded.text());
  const reply=await uploaded.json();
  return {...reply,id:reply.resultId};
}
