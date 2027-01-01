import test from 'node:test';
import assert from 'node:assert/strict';
import {planProblems,readerConcerns,knowledgeLedger,viewerImproved,screenplayRewriteProblems,viewerImproved} from '../app/shared/story-plan.mjs';
import {readerPrompt,writeStoryPlan,planRule} from '../app/server/creative/story-plan.mjs';
import {breath,narrativePrompt,retainStaging} from '../app/server/creative/staged.mjs';
import {configDefault} from '../app/shared/creative.ts';

const scenes=Array.from({length:10},(_,i)=>({scene:i+1,happens:'x',feeling:'y',tension:i===7?5:2,silence:''}));
const good={shape:'mystery',scenes,secrets:[{question:'Where does he go?',truth:'t',asked:1,answered:9,clues:[{scene:2,what:'a bag'},{scene:4,what:'a receipt'}]}]};

test('a plan that earns its turns passes, and a rushed one says why',()=>{
  assert.deepEqual(planProblems(good),[]);
  const rushed=planProblems({...good,secrets:[{question:'Who is he?',truth:'t',asked:4,answered:5,clues:[]}]}).join(' ');
  for(const said of ['right after it is asked','needs two clues','Keep the biggest answer'])assert.match(rushed,new RegExp(said));
  assert.deepEqual(planProblems({shape:'quiet story',scenes,secrets:[]}),[]);
});
test('a weak plan is asked for once more, with what was wrong',async()=>{
  const asked=[],answers=[{...good,secrets:[]},good];
  const plan=await writeStoryPlan(async prompt=>{asked.push(prompt);return answers[asked.length-1];},{premise:'p'},()=>{});
  assert.equal(asked.length,2);assert.match(asked[1],/Nothing is held back/);assert.deepEqual(plan.problems,[]);
});
test('a planned story asks for room to breathe instead of filling every second',()=>{
  const p={premise:'p',kind:'Story',title:'',format:'9:16'},write=plan=>narrativePrompt(p,{...configDefault,duration:60},undefined,null,plan);
  assert.match(write(null),/Use the requested duration for meaningful action/);assert.match(write(good),/Allow up to 2.2 spoken words per second/);assert.doesNotMatch(write(good),/Use the requested duration for meaningful action/);
});

test('a reaction leaves silence around the words, only when there is time',()=>{
  assert.equal(breath('react',8,5),1.5);assert.equal(breath('react',4,12),0);assert.equal(breath('confront',8,5),0);assert.equal(breath(undefined,8,5),0);
});

test('the outline rejects repeated scene numbers and duplicate clues',()=>{
  const outline={...good,scenes:scenes.map(s=>({...s,scene:1})),secrets:good.secrets.map(s=>({...s,clues:[s.clues[0],s.clues[0]]}))};
  assert.match(planProblems(outline).join(' '),/consecutively.+two clues/);
});
test('a reader cannot see future scenes, and edited words invalidate the stored reading',()=>{
  const first={title:'Start',beat:'She doubts him.',narration:'A noise.',dialogue:[],characters:[],environment:'Home'};
  const next={...first,title:'Reveal',narration:'A secret never in the first scene.'};
  const script={scenes:[first,next],stagedPlanning:{storyPlan:{...good,reader:[]}}};
  assert.doesNotMatch(readerPrompt(script,1),/secret never/);
  assert.match(readerPrompt(script,2),/secret never/);
  assert.ok(retainStaging(script,{scenes:[{...first,seconds:20},next]}).stagedPlanning.storyPlan);
  const changed=retainStaging(script,{scenes:[{...first,narration:'The neighbor.'},next]});
  assert.equal(changed.stagedPlanning.storyPlan,undefined);
  assert.equal(changed.stagedPlanning.storyPlanStale,true);
});

test('careful script generation counts each provider call and saved reuse keeps its viewer reading',async t=>{
  const {app,until}=await import('./helpers/app-fixtures.mjs');
  const {stickAdapter}=await import('./helpers/stick-project.mjs');
  const fixture=stickAdapter({scenes:2,seconds:8}),requests=[];
  const generate=async(...args)=>{
    const [,prompt,schema]=args;
    requests.push(prompt);
    const reply=result=>({result,actualModel:'fixture',usage:{input:1,output:2,reasoning:null}});
    if(schema.properties.secrets)return reply({
      shape:'quiet story',question:'Where is Mira going?',people:[],secrets:[],
      scenes:[1,2].map(scene=>({scene,happens:'Mira walks.',feeling:'Calm',tension:1,silence:'',knowledge:[]})),
    });
    if(schema.properties.scenes?.items?.properties?.suspects){
      const excerpt=JSON.parse(prompt.slice(prompt.indexOf('Scenes: ')+8));
      return reply({scenes:[{scene:excerpt.length,suspects:'She is going home.',bored:'',concern:''}]});
    }
    return fixture.generate(...args);
  };
  const f=await app(t,{creativeAdapters:{Codex:{...fixture,generate}}});
  assert.equal((await f.post('/ai/routes',{default:{provider:'Codex',model:'fixture',reasoning:'default'},overrides:{}})).status,200);
  const project=await f.post('/projects',{title:'Mira',kind:'Original short story',format:'16:9',premise:'Mira walks home.',config:{...configDefault,duration:16,sceneCount:2,storyPlan:true,details:{research:'disabled',fields:{'Production plan format':'Sequences'}}}});
  assert.equal(project.status,201);
  const id=project.body.id,path='/projects/'+id+'/creative/generate',doc=async()=>(await f.state()).creative[id];
  const start=await f.post(path,{version:(await doc()).version,stage:'script',includeExisting:false});
  assert.equal(start.status,202);
  const result=await until(async()=>{
    const job=(await f.state()).jobs.find(j=>j.id===start.body.id);
    return job&&['completed','failed'].includes(job.state)?job:null;
  });
  assert.equal(result.state,'completed',result.detail);
  const saved=(await doc()).draft.stagedPlanning.storyPlan;
  assert.deepEqual(saved.reader.map(r=>r.scene),[1,2]);
  assert.equal(requests.length,4);
  assert.doesNotMatch(requests[2],/"scene":2/);
  const reused=await f.post(path,{version:(await doc()).version,stage:'script',reuseSaved:true,includeExisting:false});
  assert.equal(reused.status,202,JSON.stringify(reused.body));
  assert.equal(reused.body.cached,true);
  assert.deepEqual((await doc()).draft.stagedPlanning.storyPlan,saved);
  assert.equal(requests.length,4);
});

