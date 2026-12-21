import assert from 'node:assert/strict';
import {configDefault} from '../../app/server/creative/schema.mjs';
import {forestPlan} from '../../benchmarks/sequence-v3/plan.mjs';
import {encodePng} from '../../app/server/images/codec.mjs';
import {until,job} from './app-fixtures.mjs';

// Drawn shots need their motion reviewed before approval; the tests here are about what happens after.
function confirmsMotion(f){
  if(f.confirmsMotion)return;
  const post=f.post;f.confirmsMotion=true;
  f.post=async(path,body,...rest)=>{
    if(path.endsWith('/sequences/approve-shots')&&body?.expectedVersions){
      const scope=path.slice(0,-'/approve-shots'.length),fps=body.fps??30;
      for(const row of (await f.get(scope)).body.approvals.shots){
        if(!row.motionBasis||row.motionReviewed||body.shotId&&row.id!==body.shotId||body.sceneId&&row.sceneId!==body.sceneId)continue;
        await post(scope+'/confirm-shot-motion',{shotId:row.id,fps,basis:row.motionBasis,confirmed:true});
      }
    }
    return post(path,body,...rest);
  };
}
export async function sequenceControlFixture(f,{prepare=true,reference=false,budget,character=false,audio=false,ambience=false,distinct=false,fullFrame=false,objects=false,shotLengths=null,duration=8,language=null,effects=false,animated=false,productionMode='fast',renderingStyle,artworkDescription,visualStates}={}){
  const result=await f.post('/projects',{title:'Sequence controls',kind:'Folklore',format:animated?'9:16':'16:9',premise:'A quiet forest.'});
  assert.equal(result.status,201);
  const base='/projects/'+result.body.id,draft=forestPlan({shotLengths});
  draft.scenes[0].narration='';
  // Objects a shot uses are required references; these fixtures test other things and keep shots object-free unless asked.
  if(!objects)for(const q of draft.scenes[0].production.shots)q.objectIds=[];
  for(const q of draft.scenes[0].production.shots){
    q.fields.Narration='';
    // Shots are drawn; the picture sequences only carry the tracks these tests are about.
    q.stage={environment:'forest',effect:'none',camera:'static',actors:[],actions:[],props:[],objects:[],comic:[]};
    const background=q.sequences.find(s=>s.kind==='background'),camera=q.sequences.find(s=>s.kind==='camera');
    if(artworkDescription)background.description=artworkDescription;
    if(fullFrame){background.fullFrame=true;background.alpha=false;background.method='static';background.poses=[];background.frameHint=1;}
    if(animated&&q===draft.scenes[0].production.shots[0]){
      Object.assign(background,{name:'Complete shot',method:'frames',poses:visualStates??['0s - Traveler faces the trail','2.4s - Traveler crosses the trail','5s - Traveler reaches the clearing'],frameHint:visualStates?.length??3});
    }
    q.sequences=audio?q.sequences.filter(s=>['background','camera','narration'].includes(s.kind)):character?q.sequences.filter(s=>['background','camera','character'].includes(s.kind)):[background,camera];
    if(effects)q.sequences.push({...background,id:q.id+'-fog',name:'Morning fog',kind:'environment',track:'environment',subjectId:'',method:'procedural',description:'Fog drifts between the trees',action:'Drifting fog',reuseKey:'',poses:[],frameHint:1,fullFrame:false,alpha:false});
    if(ambience)q.sequences.push({...background,id:q.id+'-ambience',name:'Forest ambience',kind:'ambience',track:'ambience',subjectId:'',method:'audio',description:'Quiet wind in the forest',action:'',reuseKey:'',poses:[],frameHint:1,alpha:false,fullFrame:false});
    if(!prepare&&q===draft.scenes[0].production.shots[1]){background.perspective='Frontal reveal';background.reuseKey='frontal-forest';}
  }
  const cfg={...configDefault,...(language?{language}:{}),...(renderingStyle?{renderingStyle}:{}),duration,generation:{productionMode,...(animated?{frameContinuity:false}:{}),characterConsistency:false,environmentConsistency:reference,referenceGeneration:'manual'},details:{research:'disabled',fields:{'Production plan format':'Sequences',...(budget===undefined?{}:{'Asset generation budget':String(budget)})}}};
  const config=await f.post(base+'/creative/config',{config:cfg,version:0});assert.equal(config.status,200);
  const saved=await f.post(base+'/creative/draft',{draft,version:config.body.version});assert.equal(saved.status,200,JSON.stringify(saved.body));
  assert.equal((await f.post(base+'/creative/approve',{continue:true,version:saved.body.version})).status,200);
  const scope=base+'/sequences';
  confirmsMotion(f);
  const sheet=await f.get(scope);
  if(prepare){
    for(const [index,requirement] of sheet.body.assets.entries()){
      // distinct: each artwork differs in colour and gradient, so a comparison can tell frames apart. The default stays plain white.
      const rgba=Buffer.alloc(32*32*4,255);
      if(distinct)for(let y=0;y<32;y++)for(let x=0;x<32;x++){const i=(y*32+x)*4;rgba[i]=(index*67+x*6)%256;rgba[i+1]=(index*131+y*7)%256;rgba[i+2]=(index*29+(x+y)*3)%256;}
      const bytes=encodePng({width:32,height:32,rgba});
      const uploaded=await fetch(f.url()+'/api'+scope+'/import/'+requirement.fingerprint,
        {method:'POST',headers:{'Content-Type':'image/png','X-Wanderer':'1','X-File-Name':'forest.png'},body:bytes});
      assert.equal(uploaded.status,201,await uploaded.clone().text());
    }
    const prep=await f.post(scope+'/prepare',{});assert.equal(prep.status,202,JSON.stringify(prep.body));
    await until(async()=>(await job(f,prep.body.id))?.state==='completed');
    assert.equal((await f.post(scope+'/approve-frames',{})).status,200);
  }
  const shot=draft.scenes[0].production.shots[0],other=draft.scenes[0].production.shots[1];
  return {id:result.body.id,scope,shot,other,sceneId:draft.scenes[0].production.id,camera:shot.sequences.find(s=>s.kind==='camera').id};
}
