// Check shots: every fault is made on purpose and must be found, and a good shot must come back clean.
import assert from 'node:assert/strict';
import test from 'node:test';
import {openFrames} from './helpers/stick-frames.mjs';
import {planFindings,rate,isMust,checkSignature,reframes} from '../app/shared/shot-check.ts';
import {cleanDesigns} from '../app/shared/stick/designs.mjs';
import {useFor} from '../app/shared/stick/furnish.mjs';
import {firstReady,readyLooks} from '../app/shared/stick/ready-looks.mjs';
import {room,stool} from './helpers/dining-room.mjs';

const look={type:'human',skin:'#a5673f'},box=(x1,y1,x2,y2,color)=>({type:'rect',points:[x1,y1,x2,y2],color});
const models=[{id:'wall',name:'Tall screen',category:'prop',shapes:[box(-1.6,0,1.6,5.4,'#3355aa')]},{id:'void',name:'Dark place',category:'environment',shapes:[box(-30,-10,30,30,'#000000')]}];
const shot=(stage={},more={})=>({id:'s1',seconds:3,start:0,end:3,layers:[],effects:[],audio:[],cues:[],camera:{pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:3},
  stick:{style:'Storytime Stickman',speech:[],designs:{characters:[],models,movements:[],effects:[],cast:['a','b'],people:{}},
    stage:{environment:'room',time:'day',effect:'none',shot:'medium',camera:'static',transition:'Cut',actors:[{id:'a',x:0,face:1,scale:1,color:'#cc4444'}],actions:[{id:'w',subject:'a',kind:'wave',start:.5,duration:1}],objects:[],props:[],...stage}},...more});

test('faults put into a drawn shot are found, and a good shot is clean',{timeout:120_000},async t=>{
  const f=await openFrames({extra:"import * as Q from './app/client/scene-production/shot-quality.ts';window.__q=s=>({...Q.pictureFindings(s,'9:16',id=>({a:'Ana',b:'Basti'})[id]??id),still:Q.nothingHappens(s),quick:Q.hurriedCaption(s)});window.__v=(list,rate)=>Q.voiceLevel(new Float32Array(list),rate);"});
  t.after(()=>f.close());
  const look=s=>f.evaluate(s=>window.__q(s),s),lines=r=>r.findings.map(x=>x.line);
  const good=await look(shot());assert.deepEqual(good.findings,[],JSON.stringify(good.facts));assert.equal(good.still,false);assert.equal(good.quick,null);

  const hidden=await look(shot({props:[{model:'wall',x:0,y:0,scale:1,front:true}]}));
  assert.deepEqual(lines(hidden),['covered'],JSON.stringify(hidden.facts));assert.match(hidden.findings[0].text,/Ana’s face is behind something/);
  const pair=[{id:'a',x:0,face:1,scale:1,color:'#cc4444',fixed:true},{id:'b',x:.25,face:-1,scale:1,color:'#4444cc',fixed:true}];
  assert.ok(lines(await look(shot({actors:pair}))).includes('covered'),'one person standing in front of another');

  const away=await look(shot({}, {camera:{pan:0,tilt:0,zoom:2.4,shake:0,focus:0,start:-3,end:.01}}));
  assert.ok(lines(away).includes('framed'),JSON.stringify(away.facts));
  const dark=await look(shot({place:'void',time:'night',actors:[],actions:[]}));assert.ok(lines(dark).includes('visible'),JSON.stringify(dark.facts));

  const words=[{start:0,end:3,text:'Uuwi ako bago maghatinggabi, pangako'}],at=position=>({cues:words,captionLook:{enabled:true,preset:'boxed',size:'large',position}});
  assert.deepEqual(lines(await look(shot({},at('bottom')))),[]);
  const over=await look(shot({},at(.62)));assert.deepEqual(lines(over),['covered'],JSON.stringify(over.facts));assert.match(over.findings[0].text,/Captions cover Ana/);

  assert.equal((await look(shot({actions:[]}))).still,true);
  assert.match((await look(shot({},{cues:[{start:0,end:.5,text:'Hindi ko na maabutan ang huling biyahe pauwi'}],captionLook:{enabled:true,preset:'classic',size:'medium',position:'bottom'}}))).quick,/0\.5 s/);

  const tone=(gain,clip=1)=>Array.from({length:8000},(_,i)=>i<4000?Math.max(-clip,Math.min(clip,gain*Math.sin(i/3))):0);
  const [normal,quiet,cut]=await Promise.all([tone(.4),tone(.01),tone(4)].map(list=>f.evaluate(l=>window.__v(l,8000),list)));
  assert.ok(normal.db>-14&&normal.clipped===0);assert.ok(quiet.db<-38);assert.ok(cut.clipped>.05);
});

