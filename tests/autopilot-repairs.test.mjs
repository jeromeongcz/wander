// Create with AI repairs its own errors: a silent voice service, a failed render, a step that broke once, and what the last check finds.
import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {autopilotSteps,createAutopilot} from '../app/server/autopilot.mjs';
import {until} from './helpers/app-fixtures.mjs';
import {stickProject} from './helpers/stick-project.mjs';

/** One planned project with stand-ins for everything a run uses. */
function project(t,{voice=()=>true,render=()=>null,music=async()=>({kept:true,name:'Song'}),findings=()=>[],look=()=>({route:null,scenes:[]}),long=false,choice={},manualDefault=false,incompleteReview=false,sceneStale=()=>false,things=null,watched=()=>[],stages={},words='',more=()=>{},inspectFails=()=>false,finalCompose=()=>true,staleClips=()=>[]}={}){
  const db=new DatabaseSync(':memory:'),store={exec:q=>db.exec(q),get:(q,...a)=>db.prepare(q).get(...a),all:(q,...a)=>db.prepare(q).all(...a),run:(q,...a)=>db.prepare(q).run(...a)};
  db.exec(`CREATE TABLE projects(id TEXT PRIMARY KEY,kind TEXT,premise TEXT,format TEXT,step INTEGER,updated INTEGER);INSERT INTO projects VALUES('p','Original short story','Mira walks.','9:16',0,0);CREATE TABLE creative_plans(project_id TEXT);INSERT INTO creative_plans VALUES('p');
    CREATE TABLE creative_jobs(id TEXT,project_id TEXT,state TEXT,stage TEXT,detail TEXT);CREATE TABLE export_jobs(id TEXT,state TEXT,stage TEXT,detail TEXT);CREATE TABLE jobs(id TEXT,state TEXT,stage TEXT,detail TEXT);CREATE TABLE project_teasers(project_id TEXT)`);
  const seen={page:[],voices:0,renders:0,music:0,asked:[],lengths:[]},audio=[{id:'line',shotId:'q',title:'Dialogue 1',kind:'dialogue',hasAudio:false,pending:null,overlong:false,duration:3.7}];let approved=words?0:1,n=0;
  const job=(table,state,detail)=>{const id='job-'+(++n);table==='creative_jobs'?store.run('INSERT INTO creative_jobs VALUES(?,?,?,?,?)',id,'p',state,'',detail):store.run(`INSERT INTO ${table} VALUES(?,?,?,?)`,id,state,'',detail);return {id};};
  const config={mode:'AI-assisted',duration:4,renderingStyle:'Classic Stickman'},line=audio[0];if(long)Object.assign(line,{hasAudio:true,overlong:true,duration:5.2});
  const draft={stagedPlanning:incompleteReview?{storyPlan:{reader:[]}}:true,title:'t',characters:[],environments:[],props:[],scenes:[{title:'One',seconds:4,narration:'',dialogue:[],production:{id:'s',shots:[{id:'q',seconds:4,sequences:[],dialogue:words?[{line:words}]:[]}]}}]};
  // One designed thing the only shot shows; `things.redraw` is what the AI returns for it.
  if(things)Object.assign(draft,{props:[{id:'mesa',name:'Mesa'}],environments:things.place?[{identity:{id:things.place.slice(6),fields:{}},name:'Bakuran'}]:[],stickDesigns:{characters:[],models:[things.design],effects:[],approved:{}}});
  more(draft);
  if(stages.r)draft.stickDesigns={characters:[],models:[],effects:[],approved:{},looks:{m:0,n:0}};
  const auto=createAutopilot({store,publish(){},pause:1,gates:{approveCompose(){}},teaserPick:{view:()=>({off:true})},shotLook:{list:()=>look(seen),start:()=>job('creative_jobs','completed','')},
    withPage:async(_s,use)=>use(async(kind,q)=>(seen.page.push([kind,q]),kind==='check')?{findings:q.scenes.length?findings(seen):[],looks:q.scenes.some(s=>s.id==='s')?{q:{key:'check'}}:{}}:kind==='video'?{shots:Object.fromEntries(q.shotIds.map(id=>[id,{findings:watched(seen).filter(f=>f.shotId===id)}])),looks:Object.fromEntries(q.shotIds.map(id=>[id,{key:'video'}]))}:[]),
    exporter:{cancel:()=>false,start:async()=>{const error=render(++seen.renders);return job('export_jobs',error?'failed':'completed',error??'');}},
    autoMusic:{list:()=>[],choose:()=>music(++seen.music)},
    creative:{routes:()=>({default:{provider:'Codex'}}),designSteps:(_id,ids)=>ids.filter(i=>i===things?.place&&!draft.stickDesigns.models.length).map(i=>({ids:[i]})),outdoors:d=>({...d,stickDesigns:{...d.stickDesigns,models:[],picks:{[things.place]:{saved:'Harap ng bahay',change:true}}}}),reviewRoute:()=>null,routeOf:()=>null,free:()=>true,unlock(){approved=0;},approve(){approved=1;},approveScript(){},unlockScript(){},
      speechRebalance:(_id,body)=>{if(body.scope==='all')throw Object.assign(new Error('This timing change would break the plan.'),{status:409});if(body.scope==='lengthen')body={...body,targets:[9]};if(body.confirm){seen.lengths.push([body.targets,body.lengthen]);config.duration=draft.scenes[0].seconds=draft.scenes[0].production.shots[0].seconds=body.targets[0];line.overlong=line.duration>config.duration;}return {changed:true,proposal:'x',config};},
      saveDraft(_id,body){Object.assign(draft,body.draft);},
      generate:async(_id,body)=>{seen.asked.push(body);if(body.stage==='stick-design')draft.stickDesigns.models=[things.redraw];return job('creative_jobs','completed','');},
      read:()=>({approved,version:1,config,staging:{scriptApproved:true,scenes:sceneStale()?[{id:'s',title:'One',planned:false}]:[]},draft})},
    sequences:{inspect:()=>{if(inspectFails())throw new Error('No production sheet');return {audio,selectedFps:30,stickDesigns:draft.stickDesigns,stickThings:things?[{id:things.design.id,name:'Mesa',use:things.use??'object'}]:[],shots:[{id:'q',title:'First',seconds:config.duration,sceneId:'s',stage:stages.q??(things?.place?{place:things.place}:things?{props:[{model:'mesa'}]}:{}),sequences:[{id:'line',kind:'dialogue',method:'audio',start:0,end:4}]},...(stages.r?[{id:'r',title:'Second',sceneId:'s',stage:stages.r,sequences:[]}]:[])],approvals:{shots:[{id:'q',approved:true,ready:true}],compose:finalCompose()},staleClips:staleClips(),captions:{enabled:true,styles:[],cues:[{sequenceId:'line',shotId:'q',cues:[{}]}]}};},approvalStatus:()=>({shots:[{id:'q',approved:true,ready:true}]}),setStickStage:(_id,{shotId,stage})=>{stages[shotId]=stage;},saveCaptionStyle:(_id,body)=>{seen.moved=[...(seen.moved??[]),[body.targetId,body.style.position]];},fitAudio:()=>job('jobs','completed','No line was changed.'),
      prepareAudio:()=>{const ok=voice(++seen.voices);if(ok===true)audio[0].hasAudio=true;return job('jobs',ok===true?'completed':'failed',ok===true?'':ok);}}});
  t.after(async()=>{await auto.close();db.close();});
  const go=(more={stopBeforeExport:false})=>{auto.start('p',{confirm:true,budget:auto.estimate('p').budget,...more});return until(()=>{const r=auto.list()[0];return r.state!=='running'&&r;},'the run did not end',10_000).then(run=>({run,seen,draft,audio,said:run.log.map(l=>l.text).join('\n'),go,auto,stages,store}));};
  return go(manualDefault?choice:{stopBeforeExport:false,...choice});
}
const away='The Edge voice service did not answer. Nothing was generated and no other voice was used.';

