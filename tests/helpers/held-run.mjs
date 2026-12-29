import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {start} from '../../app/server/index.mjs';
import {configDefault} from '../../app/server/creative/schema.mjs';
import {stickAdapter} from './stick-project.mjs';
import {until} from './app-fixtures.mjs';

/** Create with AI on a real server. The stand-in AI answers each request only when `answer()` lets it. */
export async function heldRun(t,{scenes=3}={}){
  const dir=await mkdtemp(join(tmpdir(),'held-run-')),plain=stickAdapter({described:true,scenes,seconds:8}),held=[],kinds=[];let sent=0,done=false;
  const adapter={...plain,generate:async(...a)=>{sent++;kinds.push(a[2].properties.shots?'shots':a[2].properties.scenes?'story':'other');if(!done)await new Promise(r=>held.push(r));return plain.generate(...a);}},open=()=>start({port:0,dir,creativeAdapters:{Codex:adapter}});
  let server=await open();t.after(async()=>{done=true;held.splice(0).forEach(r=>r());await server.close();await rm(dir,{recursive:true,force:true}).catch(()=>{});});
  const url=()=>`http://127.0.0.1:${server.port}`,call=async(path,body)=>{const r=await fetch(url()+'/api'+path,body===undefined?undefined:{method:'POST',headers:{'x-wanderer':'1','content-type':'application/json'},body:JSON.stringify(body)}),out=await r.json();assert.ok(r.ok,JSON.stringify(out));return out;};
  await call('/ai/routes',{default:{provider:'Codex',model:'fixture',reasoning:'default'},overrides:{}});
  const {id}=await call('/projects',{title:'Grove',kind:'Original short story',format:'16:9',premise:'Mira walks.',config:{...configDefault,duration:8*scenes,sceneCount:scenes,details:{research:'disabled',fields:{}}}});
  const run=async()=>(await call('/state')).autopilot.find(r=>r.projectId===id),path=`/projects/${id}/autopilot`;
  return {url,call,id,run,sent:()=>sent,kinds,begin:async()=>call(path,{confirm:true,budget:(await call(path)).budget}),pause:()=>call(path+'/pause',{}),cancel:()=>call(path+'/cancel',{}),
    asked:n=>until(()=>sent===n&&held.length===1,'request '+n+' was not sent',15_000),answer:()=>held.shift()(),planned:async()=>(await call('/state')).creative[id].staging.scenes.filter(s=>s.planned).length,
    ended:()=>until(async()=>{const r=await run();return r.state!=='running'&&r;},'the run did not end',15_000),restart:async()=>{await server.close();server=await open();}};
}