test('the plan’s own faults are listed with where they are',()=>{
  const sheet={shots:[{id:'q1',sceneId:'s1',stage:{actors:[{id:'a'}]}},{id:'q2',sceneId:'s1',stage:{actors:[{id:'b'}]}}],renderingStyle:'plain',stickCast:[{id:'a',name:'Ana'},{id:'b',name:'Basti'}],
    stickDesigns:{characters:[{id:'a',type:'human'}],models:[],effects:[],approved:{}},
    audio:[{id:'n1',title:'Narration',shotId:'q1',kind:'narration',hasAudio:true,overlong:true},{id:'d1',title:'Dialogue 1',shotId:'q2',kind:'dialogue',hasAudio:false,pending:{overlong:false}}],
    approvals:{shots:[{id:'q1',approved:true,ready:true},{id:'q2',approved:false,ready:false}]},placements:[{scope:'all',sceneId:null,shotId:null,assetName:'Awit.mp3',problems:['It is longer than the video.']}],
    sharedVoices:[{name:'Basti',with:'Ana',sequenceId:'d1'}],captions:{enabled:true,cues:[]}};
  const found=planFindings(sheet,[{id:'s1',title:'One'},{id:'s2',title:'Two'}]),by=line=>found.filter(f=>f.line===line).map(f=>f.text);
  assert.deepEqual(by('scenes'),['“Two” has no shots yet.']);assert.deepEqual(by('references'),['Ana is not approved.']);assert.deepEqual(by('recorded'),['Dialogue 1 is waiting for your approval.']);
  assert.deepEqual(by('fits'),['Narration is longer than its time.']);assert.equal(by('approved').length,1);assert.deepEqual(by('music'),['Awit.mp3: It is longer than the video.']);
  assert.deepEqual(by('stock'),['Basti has no design.']);assert.equal(by('voices').length,1);assert.deepEqual(by('captions'),['Narration has no caption.']);
  assert.equal(rate(found,'q1'),'Must fix');assert.equal(rate(found.filter(f=>!isMust(f)),'q1'),'Look again');assert.equal(rate([],'q1'),'Good');assert.equal(rate(found,'q2'),'Look again','waiting for approval is not a fault of the shot');
  const clean={...sheet,placements:[]};assert.deepEqual(planFindings(clean,[]).filter(f=>f.line==='music'),[],'no music is fine');
  assert.notEqual(checkSignature(sheet),checkSignature(clean));assert.equal(checkSignature(sheet),checkSignature(structuredClone(sheet)));
  const approvedNow={...sheet,stickDesigns:{...sheet.stickDesigns,approved:{a:'1'}},approvals:{shots:sheet.approvals.shots.map(q=>({...q,approved:true}))}};assert.equal(checkSignature(approvedNow),checkSignature(sheet),'approving does not undo the check');
});
test('somebody seen from behind goes to the side of the group before the framing is changed',()=>{
  const stage={camera:'static',actions:[],actors:[{id:'a',x:-2},{id:'b',x:2},{id:'c',x:.5,view:'back'}]};
  assert.deepEqual(reframes(stage,'a')[0].actors.map(a=>a.x),[-2,2,3.8]);assert.equal(reframes(stage,'c').length,3,'whoever the shot is about stays');assert.equal(stage.actors[2].x,.5);
});
test('a vehicle in front of whoever the shot is about goes behind them first, with its rider',()=>{
  const stage={camera:'static',actions:[],actors:[{id:'a',x:0,depth:2},{id:'r',x:-1,depth:-1}],objects:[{id:'trike',x:-1,depth:-1,riders:[{actor:'r'}]}]},[first]=reframes(stage,'a');
  assert.equal(first.objects[0].depth,3.5);assert.deepEqual(first.actors.map(a=>a.depth),[2,3.5]);assert.equal(stage.objects[0].depth,-1);
  assert.equal(reframes(stage,'r').length,3,'nobody is moved behind what they ride themselves');assert.equal(reframes({...stage,objects:[{id:'trike',x:0,depth:5}]},'a').length,3,'one that is behind them already stays');
});
test('the drawn picture says who hides whose face while they speak, and Wander arranges the people first',async()=>{
  const seats=['front','behind'],[place]=cleanDesigns({models:[{id:'place-dining',name:'Dining',category:'object',shapes:[{type:'rect',color:'#86b4cc',points:[-20,0,20,18]}],parts:[],seats:[],views:[{...room,items:[...room.items,stool('front',0,1.4,1.2,.3)]}]}]}).models,v=place.views[0];
  const view={...v,use:useFor(v,{...v.use,seats:v.use.seats.map(s=>seats.includes(s.item)?{...s,state:'approved'}:s)})},id=item=>view.use.seats.find(s=>s.item===item).id,look=n=>firstReady+readyLooks.findIndex(l=>l.name===n&&l.sheet==='Storybook characters');
  const shot=keep=>({id:'s',seconds:8,start:0,end:8,layers:[],effects:[],audio:[],cues:[],camera:{pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:8},stick:{style:'Storybook Cartoon 3D',world3d:null,speech:[{speakerId:'mom',start:1,duration:3}],designs:{characters:[],models:[{...place,views:[view]}],movements:[],effects:[],approved:{},looks:{dad:look('Father'),mom:look('Mother')},cast:['dad','mom']},
    stage:{environment:'room',place:'place-dining',effect:'none',camera:'static',props:[],actors:['dad','mom'].map((id,i)=>({id,x:i*2,face:1,color:'#d5a64e'})),actions:['dad','mom'].map(subject=>({subject,kind:'sit',start:0,duration:.5})),matchView:{view:view.id,keep,sit:{dad:{seat:id('front'),n:0},mom:{seat:id('behind'),n:0}}}}}});
  const f=await openFrames({extra:"import * as Q from './app/client/scene-production/shot-quality.ts';window.__q=s=>Q.pictureFindings(s,'9:16',id=>({dad:'Father',mom:'Mother'})[id]??id).findings.filter(q=>q.line==='covered').map(q=>q.text);"});
  try{
    assert.deepEqual(await f.evaluate(s=>window.__q(s),shot(true)),['Father hides Mother’s face while they speak.']);
    assert.deepEqual(await f.evaluate(s=>window.__q(s),shot(false)),[]);
  }finally{await f.close();}
});