test('a voice service that is away is asked again until it answers',async t=>{
  const {run,seen}=await project(t,{voice:n=>n<5?away:true});
  assert.equal(run.state,'completed',run.detail);assert.equal(seen.voices,5);
});
test('it gives up after a while and says why, and another voice error is not repeated as often',async t=>{
  const gone=await project(t,{voice:()=>away});assert.equal(gone.run.state,'stopped');assert.match(gone.run.detail,/did not answer/);assert.equal(gone.seen.voices,6);
  const other=await project(t,{voice:()=>'This voice was removed.'});assert.equal(other.seen.voices,2);assert.match(other.run.detail,/removed/);
});
test('a failed render is started once more, except when only a person can help',async t=>{
  const again=await project(t,{render:n=>n===1?'The renderer stopped responding.':null});
  assert.equal(again.run.state,'completed',again.run.detail);assert.equal(again.seen.renders,2);assert.match(again.said,/started again: The renderer stopped responding/);assert.ok(again.run.exportId);
  const twice=await project(t,{render:()=>'The renderer stopped responding.'});assert.equal(twice.run.state,'stopped');assert.equal(twice.seen.renders,2);
  const full=await project(t,{render:()=>'Not enough free disk space for rendering.'});assert.equal(full.seen.renders,1);assert.match(full.run.detail,/disk space/);
});
test('when sharing seconds would break the plan, the video becomes longer and the run goes on',async t=>{
  const {run,seen,said}=await project(t,{words:Array(18).fill('salita').join(' ')});
  assert.equal(run.state,'completed',run.detail);assert.equal(seen.lengths[0][0][0],9);assert.doesNotMatch(said,/would break the plan/);
});
test('a step that breaks once is tried again, and only once',async t=>{
  const once=await project(t,{music:async n=>{if(n===1)throw new TypeError('oops');return {kept:true,name:'Song'};}});
  assert.equal(once.run.state,'completed',once.run.detail);assert.match(once.said,/Tried again after an error/);
  const always=await project(t,{music:async()=>{throw Object.assign(new Error('No music.'),{status:409});}});
  assert.equal(always.run.state,'stopped');assert.equal(always.run.detail,'No music.');assert.equal(always.seen.music,2);
});
test('a shot the last check refuses is changed by the AI, within the agreed requests',async t=>{
  const dark={line:'visible',tab:'Motion & Animation',shotId:'q',sceneId:'s',text:'The picture is blank.'};
  const fixed=await project(t,{findings:seen=>seen.asked.length?[]:[dark]});
  assert.equal(fixed.run.state,'completed',fixed.run.detail);assert.equal(fixed.seen.asked.length,1);
  assert.equal(fixed.seen.asked[0].target.shotId,'q');assert.match(fixed.seen.asked[0].target.instruction,/picture is blank/);assert.match(fixed.said,/Fixed 1 of 1 thing/);
  const stuck=await project(t,{findings:()=>[dark]});
  assert.equal(stuck.run.state,'stopped');assert.match(stuck.run.detail,/needs you: The picture is blank/);assert.equal(stuck.seen.asked.length,1);assert.ok(stuck.run.requests<=stuck.run.budget);
});
test('a recording longer than the whole video allows makes the video longer',async t=>{
  const {run,seen,said}=await project(t,{long:true});
  assert.equal(run.state,'completed',run.detail);assert.deepEqual(seen.lengths,[[[6],true]]);assert.match(said,/now 6 seconds instead of 4/);
});
test('scene lengths may only add up to a longer video when that is asked for',{timeout:60_000},async t=>{
  const f=await stickProject(t),path=`/projects/${f.id}/creative/speech-rebalance`,doc=async()=>(await f.ok('/state')).creative[f.id];
  if((await doc()).approved)await f.ok(`/projects/${f.id}/creative/unlock`,{version:(await doc()).version});
  await f.ok(`/projects/${f.id}/creative/unlock-script`,{version:(await doc()).version,confirm:true});const {version}=await doc();
  assert.equal((await f.call(path,{version,targets:[10]})).status,400);
  for(const targets of [[8],[7],[601]])assert.equal((await f.call(path,{version,targets,lengthen:true})).status,409);
  const {proposal}=await f.ok(path,{version,targets:[10],lengthen:true});await f.ok(path,{version,targets:[10],lengthen:true,confirm:true,proposal});
  const now=await doc();assert.equal(now.config.duration,10);assert.equal(now.draft.scenes[0].seconds,10);
});
test('it stops before the export when asked, and goes on to export the next time',async t=>{
  const first=await project(t,{choice:{stopBeforeExport:true}});
  assert.equal(first.run.state,'completed',first.run.detail);assert.deepEqual({scenes:first.auto.made('p').scenes,shots:first.auto.made('p').shots,seconds:first.auto.made('p').seconds,continuityBlockers:first.auto.made('p').continuityBlockers},{scenes:1,shots:1,seconds:4,continuityBlockers:0});assert.equal(first.run.exportId,null);assert.equal(first.auto.made('p').audioCheck?.blockers,0);assert.deepEqual(first.auto.made('p').storyboard[0].shots[0].audio,[{title:'Dialogue 1',kind:'dialogue',voice:null,recorded:true,pending:false,seconds:3.7}]);assert.deepEqual(first.auto.made('p').storyboard.map(s=>[s.title,s.shots.map(q=>q.title)]),[['One',[undefined]]]);assert.equal(first.seen.renders,0);assert.equal(first.run.step,'approve');assert.match(first.run.detail,/Ready to render/);
  const next=await first.go({stopBeforeExport:false});
  assert.equal(next.run.state,'completed',next.run.detail);assert.equal(next.seen.renders,1);assert.ok(next.run.exportId);assert.equal(next.seen.voices,1,'nothing is recorded twice');
  assert.throws(()=>first.go({stopBeforeExport:'yes'}),/Choose whether/);
});
test('Continue retries a failed production step without repeating completed audio or rendering',async t=>{
  const first=await project(t,{manualDefault:true,music:async n=>{
    if(n<=2)throw Object.assign(new Error('Music source is temporarily unavailable.'),{status:409});
    return {kept:true,name:'Song'};
  }});
  assert.equal(first.run.state,'stopped');
  assert.equal(first.run.step,'music');
  assert.equal(first.seen.voices,1);
  assert.equal(first.seen.music,2);
  assert.equal(first.seen.renders,0);

  const resumed=await first.go({stopBeforeExport:true});
  assert.equal(resumed.run.state,'completed',resumed.run.detail);
  assert.match(resumed.run.detail,/Ready to render/);
  assert.equal(resumed.seen.voices,1,'the completed recording remains in use');
  assert.equal(resumed.seen.music,3,'only the failed step is retried');
  assert.equal(resumed.seen.renders,0,'Continue does not start a render');

  const exported=await first.go({exportOnly:true});
  assert.equal(exported.run.state,'completed',exported.run.detail);
  assert.equal(exported.seen.voices,1);
  assert.equal(exported.seen.music,3);
  assert.equal(exported.seen.renders,1);
});
test('ready summary notices a lost recording before another render',async t=>{
  const first=await project(t,{choice:{stopBeforeExport:true}});
  assert.equal(first.auto.made('p').preflight?.blockers,0);
  first.audio[0].hasAudio=false;
  const summary=first.auto.made('p');
  assert.ok(summary.preflight.blockers>0);
  assert.match(summary.preflight.findings.join(' '),/not recorded/);
  assert.equal(first.seen.renders,0);
});
test('ready summary blocks rendering when the production sheet cannot be inspected',async t=>{
  let unavailable=false;
  const first=await project(t,{choice:{stopBeforeExport:true},inspectFails:()=>unavailable});
  assert.equal(first.auto.made('p').preflight?.blockers,0);
  unavailable=true;
  const summary=first.auto.made('p');
  assert.equal(summary.preflight.blockers,1);
  assert.match(summary.preflight.findings[0],/production sheet is unavailable/);
  assert.equal(first.seen.renders,0);
});
test('ready summary includes final composition and outdated source clips',async t=>{
  let compose=true,clips=[];
  const first=await project(t,{choice:{stopBeforeExport:true},finalCompose:()=>compose,staleClips:()=>clips});
  assert.equal(first.auto.made('p').preflight.blockers,0);
  compose=false;clips=[{shotId:'q'}];
  const ready=first.auto.made('p');
  assert.equal(ready.preflight.blockers,2);
  assert.match(ready.preflight.findings.join(' '),/final video composition/);
  assert.match(ready.preflight.findings.join(' '),/source clips no longer match/);
});
test('a later stale scene plan blocks user-started full render',async t=>{
  let stale=false;
  const first=await project(t,{choice:{stopBeforeExport:true},sceneStale:()=>stale});
  stale=true;
  const blocked=await first.go({exportOnly:true});
  assert.equal(blocked.run.state,'stopped');
  assert.match(blocked.run.detail,/scene plan checked again/);
  assert.equal(blocked.seen.renders,0);
  stale=false;
  const fixed=await first.go({exportOnly:true});
  assert.equal(fixed.run.state,'completed',fixed.run.detail);
  assert.equal(fixed.seen.renders,1);
});
test('a later prop edit must pass continuity again before the manual render',async t=>{
  const first=await project(t,{choice:{stopBeforeExport:true}});
  assert.equal(first.run.state,'completed');
  const shot=first.draft.scenes[0].production.shots[0];
  shot.stage={props:[{model:'cup',instance:'cup-1'},{model:'cup',instance:'cup-1'}]};
  const blocked=await first.go({exportOnly:true});
  assert.equal(blocked.run.state,'stopped');
  assert.match(blocked.run.detail,/same object instance cup-1/);
  assert.equal(blocked.seen.renders,0);
  shot.stage.props.pop();
  const fixed=await first.go({exportOnly:true});
  assert.equal(fixed.run.state,'completed',fixed.run.detail);
  assert.equal(fixed.seen.renders,1);
});
test('a shot whose action is wrong is changed at once, one that is only unclear before Check video passes',async t=>{
  const look=check=>seen=>({route:{provider:'Codex'},scenes:[{sceneId:'s',shotIds:['q'],current:!seen.asked.length,shots:[{problems:[{check,what:'Mira stands still.',fix:'Make Mira walk.'}]}]}]});
  const wrong=await project(t,{look:look('action')});assert.equal(wrong.run.state,'completed',wrong.run.detail);assert.equal(wrong.seen.asked.length,1);assert.match(wrong.seen.asked[0].target.instruction,/Make Mira walk/);
  const unclear=await project(t,{look:look('clarity')});assert.equal(unclear.seen.asked.length,1);assert.equal(unclear.run.state,'completed');assert.match(unclear.said,/AI look found nothing serious/);assert.match(unclear.said,/Every shot passed, after 1 thing was put right/);
});
const table=(low,more={})=>({id:'mesa',name:'Mesa',category:'object',parts:[],seats:[],shapes:[{type:'rect',color:'#a0602f',points:[-1,low,1,low+1],width:.1,glow:false}],...more});
test('a drawing with a visible fault is drawn again once, and a worse one is not kept',async t=>{
  const good=await project(t,{things:{design:table(2),redraw:table(0)}});assert.equal(good.run.state,'completed',good.run.detail);
  assert.deepEqual(good.seen.asked.map(b=>b.designIds),[['mesa']]);assert.match(good.seen.asked[0].instruction,/^Fix this: Mesa: It floats/);assert.match(good.said,/Drew “Mesa” again/);assert.deepEqual(good.draft.stickDesigns.models,[table(0)]);
  const stuck=await project(t,{things:{design:table(2),redraw:table(2.5)}});assert.equal(stuck.seen.asked.length,1);await stuck.go({});assert.equal(stuck.seen.asked.length,1,'not asked for again on Continue');
  const huge=table(0,{shapes:[{type:'rect',color:'#a0602f',points:[-30,6,30,40],width:.1,glow:false}]}),worse=await project(t,{things:{design:table(2),redraw:huge}});
  assert.deepEqual(worse.draft.stickDesigns.models,[table(2)]);assert.match(worse.said,/old drawing was kept/);
});
test('a yard drawn as a room gets a drawing of its own, once, although it was drawn again before',async t=>{
  const yard=walls=>table(0,{id:'place-y',name:'Bakuran',views:[{id:'v',walls,items:[],floor:[],spots:[],aspect:1,eye:5,people:1,middle:0,ceiling:{color:'#ffffff'},ground:{color:'#999999'}}]}),things=made=>({place:'place-y',use:'place',design:yard([{}]),redraw:made}),stages=()=>({q:{place:'place-y',matchView:{view:'v'}}});
  const good=await project(t,{things:things(yard([])),stages:stages()});assert.equal(good.seen.asked.length,1,good.said);assert.equal(good.seen.asked[0].instruction,'','not a change of the room');assert.deepEqual(good.draft.stickDesigns.models,[yard([])]);assert.match(good.said,/“Bakuran” is outdoors/);
  const still=await project(t,{things:things(yard([{}])),stages:stages()});assert.deepEqual(still.draft.stickDesigns.models,[yard([{}])]);assert.match(still.said,/the old one was kept/);const n=still.seen.asked.length;await still.go({});assert.equal(still.seen.asked.length,n,'not asked for again on Continue');
});
test('a bare place is drawn again instead of changing every shot in it, and people inside each other are moved',async t=>{
  const look=seen=>({route:{provider:'Codex'},scenes:[{sceneId:'s',shotIds:['q'],current:!seen?.asked.length,shots:[{problems:[{check:'details',about:'place',what:'The yard is bare.',fix:'Add the mango tree.'}]}]}]}),yard=table(0,{id:'place-yard',category:'background'});
  const bare=await project(t,{look,things:{place:'place-yard',design:yard,redraw:yard}});assert.equal(bare.run.state,'completed',bare.run.detail);
  assert.equal(bare.seen.asked.filter(b=>b.target).length,0);assert.match(bare.seen.asked[0].instruction,/bare.*mango tree/);
  const apart={line:'apart',tab:'Motion & Animation',shotId:'q',sceneId:'s',text:'Ana and Basti are drawn inside each other.'},clear=()=>({...look(),scenes:[{...look().scenes[0],shots:[{problems:[]}]}]});
  const moved=await project(t,{look:clear,findings:s=>s.asked.length?[]:[apart]});assert.equal(moved.seen.asked.length,1);assert.match(moved.seen.asked[0].target.instruction,/Ana and Basti are drawn inside each other/);
});
const table2=()=>[{id:'m',x:-2,face:1,scale:1},{id:'n',x:2,face:1,scale:1}],seated=()=>({environment:'room',actors:table2(),actions:['m','n'].map(subject=>({subject,kind:'sit',start:0,duration:.5})),props:[]});
test('Check video puts right what this computer can, without an AI request, and only then is there a video',async t=>{
  const {run,seen,said,stages}=await project(t,{stages:{q:seated(),r:{environment:'room',actors:table2(),actions:[],props:[]}}});
  assert.equal(run.state,'completed',run.detail);assert.deepEqual(stages.r.actions.map(a=>[a.subject,a.kind]),[['m','sit'],['n','sit']]);assert.equal(seen.asked.length,0);assert.equal(seen.renders,1);assert.match(said,/Every shot passed, after 1 thing was put right/);
});
test('the hidden browser gets one scene, one shot or the recordings at a time, so a long video never runs into its time limit',async t=>{
  const more=draft=>draft.scenes.push({title:'Two',seconds:0,narration:'',dialogue:[],production:{id:'s2',shots:[]}});
  const {run,seen}=await project(t,{more,findings:s=>s.page.filter(([kind])=>kind==='framing').length<2?['q','r'].map(shotId=>({line:'framed',shotId,sceneId:'s',tab:'Motion & Animation',text:'The face is not in the picture.'})):[],
    look:()=>({route:{provider:'Codex'},scenes:['s','s2'].map(sceneId=>({sceneId,shotIds:[],current:false,shots:[]}))})});
  const asked=kind=>seen.page.filter(p=>p[0]===kind).map(p=>p[1]);assert.ok(run);
  assert.deepEqual(asked('check').slice(0,3).map(q=>[q.scenes.map(s=>s.id).join(),!!q.pictures]),[['s',true],['s2',true],['',false]]);
  assert.deepEqual(asked('framing').map(q=>q.shotIds),[['q'],['r']]);assert.deepEqual(asked('pictures').map(q=>q.wanted),[['s'],['s2']]);
});
test('after captions move, only their scene is checked again, and what was found elsewhere still counts',async t=>{
  const more=draft=>draft.scenes.push({title:'Two',seconds:0,narration:'',dialogue:[],production:{id:'s2',shots:[]}});
  const {run,seen,said}=await project(t,{more,findings:s=>s.page.at(-1)[1].scenes[0].id==='s2'?[{line:'plays',sceneId:'s2',tab:'Motion & Animation',text:'Scene two could not be played.'}]
    :s.moved?.length>1?[]:[{line:'covered',shotId:'q',sceneId:'s',tab:'Captions',text:'The captions cover a face.'}]});
  assert.deepEqual(seen.moved,[['q','bottom'],['q','top']]);assert.match(said,/Moved captions off faces in 1 shot/);
  assert.deepEqual(seen.page.filter(([kind])=>kind==='check').map(([,q])=>q.scenes.map(s=>s.id).join()),['s','s2','','s','s']);
  assert.equal(run.state,'stopped');assert.match(run.detail,/Scene two could not be played\./);
});
test('nothing is exported while Check video does not pass; what a person keeps is not asked about again',async t=>{
  const big={line:'size',shotId:'q',text:'The pot is bigger than the house.'},first=await project(t,{watched:()=>[big]});
  assert.equal(first.run.state,'stopped');assert.equal(first.run.step,'video-fix');assert.equal(first.seen.renders,0);assert.equal(first.seen.asked.length,3,'the AI stops after three attempts');
  assert.match(first.run.detail,/Not exported: 1 thing needs you. “First”: The pot is bigger than the house. Open Check video in Video Production/);assert.equal(first.store.get('SELECT step FROM projects').step,2,'the project opens where it can be fixed');
  // Stopping before the export is no way around it.
  assert.equal((await first.go({stopBeforeExport:true})).run.state,'stopped');
  assert.throws(()=>first.auto.videoCheck.keep('p',[7]),/Choose what to keep/);assert.throws(()=>first.auto.videoCheck.keep('nobody',[]),/not found/);
  first.auto.videoCheck.keep('p',['q '+big.text]);const next=await first.go({stopBeforeExport:false});assert.equal(next.run.state,'completed',next.run.detail);assert.equal(next.seen.renders,1);
});

