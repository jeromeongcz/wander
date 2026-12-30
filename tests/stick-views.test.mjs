// "Match reference view": a shot keeps the viewpoint, walls, furniture and doorway of an approved reference.
import {existsSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {coveredBodies} from '../app/shared/stick/compose.mjs';
import {approvedViews,cleanDesigns,designKey} from '../app/shared/stick/designs.mjs';
import {around,cutOff,describeView,fitted,followView,frameOf,liesFlat,ofShape,pastSides,sizeAt,standsOf,viewOf,worktop} from '../app/shared/stick/views.mjs';
import {handle} from '../app/shared/stick/hands.mjs';
import {validateStage} from '../app/shared/stick/stage.mjs';
import {buildStage} from '../app/shared/stick/build.mjs';
import {flatten} from '../app/shared/stick/paint.mjs';
import {decodePng} from '../app/server/images/codec.mjs';
import {effectFor,effectNodes} from '../app/shared/stick/effects.mjs';
import {applyFix,viewFindings} from '../app/shared/video-check.ts';
import {approveNarrative,compileNarrative,compileScene,plannedShotRefinement,scenePlanningPrompt,scenePlanningSchema} from '../app/server/creative/staged.mjs';
import {compileStickDesigns,stickDesignPrompt,stickDesignSchema} from '../app/server/creative/stick-design.mjs';
import {configDefault} from '../app/shared/creative.ts';
import {fakePhotoSites} from './helpers/fake-photo-sites.mjs';
import {stickAdapter,stickProject} from './helpers/stick-project.mjs';
import {fakeRender} from './helpers/fake-render.mjs';
import {chromePath,openFrames} from './helpers/stick-frames.mjs';
import {room} from './helpers/dining-room.mjs';

const sala=JSON.parse(await readFile(new URL('./fixtures/sala-view.json',import.meta.url),'utf8'));
const flat={id:'place-sala',name:'Sala',category:'object',shapes:[{type:'rect',color:'#86b4cc',points:[-20,0,20,18]},{type:'rect',color:'#8d847b',points:[-20,-12,20,0]}],parts:[],seats:[]};
const designs=(o={})=>cleanDesigns({models:[{...flat,views:[sala]}],...o}),bare=()=>cleanDesigns({models:[flat]});
const actor=(id,x)=>({id,x,face:1,scale:1,color:'#d5a64e'});
const stage=(o={})=>({environment:'room',place:'place-sala',effect:'none',camera:'static',props:[],actors:[actor('a',-1.5),actor('b',1.5)],actions:[],...o});
const view=designs().models[0].views[0],item=name=>view.items.find(i=>i.name.toLowerCase().includes(name)),x=name=>{const b=around(item(name));return (b[0]+b[2])/2;};

test('a view survives saving, and nonsense in it is no view',()=>{
  assert.deepEqual(cleanDesigns(designs()),designs());
  assert.equal(cleanDesigns({models:[{...flat,views:[{items:[]},null,{aspect:'x'}]}]}).models[0].views,undefined);
  const odd=cleanDesigns({models:[{...flat,views:[{...sala,eye:NaN,people:1e9,walls:[{side:'back',x1:1,x2:0}],spots:[{x:'a',y:1}]}]}]}).models[0].views[0];
  assert.ok(odd.eye>0&&odd.people<=4);assert.deepEqual([odd.walls,odd.spots],[[],[]]);
});
test('the sala keeps its corner: windows and sofa left, table in front, photos on the back wall, doorway back right',()=>{
  assert.deepEqual(view.walls.map(w=>w.side).slice(0,2),['left','back']);
  const [left,back]=view.walls;assert.equal(left.x2,back.x1);assert.ok(left.foot[0]<left.foot[1]&&left.top[0]>left.top[1],'the left wall runs away from the camera');
  assert.ok(x('sofa')<0&&item('sofa').base!==undefined);assert.equal(item('window').on,'left');assert.equal(item('photo').on,'back');
  const door=view.items.find(i=>i.kind==='door');assert.ok(around(door)[0]>x('photo'),'the doorway is right of the photos');
  assert.ok(item('table').base<view.walls[1].foot[0],'the table stands in front of the back wall');
  assert.match(JSON.stringify(describeView(view)),/left/);
});
test('9:16 shows everything that matters, and says so when a closer framing does not',()=>{
  for(const shape of [9/16,1,16/9])assert.deepEqual(cutOff(view,frameOf(view,shape)),[],String(shape));
  assert.ok(cutOff(view,frameOf(view,9/16,{zoom:2.5})).length>0);
  assert.equal(pastSides(view,frameOf(view,9/16)),0);assert.ok(pastSides(view,frameOf(view,16/9))>0);
});
test('people get their own places, smaller the farther away, and a place given by hand wins',()=>{
  const stands=standsOf(stage(),view,4),[a,b]=['a','b'].map(id=>stands.get(id));
  assert.ok(a.x<b.x&&Math.hypot(a.x-b.x,a.y-b.y)>.5);assert.ok(sizeAt(view,1)>sizeAt(view,3));
  const moved=standsOf(stage({matchView:{at:{a:{x:2,y:2.5}}}}),view,4).get('a');assert.deepEqual([moved.x,moved.y],[2,2.5]);
});
test('the ground lies under whoever stands on it, and a big thing in front of somebody is noticed',()=>{
  const flat=['Concrete street','Damuhan sa bakuran','Yard of brown earth and grass','Woven mat'],up=['Concrete post street lamp','Tree over the yard','Old chest with a woven mat','Gate ng bakuran'],decor=name=>({on:'floor',kind:'decor',name}),sky=designs().models[0];
  assert.ok(flat.every(n=>liesFlat(decor(n))));assert.ok(!up.some(n=>liesFlat(decor(n))));assert.ok(!liesFlat({...decor('Yard'),on:'back'}));
  const seen=(name,props={})=>{const place={id:'place-sala',name:'Sala',category:'object',shapes:sky.shapes,parts:[],seats:[],views:[{...sala,use:undefined,items:[{id:'big',name,kind:'decor',on:'floor',base:-1,shapes:[{type:'rect',color:'#3f7f3f',points:[-8,-1,8,4.6]}]}]}]},s=stage({matchView:{view:sala.id},...props}),built=buildStage(s,cleanDesigns({models:[place]}),'Cinematic Cartoon 3D',1,4,[],16,9,false,true);return coveredBodies(built,s,{x:0,y:5,w:18,h:10});};
  assert.ok(seen('Damuhan').every(p=>p.share<.05),JSON.stringify(seen('Damuhan')));
  const hidden=seen('Hedge');assert.equal(hidden.length,2);assert.ok(hidden.every(p=>p.share>.6&&p.by.name==='Hedge'),JSON.stringify(hidden));
  assert.deepEqual(seen('Hedge',{actions:[{subject:'a',kind:'lie',start:0,duration:4}]}).map(p=>p.id),['b'],'whoever lies down is covered on purpose');
});
test('without the option nothing changes: same drawing, same approval for places without a view',()=>{
  const draw=(s,d)=>JSON.stringify(buildStage(s,d,'Cinematic Cartoon',1,4,[],900,1600));
  assert.equal(draw(stage(),designs()),draw(stage(),bare()));
  assert.notEqual(draw(stage({matchView:{}}),designs()),draw(stage(),designs()));
  assert.equal(draw(stage({matchView:{view:'gone'}}),designs()),draw(stage(),bare()),'a view that is gone falls back');
  const {views:_views,...plain}=designs().models[0];assert.equal(designKey(bare().models[0]),designKey(plain));assert.ok(!('views' in bare().models[0]));
});
test('a wall with a level top is drawn with real numbers',()=>{
  const level=designs({models:[{...flat,views:[{...sala,walls:sala.walls.map(w=>w.side==='back'?{...w,top:[8,8]}:w)}]}]}),bad=n=>typeof n==='number'?!Number.isFinite(n):!!n&&typeof n==='object'&&Object.values(n).some(bad);
  assert.ok(!bad(buildStage(stage({matchView:{}}),level,'Cinematic Cartoon',1,4,[],900,1600).nodes));
});
test('a stage keeps only a clean choice of view',()=>{
  const check=o=>validateStage(stage(o),{characterIds:['a','b'],seconds:4,title:'Sala'});
  assert.deepEqual(check({matchView:{view:'v',zoom:99,at:{a:{x:1,y:2},'<b>':{x:1,y:1}},junk:1}}).matchView,{view:'v',zoom:4,at:{a:{x:1,y:2}}});
  assert.ok(!('matchView' in check({matchView:null}))&&!('viewAsked' in check({})));
});
test('a shot planned before its place had a view shows that view, unless somebody turned it off',()=>{
  assert.deepEqual(followView(stage(),[view]).matchView,{view:view.id,follow:true});
  assert.equal(followView(stage(),[]).matchView,undefined);
  for(const o of [{ownView:true},{viewAsked:'left'},{matchView:{view:'other'}}])assert.deepEqual(followView(stage(o),[view]),stage(o));
  const kept=o=>validateStage(stage(o),{characterIds:['a','b'],seconds:4,title:'Sala'});
  assert.equal(kept({ownView:true}).ownView,true);assert.equal(kept({matchView:{view:view.id,follow:true}}).matchView.follow,true);
});
test('only an approved view can be matched, and a side nobody drew is flagged',()=>{
  const d=designs();assert.deepEqual(approvedViews(d,'place-sala'),[]);
  d.approved={'place-sala':designKey(d.models[0])};assert.equal(approvedViews(d,'place-sala').length,1);
  const sheet=o=>({shots:[{id:'s',seconds:4,stage:stage(o)}],stickDesigns:d,audio:[]}),[found]=viewFindings(sheet({viewAsked:'The wall behind the camera.'}));
  assert.match(found.text,/does not show: The wall behind the camera\. Add another reference view/);assert.deepEqual(found.fix,{do:'match'});
  assert.equal(viewFindings(sheet({matchView:{view:'gone'}})).length,1);assert.deepEqual(viewFindings(sheet({matchView:{}})),[]);assert.deepEqual(viewFindings(sheet({})),[]);
  const fixed=applyFix(stage({viewAsked:'x'}),{do:'match'});assert.ok(viewOf(fixed,d)&&!fixed.viewAsked);
});

const p={title:'Bahay',title_custom:1,premise:'Two people talk at home',kind:'Original short story',format:'9:16'};
const config={...configDefault,duration:16,sceneCount:1,details:{research:'disabled',fields:{'Production plan format':'Sequences'}}};
const story={title:'Bahay',logline:'Two people talk',storyArc:'They talk.',script:[],characters:[{name:'Ana',description:'A woman'}],environments:[{name:'Sala',description:'A living room'},{name:'Bakuran',description:'A yard'}],props:[],
  scenes:[{title:'Usap',seconds:16,beat:'Ana waits',narration:'',dialogue:[],characters:['Ana'],environment:'Sala',sourceIds:[]}]};
test('planning is told about the view only when there is an approved one, and its choice reaches the shot',()=>{
  const draft=approveNarrative(compileNarrative(story,null,p,config,'n'),p,config,'n'),scene=draft.scenes[0],who=draft.characters[0].identity.id,place='place-'+draft.environments[0].identity.id;
  const before=[scenePlanningPrompt(draft,scene,p,config),JSON.stringify(scenePlanningSchema(draft,scene,config))];
  const model=cleanDesigns({models:[{...flat,id:place,views:[sala]}]}).models[0],seen={...draft,stickDesigns:{...cleanDesigns({models:[model]}),approved:{}}};
  assert.ok(!scenePlanningPrompt(seen,scene,p,config).includes('referenceView')&&!JSON.stringify(scenePlanningSchema(seen,scene,config)).includes('referenceView'),'not approved: not offered');
  assert.ok(!before.join('').includes('referenceView'));
  seen.stickDesigns.approved[place]=designKey(model);
  assert.match(scenePlanningPrompt(seen,scene,p,config),/approved reference views/);assert.ok(JSON.stringify(scenePlanningSchema(seen,scene,config)).includes('referenceView'));
  const shot=(title,referenceView,at='Sala')=>({title,seconds:4,fields:[],characterIds:[who],objectIds:[],camera:'Static',narrationWords:0,dialogueLines:0,stage:{environment:'room',place:at,actors:[actor(who,0)],actions:[],referenceView}});
  const spot=model.views[0].spots.find(s=>!s.sit),match={use:'match',view:model.views[0].id,spots:[{actor:who,spot:spot.id}],why:''};
  const next=compileScene({objective:'x',emotion:'y',style:[],movements:[],shots:[shot('One',match),shot('Two',{use:'other',view:model.views[0].id,spots:[],why:'The wall behind the camera.'}),shot('Three',null),shot('Four',match,'Bakuran')]},seen,scene,p,config,'n');
  const [one,two,three,four]=next.scenes[0].production.shots.map(q=>q.stage);
  assert.deepEqual(one.matchView,{view:match.view,at:{[who]:{x:spot.x,y:spot.y}}});assert.equal(two.viewAsked,'The wall behind the camera.');
  for(const s of [two,three,four])assert.ok(!s.matchView);assert.ok(!('referenceView' in one));
  // A framing chosen by hand stays when the AI changes something else, and goes when the shot moves elsewhere.
  const q=next.scenes[0].production.shots[0];q.stage.matchView={view:match.view,zoom:1.3};
  const target=plannedShotRefinement({type:'shot',sceneId:next.scenes[0].production.id,shotId:q.id,instruction:'Night'},next,p,config,'n'),apply=(ref,at)=>target.apply(shot('One',ref,at)).scenes[0].production.shots[0].stage;
  assert.deepEqual(apply(null).matchView,{view:match.view,zoom:1.3});assert.deepEqual(apply(match).matchView,{view:match.view,zoom:1.3});assert.ok(!apply(null,'Bakuran').matchView);
});
test('a place drawn for both shapes is seen in the one that fits the video, everywhere it is chosen',()=>{
  const tall={...sala,id:'tall'},wide={...sala,id:'wide',aspect:16/9},ids=(views,format)=>ofShape(views,format).map(v=>v.id);
  assert.deepEqual(['9:16','16:9','1:1',undefined].map(f=>ids([tall,wide],f)),[['tall'],['wide'],['wide'],['tall','wide']]);
  assert.deepEqual([ids([tall],'16:9'),ids([wide],'9:16')],[['tall'],['wide']],'a place with one shape is seen as it is');
  const draft=approveNarrative(compileNarrative(story,null,p,config,'n'),p,config,'n'),scene=draft.scenes[0],place='place-'+draft.environments[0].identity.id,model=cleanDesigns({models:[{...flat,id:place,views:[tall,wide]}]}).models[0],own={...cleanDesigns({models:[model]}),approved:{[place]:designKey(model)}},seen={...draft,stickDesigns:own};
  for(const [format,id,other] of [['9:16','tall','wide'],['16:9','wide','tall']]){
    const views=approvedViews(own,place,format);assert.deepEqual(followView(stage({place}),views).matchView,{view:id,follow:true});
    const told=scenePlanningPrompt(seen,scene,{...p,format},config)+JSON.stringify(scenePlanningSchema(seen,scene,config,format));assert.ok(told.includes(`"id":"${id}"`)&&!told.includes(`"id":"${other}"`),format);
    const shot={id:'s',seconds:4,stage:stage({place,viewAsked:'The door.'})},[found]=viewFindings({format,stickDesigns:own,shots:[shot]});
    assert.equal(viewOf(applyFix(shot.stage,found.fix),own).id,id);
  }
});
test('an AI plan seats people only on seats of the room and may put its food on its plate',()=>{
  const draft=approveNarrative(compileNarrative(story,null,p,config,'n'),p,config,'n'),scene=draft.scenes[0],who=draft.characters[0].identity.id,place='place-'+draft.environments[0].identity.id;
  const model=cleanDesigns({models:[{...flat,id:place,views:[room]}]}).models[0],view=model.views[0],[seat]=view.use.seats.filter(s=>s.state==='sure'),spot=view.spots[0],mug=view.use.things.find(t=>t.kind==='mug'),plate=view.use.things.find(t=>t.kind==='plate');
  const seen={...draft,stickDesigns:{...cleanDesigns({models:[model]}),approved:{[place]:designKey(model)}}},prompt=scenePlanningPrompt(seen,scene,p,config),schema=JSON.stringify(scenePlanningSchema(seen,scene,config));
  assert.ok(prompt.includes(seat.id)&&prompt.includes(mug.id));assert.ok(schema.includes(seat.id)&&schema.includes('"onto"'));
  assert.ok(!schema.includes(view.use.seats.find(s=>s.state==='check').id),'a seat that waits for approval is not offered');
  const sit={subject:who,kind:'sit',start:0,duration:.5},down={subject:who,kind:'putdown',object:mug.id,onto:plate.id,start:2,duration:1},shot=(title,at,actions)=>({title,seconds:4,fields:[],characterIds:[who],objectIds:[],camera:'Static',narrationWords:0,dialogueLines:0,stage:{environment:'room',place:'Sala',actors:[actor(who,0)],actions,referenceView:{use:'match',view:view.id,spots:[{actor:who,spot:at}],why:''}}});
  const [one,two,three]=compileScene({objective:'x',emotion:'y',style:[],movements:[],shots:[shot('One',seat.id,[sit,down]),shot('Two',spot.id,[sit]),shot('Three',spot.id,[]),shot('Four',spot.id,[])]},seen,scene,p,config,'n').scenes[0].production.shots.map(q=>q.stage);
  assert.deepEqual(one.matchView,{view:view.id,sit:{[who]:{seat:seat.id,n:0}}});assert.equal(one.actions.find(a=>a.kind==='putdown').onto,plate.id);
  assert.deepEqual(two.matchView,{view:view.id},'who sits does not get a place to stand');assert.deepEqual(three.matchView.at[who],{x:spot.x,y:spot.y});
});
test('seats chosen by hand are used in the other shots of the scene, and only where the same people sit',async t=>{
  const f=await stickProject(t,{format:'9:16',shots:4}),base=`/projects/${f.id}/sequences`,creative=`/projects/${f.id}/creative/`,draft=(await f.doc()).draft,shots=draft.scenes[0].production.shots,place=shots[0].stage.place,model=cleanDesigns({models:[{...flat,id:place,views:[room]}]}).models[0],seat=model.views[0].use.seats.find(s=>s.item==='left').id;
  draft.stickDesigns={...draft.stickDesigns,models:[...draft.stickDesigns.models.filter(m=>m.id!==place),model],approved:{...draft.stickDesigns.approved,[place]:designKey(model)}};
  const sits=[{subject:f.who,kind:'sit',start:0,duration:.5}],view={view:room.id};
  shots.forEach((q,n)=>{q.stage={...q.stage,actions:n<2?sits:[],matchView:view};});
  await f.ok(creative+'draft',{version:(await f.doc()).version,draft});
  const sheet=await f.ok(base),[a,b,c]=sheet.shots;await f.ok(base+'/stick-stage',{shotId:a.id,stage:{...a.stage,matchView:{view:room.id,sit:{[f.who]:{seat,n:0,face:'front'}}}}});
  await f.ok(base+'/stick-stage',{sceneId:a.sceneId,seatsFrom:a.id});
  const after=(await f.ok(base)).shots;assert.deepEqual(after.find(s=>s.id===b.id).stage.matchView.sit[f.who],{seat,n:0,face:'front'});assert.ok(!after.find(s=>s.id===c.id).stage.matchView.sit);
});
test('the AI adds a view beside the flat drawing, and drawing the place again keeps it',()=>{
  const draft={characters:[],props:[],environments:[{name:'Sala',description:'Blue',identity:{id:'sala',fields:{}}}],scenes:[],stickDesigns:{...bare(),approved:{}}},ids=['place-sala'];
  assert.match(stickDesignPrompt(draft,{ids,view:true,photo:'p'}),/Keep its viewpoint exactly/);assert.ok(stickDesignSchema(ids,false,true).properties.models.items.properties.view);
  const {id:_id,...drawn}=sala,made=compileStickDesigns({characters:[],effects:[],models:[{id:'place-sala',view:drawn}]},draft,ids,[],{view:true}),place=made.stickDesigns.models[0];
  assert.deepEqual(place.shapes,bare().models[0].shapes);assert.equal(place.views[0].id,'view-1');assert.equal(place.views[0].items.length,view.items.length);
  assert.throws(()=>compileStickDesigns({models:[{id:'place-sala',view:{items:[]}}]},draft,ids,[],{view:true}),/no usable reference view/);
  const again=compileStickDesigns({characters:[],effects:[],models:[{...flat,shapes:[flat.shapes[0]]}]},made,ids,[],{});assert.equal(again.stickDesigns.models[0].views.length,1);
});

test('the editor, the preview and the export get the same shot',async t=>{
  const seen=[],f=await stickProject(t,{format:'9:16',server:{renderer:fakeRender({seen})}}),base=`/projects/${f.id}/sequences`,creative=`/projects/${f.id}/creative/`;
  const draft=(await f.doc()).draft,place=draft.scenes[0].production.shots[0].stage.place,model=cleanDesigns({models:[{...flat,id:place,views:[sala]}]}).models[0];
  draft.stickDesigns={...draft.stickDesigns,models:[...draft.stickDesigns.models.filter(m=>m.id!==place),model],approved:{...draft.stickDesigns.approved,[place]:designKey(model)}};
  await f.ok(creative+'draft',{version:(await f.doc()).version,draft});
  const shot=(await f.ok(base)).shots[0],matchView={view:sala.id,zoom:1.2,at:{[f.who]:{x:1,y:2.5}}};
  await f.ok(base+'/stick-stage',{shotId:shot.id,stage:{...shot.stage,matchView}});
  const sheet=await f.ok(base);assert.deepEqual(sheet.shots[0].stage.matchView,matchView);
  const preview=(await f.ok(base+'/preview',{shotId:shot.id,fps:30,visualOnly:true})).shots[0].stick;
  assert.deepEqual(preview.stage.matchView,matchView);assert.deepEqual(preview.designs.models.find(m=>m.id===place).views,sheet.stickDesigns.models.find(m=>m.id===place).views);
  await f.compose();
  await f.ok(`/projects/${f.id}/export`,{resolution:'1080p',fps:30,quality:'draft',captions:'off',transition:'Cut',sceneId:null},202);
  for(let i=0;i<400&&!seen.length;i++)await new Promise(r=>setTimeout(r,25));
  assert.ok(seen.length,'the export was handed over');
  const exported=seen[0].scenes.map(s=>s.sequence?.stick).find(Boolean);
  assert.deepEqual(JSON.parse(JSON.stringify(exported)),preview);
});

test('one picture in 2D and in a 3D world, with people standing in it',{skip:!chromePath&&'no browser'},async()=>{
  const shot=(o,world3d,d=designs())=>({id:'s',seconds:4,start:0,end:4,layers:[],effects:[],audio:[],cues:[],camera:{pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:4},stick:{style:'Cinematic Cartoon',designs:d,world3d,stage:stage(o)}});
  const spec=s=>({shot:s,w:270,h:480,time:2}),frames=await openFrames();
  try{
    const [two,three,empty,moved]=(await frames.render([shot({matchView:{}}),shot({matchView:{}},'full'),shot({matchView:{},actors:[]}),shot({matchView:{at:{a:{x:2,y:2.5}}}})].map(spec))).map(b=>b.toString('base64'));
    assert.equal(two,three);assert.notEqual(two,empty);assert.notEqual(two,moved);
  }finally{await frames.close();}
});

test('the AI draws a view from a chosen photo, compares it once, and the place needs approval again',{skip:!chromePath?'no browser':!existsSync('dist/index.html')&&'needs the built app (npx vite build)'},async t=>{
  process.env.HYPERFRAMES_BROWSER_PATH??=chromePath;
  fakePhotoSites(t);const asked=[],{id:_id,...drawn}=sala,offline=stickAdapter();
  const adapter={...offline,generate:async(route,prompt,schema,...rest)=>{if(!schema.properties.models?.items?.properties?.view)return offline.generate(route,prompt,schema,...rest);asked.push([prompt,rest[2]?.length??0]);return {result:{characters:[],effects:[],models:[{id:schema.properties.models.items.properties.id.enum[0],view:drawn}]},actualModel:'fixture',usage:null};}};
  const f=await stickProject(t,{format:'9:16',server:{creativeAdapters:{Codex:adapter}}}),doc=await f.doc(),place='place-'+doc.draft.environments[0].identity.id;
  const ask=async body=>f.call(`/projects/${f.id}/creative/generate`,{version:(await f.doc()).version,stage:'stick-design',designIds:[place],view:true,...body}),had=doc.draft.stickDesigns.models.some(m=>m.id===place);
  if(!had){assert.equal((await ask({})).status,400,'the place is designed first');
    const draft=structuredClone(doc.draft);draft.stickDesigns.models.push(cleanDesigns({models:[{...flat,id:place}]}).models[0]);draft.stickDesigns.approved[place]=designKey(draft.stickDesigns.models.at(-1));await f.ok(`/projects/${f.id}/creative/draft`,{version:doc.version,draft});}
  const {photos:[photo]}=await f.ok(`/projects/${f.id}/reference-photos`,{target:place,words:'sala'}),made=()=>f.doc().then(d=>d.draft.stickDesigns),done=async body=>{const {status,body:{id}}=await ask(body);assert.equal(status,202);for(let i=0;i<800;i++){const job=(await f.ok('/state')).jobs.find(j=>j.id===id);if(['completed','failed'].includes(job?.state)){assert.equal(job.state,'completed',job.detail);return;}await new Promise(r=>setTimeout(r,25));}assert.fail('timed out');};
  await done({photo:photo.id});
  const saved=(await made()).models.find(m=>m.id===place);assert.equal(saved.views.length,1);assert.ok(saved.shapes.length);
  assert.deepEqual(asked.map(a=>a[1]),[1,2],'the photo, then the photo with the drawing');assert.match(asked[1][0],/Picture 2 is the drawing made so far/);
  assert.deepEqual(approvedViews(await made(),place),[]);
  await done({});assert.deepEqual((await made()).models.find(m=>m.id===place).views.map(v=>v.id),['view-1','view-2']);
});
test('a project with several places and their views can still be saved',async t=>{
  const f=await stickProject(t,{format:'9:16'});await f.ok(`/projects/${f.id}/creative/unlock`,{version:(await f.doc()).version});
  const doc=await f.doc(),draft=structuredClone(doc.draft);
  draft.stickDesigns.models.push(...cleanDesigns({models:Array.from({length:6},(_,i)=>({...flat,id:'place-'+i,views:[sala,{...sala,id:'two'}]}))}).models);
  assert.ok(JSON.stringify(draft).length>1_000_000);
  await f.ok(`/projects/${f.id}/creative/draft`,{version:doc.version,draft});
  assert.equal((await f.doc()).draft.stickDesigns.models.filter(m=>m.views?.length===2).length,6);
});
test('what lies on the table is on the one that hands work on, not on the room’s table behind it',()=>{
  const box=(color,points)=>({type:'rect',color,points}),pot={id:'pot',name:'Palayok',category:'object',size:'table',shapes:[box('#a1b2c3',[-.5,0,.5,.8])],parts:[],seats:[]},pan={...pot,id:'pan',name:'Kawali',shapes:[box('#c3b2a1',[-.6,0,.6,.3])]};
  const own=cleanDesigns({models:[{...flat,views:[{...sala,items:sala.items.map((i,n)=>n===sala.items.findIndex(x=>/table/i.test(x.name))?{...i,top:[-1,1,2.5]}:i)}]},pot,pan]});
  assert.ok(own.models[0].views[0].items.some(i=>i.top));
  const props=[{model:'pot',x:-1.5,y:0,scale:1,front:true},{model:'pan',x:1.8,y:0,scale:1,front:true}],drawn=flatten(buildStage(stage({matchView:{},props,actions:[{subject:'a',kind:'stir',object:'pot',start:0,duration:4}]}),own,'plain',2,4,[],360,640).nodes);
  const depth=color=>drawn.find(n=>JSON.stringify(n).includes(color)).z;
  // One layer apart; the room's table lies several layers behind.
  assert.ok(Math.abs(depth('#c3b2a1')-depth('#a1b2c3'))<3.5,depth('#c3b2a1')+' beside '+depth('#a1b2c3'));
});
test('who cooks stands behind the room’s own table and works on it, and the smoke rises from the pot',()=>{
  const box=(color,points)=>({type:'rect',color,points}),table={id:'desk',name:'Long table',kind:'furniture',on:'floor',base:3.1,top:[-.8,1.6,2.9],shapes:[box('#6b4630',[-1.55,1.4,-1.43,2.4]),box('#6b4630',[1.93,1.4,2.05,2.4]),box('#4d2d1d',[-1,2.3,-.92,3.15]),box('#4d2d1d',[1.84,2.3,1.92,3.15]),{type:'polygon',color:'#b9834c',points:[-1.55,2.57,2.05,2.57,1.92,3.22,-1.04,3.22]}]};
  const kitchen={id:'k',name:'Kitchen',aspect:.5625,eye:5.6,people:.85,middle:0,walls:[{side:'back',x1:-2,x2:2,foot:[4,4],top:[8,8]}],floor:[[-2.8,0],[2.8,0],[2.8,2.5],[1,4],[-1,4],[-2.7,2.7]],items:[table],spots:[{id:'l',name:'Left',x:-1.1,y:2.5},{id:'r',name:'Right',x:1.1,y:2.6}]};
  const pot={id:'pot',name:'Palayok',category:'object',size:'table',shapes:[box('#a1b2c3',[-.5,0,.5,.8])],parts:[],seats:[]},own=cleanDesigns({models:[{...flat,views:[kitchen]},pot]});
  const cooking=stage({matchView:{view:'k',follow:true},props:[{model:'pot',x:-1.5,y:0,scale:1,front:true}],actions:[{subject:'a',kind:'stir',object:'pot',start:0,duration:4}]}),shown=viewOf(cooking,own);
  assert.equal(shown.items[0].base,2.3,'a table stands where its legs do');assert.equal(fitted(shown).items[0].base,2.3);
  const top=worktop(shown),stands=standsOf(cooking,shown,4);
  assert.ok(stands.get('a').works&&!stands.get('b').works);assert.equal(stands.get('a').y,top.y);
  for(const id of ['a','b'])assert.ok(stands.get(id).y>2.3,id+' is behind the table');
  const {steam}=buildStage(cooking,own,'plain',2,4,[],360,640);
  assert.equal(steam.length,1);assert.ok(Math.abs(steam[0].x-stands.get('a').x)<.4&&steam[0].y>2.9,JSON.stringify(steam));
  const smoke=effectNodes(effectFor('smoke',own),3,{x:0,y:4,width:4,height:8,from:steam});
  assert.ok(smoke.length>5&&smoke.every(n=>n.y>=steam[0].y),'no smoke below the pot');
});
test('beams of light fall into a room only with the Sunrays atmosphere',async()=>{
  const wall={id:'w',name:'Room',aspect:16/9,eye:5,people:1,middle:0,walls:[{side:'back',x1:-9,x2:9,foot:[.2,.2],top:[9.9,9.9],color:'#a09080'}],items:[{id:'plain',name:'Wall',kind:'decor',on:'back',shapes:[{type:'rect',color:'#a09080',points:[-9,-6,9,16],plain:true}]}],spots:[]};
  const own=cleanDesigns({models:[{...flat,views:[wall]}]}),spec=(effect,style='Cinematic Cartoon 3D')=>({shot:{id:'s',seconds:4,start:0,end:4,layers:[],effects:[],audio:[],cues:[],camera:{pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:4},stick:{style,designs:own,stage:stage({matchView:{},environment:'room',effect,actors:[],actions:[],props:[]})}},w:320,h:180,time:2});
  const frames=await openFrames();let pics;try{pics=(await frames.render([spec('none'),spec('sunrays'),spec('none','Storybook Cartoon 3D'),spec('sunrays','Storybook Cartoon 3D')])).map(decodePng);}finally{await frames.close();}
  // The dark gap between the two beams, against the middle of both.
  const at=(p,x)=>p.rgba[(90*p.width+Math.round(x*p.width))*4],gap=p=>(at(p,.175)+at(p,.435))/2-at(p,.33);
  assert.ok(gap(pics[0])<5,'no beams by themselves: '+gap(pics[0]));assert.ok(gap(pics[1])>gap(pics[0])+8,'beams with Sunrays: '+gap(pics[1]));
  // Storybook has one wide beam: on both sides of its right edge.
  const green=(p,x)=>p.rgba[(45*p.width+Math.round(x*p.width))*4+1],edge=p=>green(p,.79)-green(p,.8);
  assert.ok(edge(pics[2])<6,'no beam by itself in Storybook: '+edge(pics[2]));assert.ok(edge(pics[3])>edge(pics[2])+10,'a beam with Sunrays in Storybook: '+edge(pics[3]));
});
test('who wipes goes to the end of the room’s table and the cloth stays on its top; tears are dried where they stand',()=>{
  const box=(color,points)=>({type:'rect',color,points}),table={id:'desk',name:'Long table',kind:'furniture',on:'floor',base:2.3,top:[-.8,1.6,2.9],shapes:[{type:'polygon',color:'#b9834c',points:[-1.55,2.57,2.05,2.57,1.92,3.22,-1.04,3.22]},box('#6b4630',[-.7,2.3,1.5,2.6])]};
  const spots=[{id:'l',name:'Left',x:-1.1,y:2.5},{id:'r',name:'Right',x:1.7,y:2}],room=spots=>({id:'k',name:'Kitchen',aspect:.5625,eye:5.6,people:.85,middle:0,walls:[{side:'back',x1:-2,x2:2,foot:[4,4],top:[8,8]}],floor:[[-2.8,0],[2.8,0],[2.8,2.5],[1,4],[-1,4],[-2.7,2.7]],items:[table],spots});
  const own=cleanDesigns({models:[{...flat,views:[room(spots)]}]}),at={a:{x:-1.1,y:2.5},b:{x:1.7,y:2}},wipe={subject:'b',kind:'wipe',start:0,duration:4};
  const stands=(actions,places=at)=>{const s=stage({matchView:{view:'k',at:places},props:[],actions}),view=viewOf(s,own);return {view,b:standsOf(s,view,4).get('b')};};
  const {view,b}=stands([wipe]),k=sizeAt(view,b.y);
  assert.ok(b.x>1.6&&b.y<2.3&&b.y>2.2,'in front of the nearer end: '+JSON.stringify(b));
  // Seen from where they stand, as the hands reach for it.
  const wipes={lo:(b.wipes.lo-b.x)/k,hi:(b.wipes.hi-b.x)/k,y:(b.wipes.y-b.y)/k},pose={x:0,face:-1,gesture:{talk:0},actor:{id:'b',scale:1,wipes}};
  for(let t=.6;t<3.4;t+=.1){const {reach}=handle([pose],[wipe],t,{asked:[],props:[]},[],{})[0];assert.ok(reach.x>=wipes.lo&&reach.x<=wipes.hi&&reach.x<-.75,'on the table, sideways: '+reach.x);assert.equal(reach.y,wipes.y);}
  assert.equal(stands([wipe],{...at,b:{x:.3,y:1}}).b.wipes,undefined,'a place chosen by hand stays');
  assert.equal(stands([{...wipe,duration:2},{subject:'a',kind:'cry',start:0,duration:4}]).b.wipes,undefined,'tears');
});
