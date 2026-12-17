// Offline synthetic /api/state benchmark. Run each revision in its own process/worktree.
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
const root=process.argv[2]??process.cwd();
const {start}=await import(pathToFileURL(join(root,'app/server/index.mjs')));
const {createStore}=await import(pathToFileURL(join(root,'app/server/store.mjs')));
const {configDefault}=await import(pathToFileURL(join(root,'app/shared/creative.ts')));
for(const count of [1,25,100,250,500]){
  const dir=await mkdtemp(join(tmpdir(),'state-benchmark-'));
  const server=await start({port:0,dir,engine:{platform:'linux',searchRoots:[]}});
  const store=createStore(join(dir,'wanderer.sqlite'));let selected;
  try{
    store.tx(()=>{for(let i=0;i<count;i++){
      const id=randomUUID();selected??=id;
      store.run('INSERT INTO projects(id,title,format,kind,premise,step,updated) VALUES (?,?,?,?,?,?,?)',id,'Synthetic project '+i,'16:9','Folklore','',0,1);
      const draft={schemaVersion:2,title:'Synthetic plan',logline:'Benchmark only',storyArc:'visual detail '.repeat(2500),characters:[],environments:[],scenes:[]};
      store.run('INSERT INTO creative_plans(project_id,config,draft,version) VALUES (?,?,?,?)',id,JSON.stringify(configDefault),JSON.stringify(draft),1);
    }});
    const times=[];let bytes;
    for(let i=0;i<7;i++){
      const began=performance.now(),response=await fetch(`http://127.0.0.1:${server.port}/api/state?project=${selected}`),body=await response.arrayBuffer();
      if(response.status!==200)throw new Error('state failed: '+response.status);
      if(i>=2)times.push(performance.now()-began);bytes=body.byteLength;
    }
    times.sort((a,b)=>a-b);
    console.log(JSON.stringify({projects:count,responseBytes:bytes,medianMs:Number(times[2].toFixed(2)),rssMiB:Number((process.memoryUsage().rss/1048576).toFixed(1))}));
  }finally{store.close();await server.close();await rm(dir,{recursive:true,force:true});}
}