test('Video Fix follows Check video and retries a failed AI repair before exporting',async t=>{
  assert.equal(autopilotSteps[autopilotSteps.indexOf('video')+1],'video-fix');
  const issue={line:'people',shotId:'q',text:'Lia speaks, but is not in view.'};
  const {run,seen,said}=await project(t,{watched:s=>s.asked.length<2?[issue]:[]});
  assert.equal(run.state,'completed',run.detail);
  assert.equal(seen.asked.length,2);assert.equal(seen.renders,1);
  assert.match(seen.asked[1].target.instruction,/previous fix did not pass/);
  assert.match(seen.asked[1].target.instruction,/Lia speaks/);
  assert.match(said,/Check video found 1 blocking issues/);
  assert.ok(run.requests<=run.budget);
});
test('what somebody kept is asked about again after the shot changed, and choices saved before still count',async t=>{
  const big={line:'size',shotId:'q',text:'The pot is bigger than the house.'},p=await project(t,{watched:()=>[big]}),check=p.auto.videoCheck;
  p.store.run('INSERT OR REPLACE INTO video_check_kept VALUES(?,?)','p',JSON.stringify(['q '+big.text]));assert.deepEqual(check.kept('p'),['q '+big.text]);
  const before=p.stages.q;p.stages.q={environment:'sea',props:[{model:'other',scale:9}]};assert.deepEqual(check.kept('p'),[]);
  const changed=await p.go({});assert.equal(changed.run.state,'stopped');assert.match(changed.run.detail,/pot is bigger/);assert.equal(changed.seen.renders,0);
  if(before)p.stages.q=before;else delete p.stages.q;assert.deepEqual(check.kept('p'),['q '+big.text],'the shot as it was is still meant');
});
test('the AI leaves alone what somebody kept',async t=>{
  let on=false;const look=()=>({route:{provider:'Codex'},scenes:on?[{sceneId:'s',shotIds:['q'],current:true,shots:[{problems:[{check:'action',what:'Mira stands still.',fix:'Make Mira walk.'}]}]}]:[]});
  const p=await project(t,{look,choice:{stopBeforeExport:true}});p.auto.videoCheck.keep('p',['q Mira stands still. Try: Make Mira walk.']);on=true;
  const next=await p.go({});assert.equal(next.run.state,'completed',next.run.detail);assert.equal(next.seen.asked.length,0);
});
test('Export the video only exports: it asks no AI, changes nothing, and looks again only when something changed',async t=>{
  const p=await project(t,{choice:{stopBeforeExport:true}}),music=p.seen.music,looked=p.seen.page.length,shot=JSON.stringify(p.stages);
  const out=await p.go({exportOnly:true,budget:undefined});assert.equal(out.run.state,'completed',out.run.detail);assert.ok(out.run.exportId&&out.run.exportOnly);assert.equal(out.seen.renders,1);
  assert.deepEqual([out.seen.asked.length,out.seen.music-music,out.seen.page.length-looked,JSON.stringify(out.stages)===shot],[0,0,0,true]);assert.match(out.said,/Nothing changed since Check video passed/);
  p.stages.q={environment:'sea'};const again=await p.go({exportOnly:true});assert.equal(again.run.state,'completed',again.run.detail);assert.ok(again.seen.page.length>looked,'a changed video is looked at first');
});
test('an export that finds something stops and says so, without putting it right by itself',async t=>{
  let wrong=[];const p=await project(t,{watched:()=>wrong,choice:{stopBeforeExport:true}});wrong=[{line:'size',shotId:'q',text:'The pot is bigger than the house.'}];p.stages.q={environment:'sea'};
  const out=await p.go({exportOnly:true});assert.equal(out.run.state,'stopped');assert.match(out.run.detail,/Not exported: 1 thing needs you.*press Export the video/s);assert.deepEqual([out.seen.renders,out.seen.asked.length,out.run.exportOnly],[0,0,true]);assert.deepEqual(p.stages.q,{environment:'sea'});
  assert.throws(()=>p.auto.start('p',{exportOnly:true}),/Confirm/);assert.throws(()=>p.auto.start('p',{confirm:true,exportOnly:'yes'}),/Choose whether/);
});
test('what a run saw of a shot goes along with every later question about it, and a new run starts with nothing',async t=>{
  const {seen,go}=await project(t),told=()=>seen.page.filter(([kind,q])=>kind==='video'||kind==='check'&&q.scenes.length).map(([kind,q])=>[kind,q.looks.q?.key]);
  assert.deepEqual(told().slice(0,2),[['check',undefined],['video','check']]);
  seen.page.length=0;await go({});assert.equal(told()[0][1],undefined);
});

