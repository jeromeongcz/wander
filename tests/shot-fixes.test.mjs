// Fix with AI in Check shots: each change is checked, taken back when it does not help, and can be undone.
import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {createShotFixes} from '../app/server/shot-fixes.mjs';
import {until} from './helpers/app-fixtures.mjs';

class Stop extends Error{}
const copy=x=>structuredClone(x),table=low=>({id:'mesa',name:'Mesa',category:'object',parts:[],seats:[],shapes:[{type:'rect',color:'#a0602f',points:[-1,low,1,low+1],width:.1,glow:false}]});
/** A planned project with two shots and one drawing, and stand-ins for the AI, the check and the shared parts. */
function project(t,{answer=()=>({}),findings=()=>[],framing=()=>[],before=()=>{},hand=null}={}){
  const db=new DatabaseSync(':memory:'),store={exec:q=>db.exec(q),get:(q,...a)=>db.prepare(q).get(...a),all:(q,...a)=>db.prepare(q).all(...a),run:(q,...a)=>db.prepare(q).run(...a)};
  db.exec("CREATE TABLE projects(id TEXT PRIMARY KEY);INSERT INTO projects VALUES('p')");before(store);
  const shot=id=>({id,title:'Shot '+id,seconds:4,stage:{shot:'wide',id}}),state={approved:1,busy:false,asked:[],hand,draft:{characters:[],environments:[],props:[{id:'mesa',name:'Mesa'}],scenes:[{production:{id:'s',shots:[shot('a'),shot('b')]}}],stickDesigns:{characters:[],models:[table(2)],approved:{}}}};
  const shots=()=>state.draft.scenes[0].production.shots;
  const creative={read:()=>({approved:state.approved,version:1,draft:copy(state.draft)}),routeOf:()=>({provider:'Codex',model:'m'}),cancel(){},
    saveDraft(_id,{draft}){state.draft=copy(draft);},
    async generate(_id,body){state.asked.push(body);const out=await answer(body,state);if(out.fail)return out;
      if(body.target){assert.equal(state.approved,0,'the plan is open while a shot is changed');Object.assign(shots().find(q=>q.id===body.target.shotId),{title:'New',stage:{shot:'close',by:'ai'}});}
      else state.draft.stickDesigns.models=[out.design??table(0)];return {};}};
  const sequences={inspect:()=>({shots:shots().map(q=>({id:q.id,title:q.title,stage:copy(state.hand??q.stage),stageEdited:!!state.hand}))}),setStickStage(_id,{stage}){state.hand=stage;}};
  const tools={quiet:async()=>{},letGo(){},openPlan(){state.approved=0;},approvePlan(){state.approved=1;},allowAgain(){},busy:()=>state.busy,isStop:e=>e instanceof Stop,
    ai:async(ctx,n,go)=>{if(ctx.signal.aborted)throw new Stop('Cancelled.');ctx.requests+=n;const r=await go();return r.fail?{ok:false,detail:r.fail}:{ok:true,detail:''};},inspect:async()=>({findings:findings(state).map(f=>({tab:'Motion & Animation',sceneId:'s',...f}))}),framing:async()=>framing(state)};
  const fixes=createShotFixes({store,creative,sequences,publish(){},tools});t.after(async()=>{await fixes.close();db.close();});
  const body=items=>({confirm:true,items,requests:items.length,routes:fixes.view('p').routes}),go=async items=>{fixes.start('p',body(items));return until(()=>{const r=fixes.view('p').run;return r.state!=='running'&&r;},'the run did not end',5000);};
  return {fixes,state,go,body,store,creative};
}
const a=(more={})=>({key:'a',shotId:'a',lines:['moves'],look:false,text:'Nobody does anything here.',...more}),still={shotId:'a',line:'moves',text:'Nobody does anything here.'};

