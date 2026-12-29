/** A real server holding an approved one-shot stickman project, planned by an offline fixture AI. */
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {start} from '../../app/server/index.mjs';
import {configDefault} from '../../app/server/creative/schema.mjs';
import {designKey} from '../../app/shared/stick/designs.mjs';
import {passVideoCheck} from './pass-video-check.mjs';

const box=color=>({type:'rect',color,points:[-1,0,1,2],width:.1,glow:false});
const person=id=>({id,type:'human',head:[box('#aa8866')],torso:[box('#335577')]});

/** A place seen from a corner, with one thing in it. */
const corner={id:'corner',name:'Corner',aspect:16/9,eye:5,people:1,middle:0,walls:[],ceiling:{color:'#88bbee',beam:'#88bbee',finish:'plaster'},ground:{color:'#668844',finish:'cement'},floor:[[-4,0],[4,0],[3,3],[-3,3]],spots:[],items:[{id:'tree',name:'Tree',kind:'object',on:'floor',base:3,keep:true,top:[],lie:null,shapes:[box('#2f6b3a')]}]};

/** The offline AI these projects are planned by. */
export function stickAdapter({things=[],gate,shots=1,scenes=1,seconds=8,stageOf=stage=>stage,narration='',dialogue=[],others=[],described=false,/** The drawn place fills the picture, as Check video asks. */wide=false,onPrompt,onLook,onTeaser,onWords,onAi}={}){
  return {catalog:async()=>[{id:'fixture',label:'Offline fixture',reasoning:['default']}],generate:async(_route,prompt,schema,_max,signal,images)=>{
    onPrompt?.(prompt,images);
    if(schema.properties.shots?.items?.properties.continuity)return {result:await onLook(prompt,images),actualModel:'fixture',usage:{input:1,output:1,reasoning:null}};
    if(schema.properties.sure||schema.properties.points)return {result:await onAi(prompt,schema,signal),actualModel:'fixture',usage:{input:1,output:1,reasoning:null}};
    if(schema.properties.opening||schema.properties.hooks)return {result:await onWords(prompt,schema),actualModel:'fixture',usage:{input:1,output:1,reasoning:null}};
    if(schema.properties.shot?.type==='integer')return {result:await onTeaser(prompt),actualModel:'fixture',usage:{input:1,output:1,reasoning:null}};
    const reply=result=>({result,actualModel:'fixture',usage:{input:1,output:1,reasoning:null}});
    if(schema.properties.scenes)return reply({title:'Grove',logline:'Mira walks.',storyArc:'She walks on.',script:[],characters:[{name:'Mira',description:'Green coat',...(described?{fields:[['Age','30'],['Hair','Long black hair'],['Clothing','Green coat'],['Physical appearance','Tall and thin']].map(([key,value])=>({key,value}))}:{})},...others],environments:[{name:'Forest',description:'Cedars'}],props:things,
      scenes:Array.from({length:scenes},(_,n)=>({title:n?'Walk part '+(n+1):'Walk',seconds,beat:'Mira walks.',narration,dialogue,characters:['Mira',...others.map(o=>o.name)],environment:'Forest',sourceIds:[]}))});
    if(schema.properties.stage){const q=JSON.parse(prompt.slice(prompt.lastIndexOf('\n')+1)).shot;return reply({...q,stage:{...q.stage,environment:'village',time:'sunset'}});}
    if(schema.properties.characters){
      await gate?.();
      if(schema.properties.models.items.properties.view)return reply({characters:[],effects:[],models:[{id:schema.properties.models.items.properties.id.enum[0],view:corner}]});
      const ids=schema.properties.characters.items.properties.id.enum,place=ids[0].startsWith('place-');
      return reply({characters:place?[]:[person(ids[0])],models:place?[{id:ids[0],name:'Forest',category:'object',shapes:[wide?{...box('#2f6b3a'),points:[-12,-6,12,10]}:box('#2f6b3a')],parts:[],seats:[]}]:[]});
    }
    const brief=JSON.parse(prompt.slice(prompt.lastIndexOf('\n')+1));
    return reply({objective:'Walk',emotion:'Calm',style:[],movements:[],shots:Array.from({length:shots},(_,n)=>({title:n?'Walk '+(n+1):'Walk',seconds:seconds/shots,fields:[],characterIds:brief.characters.map(c=>c.id),objectIds:[],camera:'Static',narrationWords:n?0:narration.split(/\s+/).filter(Boolean).length,dialogueLines:n?0:dialogue.length,
      stage:stageOf({environment:'forest',effect:'none',camera:'static',actors:[{id:brief.characters[0].id,x:-2,face:1,scale:1,color:'#d5a64e'}],actions:[{subject:brief.characters[0].id,kind:'walk',start:1,duration:Math.min(4,seconds/shots-1),targetX:2}],props:[],objects:[],comic:[],crowd:null})}))});
  }};
}