test('first-viewer drift and incomplete coverage remain visible for review',()=>{
  const p={...good,reader:[{scene:1,suspects:'A neighbor knows.',bored:'The scene repeats itself.'}]};
  assert.deepEqual(readerConcerns(p),['Scene 1: the first viewer lost interest. The scene repeats itself.','First-viewer review covered 1 of 10 scenes.']);
  assert.deepEqual(readerConcerns({...good,reader:scenes.map(s=>({scene:s.scene,suspects:'',bored:''}))}),[]);
});

test('a screenplay rewrite is kept only after a complete viewer review improves attention',()=>{
  const before=[{bored:'slow'},{bored:''}];
  assert.equal(viewerImproved(before,[{bored:''}],2),false);
  assert.equal(viewerImproved(before,[{bored:'still slow'},{bored:''}],2),false);
  assert.equal(viewerImproved(before,[{bored:''},{bored:''}],2),true);
});

test('a first-viewer story concern is visible and can drive one bounded improvement',()=>{
  const before=[{scene:1,suspects:'',bored:'',concern:'The answer appears before a clue.'}];
  const after=[{scene:1,suspects:'',bored:'',concern:''}];
  assert.match(readerConcerns({...good,reader:before})[0],/first viewer questions the story/);
  assert.equal(viewerImproved(before,after,1),true);
  assert.equal(viewerImproved(before,before,1),false);
  assert.match(readerPrompt({scenes:[{beat:'',narration:'',dialogue:[]}]},1),/reveal feels unearned/);
});
test('viewer and character knowledge accumulate without leaking a future reveal',()=>{
  const plan={...good,people:[{name:'Mira',wants:'Help',hides:'The answer',changes:'Trusts him'}],
    scenes:scenes.map(s=>({...s,knowledge:s.scene===2?[{person:'Mira',learns:'The receipt is forged.',source:'She reads the stamp.'}]:[]}))};
  const ledger=knowledgeLedger(plan,[{name:'Mira',id:'person-mira'}]);
  assert.deepEqual(ledger[0].viewer.clues,[]);
  assert.deepEqual(ledger[1].viewer.clues.map(c=>c.what),['a bag']);
  assert.deepEqual(ledger[1].viewer.answers,[]);
  assert.equal(ledger[1].characters[0].id,'person-mira');
  assert.deepEqual(ledger[1].characters[0].knows,[{fact:'The receipt is forged.',source:'She reads the stamp.',scene:2}]);
  assert.equal(ledger[8].viewer.answers[0].question,'Where does he go?');
  assert.equal(ledger[0].characters[0].knows.length,0);
  assert.match(planRule(plan),/must not act on a newly learned fact before the planned scene/);
  assert.match(planProblems({...plan,scenes:[{...plan.scenes[0],knowledge:[{person:'Stranger',learns:'A fact',source:'A letter'}]},...plan.scenes.slice(1)]}).join(' '),/unregistered person/);
});
test('bounded screenplay polish preserves plot anchors and unaffected scenes',()=>{
  const original={title:'A',logline:'L',storyArc:'Arc',narrator:{name:'N'},script:[],characters:[{name:'Mira',description:'Child'}],environments:[],props:[],scenes:[
    {title:'Doubt',beat:'Mira finds a clue',environment:'Home',characters:['Mira'],seconds:4,narration:'She finds a red receipt.',dialogue:[]},
    {title:'Answer',beat:'Mira learns the truth',environment:'Home',characters:['Mira'],seconds:4,narration:'He was her father.',dialogue:[]}
  ]};
  const plan={secrets:[{truth:'He was her father',answered:2,clues:[{scene:1,what:'red receipt'}]}]};
  const polish=structuredClone(original);polish.scenes[0].narration='She quietly finds a red receipt.';
  assert.deepEqual(screenplayRewriteProblems(original,polish,plan,[1]),[]);
  polish.scenes[0].narration='She finds nothing.';
  assert.match(screenplayRewriteProblems(original,polish,plan,[1]).join(' '),/removed a spoken clue/);
  polish.scenes[0].beat='A different event';
  assert.match(screenplayRewriteProblems(original,polish,plan,[1]).join(' '),/changed beat/);
  const visual=structuredClone(original);visual.scenes[0].beat='Mira shows a red receipt';visual.scenes[0].narration='She finds nothing.';
  assert.match(screenplayRewriteProblems(original,visual,plan,[1]).join(' '),/removed a spoken clue/);
  const drift=structuredClone(original);drift.scenes[1].narration='A new ending.';
  assert.match(screenplayRewriteProblems(original,drift,plan,[1]).join(' '),/outside the requested repair/);
});