test('a shot is changed, found better, and can be put back exactly',async t=>{
  const p=project(t,{findings:s=>s.asked.length?[]:[still]}),was=copy(p.state.draft),run=await p.go([a()]);
  assert.deepEqual([run.state,run.items[0].state,run.done,p.state.approved],['completed','fixed',1,1]);assert.match(p.state.asked[0].target.instruction,/Nobody does anything here/);
  assert.equal(run.items[0].before.shot,'wide');assert.equal(run.items[0].after.shot,'close');
  assert.equal(p.fixes.undo('p',{key:'a'}).run.items[0].state,'undone');assert.deepEqual(p.state.draft,was);assert.equal(p.state.approved,1);
  assert.throws(()=>p.fixes.undo('p',{key:'a'}),/nothing to undo/);
});
test('a change that does not help, or breaks something else, is taken back and stays on the list',async t=>{
  for(const [after,why] of [[still,/did not help/],[{shotId:'a',line:'visible',text:'The picture is blank.'},/something else wrong.*blank/]]){
    const p=project(t,{findings:s=>s.asked.length?[after]:[still]}),was=copy(p.state.draft),run=await p.go([a()]);
    assert.equal(run.items[0].state,'not-fixed');assert.match(run.items[0].reason,why);assert.deepEqual(p.state.draft,was);assert.equal(p.state.approved,1);
  }
});
test('what only an AI saw is called changed, and a missing face is framed again without AI',async t=>{
  const seen=await project(t).go([a({lines:[],look:true})]);assert.equal(seen.items[0].state,'changed');assert.match(seen.items[0].reason,/look again/i);
  const p=project(t,{findings:s=>s.hand?[]:[{...still,line:'framed'}],framing:()=>[{shotId:'a',stage:{shot:'medium'}}]}),run=await p.go([a({lines:['framed']})]);
  assert.deepEqual([run.items[0].state,p.state.asked.length],['fixed',0]);assert.match(run.items[0].reason,/without AI/);p.fixes.undo('p',{key:'a'});assert.equal(p.state.hand,null);
});
test('a stage arranged by hand comes back with undo, and later work by hand is never thrown away',async t=>{
  const p=project(t,{hand:{shot:'mine'},answer:(_b,s)=>{s.hand=null;return {};}});await p.go([a({lines:[],look:true})]);
  p.state.hand={shot:'later'};assert.throws(()=>p.fixes.undo('p',{key:'a'}),/changed again/);assert.deepEqual(p.state.hand,{shot:'later'});
  p.state.hand=null;p.fixes.undo('p',{key:'a'});assert.deepEqual(p.state.hand,{shot:'mine'});
});
test('a drawing is checked too: better is kept, the same fault or no answer is not',async t=>{
  const item={key:'mesa',designId:'mesa',lines:['drawn'],look:false,text:'Mesa: It floats.'},better=project(t),run=await better.go([item]);
  assert.equal(run.items[0].state,'fixed');assert.equal(run.items[0].name,'Mesa');better.fixes.undo('p',{key:'mesa'});assert.deepEqual(better.state.draft.stickDesigns.models,[table(2)]);
  const same=project(t,{answer:()=>({design:table(3)})});assert.match((await same.go([item])).items[0].reason,/same fault/);assert.deepEqual(same.state.draft.stickDesigns.models,[table(2)]);
  const fresh=project(t,{answer:()=>({design:table(3)})});fresh.state.draft.stickDesigns.models=[];const first=(await fresh.go([item])).items[0];assert.equal(first.state,'changed','a new drawing with a fault is not called fixed');assert.match(first.reason,/Still to look at/);
  assert.match((await project(t,{answer:()=>({fail:'No usable design.'})}).go([item])).items[0].reason,/No usable design/);
});
test('an outdoor place that was made from a room is taken out of it first, and comes back when no drawing arrives',async t=>{
  const yard=walls=>({...table(0),id:'place-e',name:'Bakuran',views:[{id:'v',walls}]}),item={key:'place-e',designId:'place-e',lines:['drawn'],look:false,text:'Bakuran: It is outdoors, but drawn as a room.'};
  const run=async answer=>{const p=project(t,{answer});p.state.draft.environments=[{name:'Bakuran',identity:{id:'e',fields:{}}}];p.state.draft.characters=[];p.state.draft.stickDesigns.models=[yard([{}])];p.creative.outdoors=d=>({...d,stickDesigns:{...d.stickDesigns,models:[]}});return {p,item:(await p.go([item])).items[0]};};
  const good=await run(()=>({design:yard([])}));assert.equal(good.item.state,'fixed');assert.equal(good.p.state.asked[0].instruction,'');assert.equal(good.p.state.asked[0].placed,true);
  const none=await run(()=>({fail:'No usable design.'}));assert.equal(none.item.state,'not-fixed');assert.deepEqual(none.p.state.draft.stickDesigns.models,[yard([{}])]);
});
test('an AI limit or a cancel keeps what was done and approves the plan again',async t=>{
  const b={...a(),key:'b',shotId:'b'},p=project(t,{findings:()=>[],answer:body=>{if(body.target.shotId==='b')throw new Stop('Your AI limit was reached. Press Continue when it is available again.');return {};}}),run=await p.go([a(),b]);
  assert.equal(run.state,'stopped');assert.match(run.detail,/^Your AI limit was reached\. What was changed is kept\./);assert.deepEqual(run.items.map(i=>i.state),['changed','not-fixed']);assert.equal(p.state.approved,1);
  let free;const slow=project(t,{answer:()=>new Promise(r=>{free=()=>r({});})});slow.fixes.start('p',slow.body([a(),b]));await until(()=>free,'not asked',2000);slow.fixes.cancel('p');free();
  const end=await until(()=>{const r=slow.fixes.view('p').run;return r.state!=='running'&&r;},'did not stop',2000);assert.equal(end.state,'cancelled');assert.equal(slow.state.approved,1);assert.equal(slow.state.asked.length,1);
});
test('nothing starts without a yes, the right number of requests and a free project',async t=>{
  const p=project(t),ok=p.body([a()]);for(const [body,status] of [[{...ok,confirm:false},400],[{...ok,requests:5},409],[{...ok,routes:{}},409],[{...ok,items:[]},400],[{...ok,items:[a({key:'zz',shotId:'zz'})]},409],[{...ok,items:[a({text:' '})]},400]])
    assert.throws(()=>p.fixes.start('p',body),e=>e.status===status,JSON.stringify(body).slice(0,90));
  p.state.busy=true;assert.throws(()=>p.fixes.start('p',ok),/already being worked on/);p.state.busy=false;
  p.fixes.start('p',ok);assert.throws(()=>p.fixes.start('p',ok),/already being worked on/);assert.throws(()=>p.fixes.undo('p',{key:'a'}),/being worked on/);
});
test('a run the app closed on is ended, and the plan it had open is approved again',t=>{
  const p=project(t);p.store.run("INSERT INTO shot_fixes VALUES('p','running','x',0,1,?,0,0)",JSON.stringify([{key:'a',shotId:'a',state:'waiting'}]));p.state.approved=0;
  let again=0;const next=createShotFixes({store:p.store,creative:{read:()=>({draft:p.state.draft}),routeOf:()=>null},sequences:{},publish(){},tools:{approvePlan(){again++;}}});
  assert.equal(next.view('p').run.state,'stopped');assert.equal(next.view('p').run.items[0].state,'not-fixed');assert.equal(again,1);
});