export async function stickProject(t,{things=[],gate,shots=1,world3d=null,stageOf=stage=>stage,narration='',dialogue=[],others=[],onPrompt,onLook,onTeaser,onWords,onAi,format='16:9',server:options={}}={}){
  const dir=await mkdtemp(join(tmpdir(),'stick-project-'));
  const routes={default:{provider:'Codex',model:'fixture',reasoning:'default'},overrides:{}};
  const adapter=stickAdapter({things,gate,shots,stageOf,narration,dialogue,others,onPrompt,onLook,onTeaser,onWords,onAi});
  const server=await start({port:0,dir,creativeAdapters:{Codex:adapter},...options});
  t.after(async()=>{await server.close();await rm(dir,{recursive:true,force:true})});
  const url=`http://127.0.0.1:${server.port}`,api=url+'/api';
  const call=async(path,body)=>{const r=await fetch(api+path,body===undefined?undefined:{method:'POST',headers:{'x-wanderer':'1','content-type':'application/json'},body:JSON.stringify(body)});return {status:r.status,body:await r.json()}};
  const ok=async(path,body,status=200)=>{const r=await call(path,body);assert.equal(r.status,status,path+' '+JSON.stringify(r.body).slice(0,300));return r.body};
  const state=()=>ok('/state');
  const id=(await ok('/projects',{title:'Grove',kind:'Original short story',format,premise:'Mira walks.',config:{...configDefault,duration:8,sceneCount:1,...(world3d?{world3d}:{}),details:{research:'disabled',fields:{'Production plan format':'Sequences'}}}},201)).id;
  const doc=async()=>(await state()).creative[id],creative=`/projects/${id}/creative/`;
  await ok('/ai/routes',routes);
  const run=async body=>{
    const started=await ok(creative+'generate',{version:(await doc()).version,...body},202);
    for(let i=0;i<400;i++){const job=(await state()).jobs.find(x=>x.id===started.id);if(['failed','completed'].includes(job?.state)){assert.equal(job.state,'completed',JSON.stringify(job).slice(0,400));return}await new Promise(r=>setTimeout(r,25))}
    assert.fail('job timed out');
  };
  await run({stage:'script'});
  await ok(creative+'approve-script',{version:(await doc()).version,confirmSources:true});
  const filled=(await doc()).draft;
  for(const c of filled.characters)c.identity.fields={Age:'Adult',Hair:'Black',Clothing:'Coat','Physical appearance':'Tall'};
  await ok(creative+'draft',{version:(await doc()).version,draft:filled});
  const who=(await doc()).draft.characters[0].identity.id;
  await run({stage:'stick-design',designIds:[who]});
  const draft=(await doc()).draft;
  draft.stickDesigns.approved[who]=designKey(draft.stickDesigns.characters[0]);
  await ok(creative+'draft',{version:(await doc()).version,draft});
  const sceneId=(await doc()).staging.scenes[0].id;
  await run({stage:'scene-shots',sceneId});
  await ok(creative+'approve-scene',{version:(await doc()).version,sceneId});
  await ok(creative+'approve',{version:(await doc()).version,continue:true,confirmSources:true});
  /** Approves every shot and the whole composition and passes Check video, so the project can be rendered. */
  const compose=async()=>{
    const base=`/projects/${id}/sequences`;
    for(const {id:shotId} of (await ok(base)).shots){
      const played=await ok(base+'/preview',{shotId,fps:30,visualOnly:true});
      await ok(base+'/confirm-shot-motion',{shotId,fps:30,basis:played.motionReviewVersions[shotId],confirmed:true});
      const {fingerprint}=(await ok(base)).approvals.shots.find(row=>row.id===shotId);
      await ok(base+'/approve-shots',{shotId,fps:30,expectedVersions:{[shotId]:fingerprint}});
    }
    await ok(`/projects/${id}/compose/approve`,{fps:30});await passVideoCheck(call,id);
  };
  return {url,dir,call,ok,id,sceneId,who,doc,compose,server};
}