test('preparation stops before rendering by default and the owner can start export later',async t=>{
  const first=await project(t,{manualDefault:true});
  assert.equal(first.run.state,'completed',first.run.detail);
  assert.match(first.run.detail,/Ready to render/);
  assert.equal(first.seen.renders??0,0);
  const result=await first.go({exportOnly:true});
  assert.equal(result.run.state,'completed',result.run.detail);
  assert.equal(result.seen.renders,1);
});

test('Autopilot keeps an incomplete first-viewer review open before script approval',async t=>{
  const {run,seen}=await project(t,{incompleteReview:true,words:'Hello'});
  assert.equal(run.state,'stopped');
  assert.match(run.detail,/first-viewer screenplay review did not finish/);
  assert.equal(seen.renders,0);
});

test('Continue can retain a saved script after an incomplete viewer review',async t=>{
  const first=await project(t,{incompleteReview:true,words:'Hello'});
  assert.equal(first.run.state,'stopped');
  const next=await first.go();
  assert.equal(next.run.state,'completed',next.run.detail);
  assert.match(next.said,/First-viewer review was incomplete/);
});

test('Guided checkpoints pause and resume without repeating earlier work',async t=>{
  const workflow={mode:'guided',checkpoints:['script','audio','video']};
  const first=await project(t,{choice:{stopBeforeExport:true,workflow}});
  assert.equal(first.run.state,'paused');assert.equal(first.run.workflow.pending,'script');assert.equal(first.seen.voices,0);
  const second=await first.go({stopBeforeExport:true,workflow,resumeCheckpoint:true});
  assert.equal(second.run.state,'paused');assert.equal(second.run.workflow.pending,'audio');
  assert.deepEqual(second.run.workflow.passed,['script']);
  const third=await first.go({stopBeforeExport:true,workflow,resumeCheckpoint:true});
  assert.equal(third.run.state,'paused');assert.equal(third.run.workflow.pending,'video');
  const last=await first.go({stopBeforeExport:true,workflow,resumeCheckpoint:true});
  assert.equal(last.run.state,'completed');assert.equal(last.run.workflow.pending,null);assert.equal(last.seen.renders,0);
});
