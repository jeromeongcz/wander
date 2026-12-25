import test from 'node:test';
import assert from 'node:assert/strict';
import {soundEvents,soundTracks} from '../app/shared/stick/sound-events.mjs';
import {locomotion} from '../app/shared/stick/motion.mjs';

const stage={actors:[{id:'a',x:-2,scale:1}],objects:[{id:'bus',model:'bus'},{id:'cart',model:'cart'}],effect:'rain',
  actions:[{subject:'a',kind:'walk',start:1,duration:2,targetX:0},{subject:'bus',kind:'drive',start:.5,duration:3,targetX:4},{subject:'cart',kind:'path',start:0,duration:1,points:[[0,0],[1,1]]}]};
const designs={models:[{id:'bus',category:'land'},{id:'cart',category:'object'}]};
const of=kind=>soundEvents(stage,designs,4).filter(e=>e.kind===kind);

test('a footstep sounds on the frame where a foot lands',()=>{
  const steps=of('footstep');
  assert.ok(steps.length>=2);
  for(const step of steps){
    const t=step.start-1,grounded=time=>locomotion(time,2,2,'walk',1).feet.filter(f=>f.grounded).length;
    assert.ok(t>0&&t<=2+1e-9);
    assert.ok(t>=2-1e-9||grounded(t+1/240)>grounded(t-1/240)||grounded(t+1/240)===2,'a foot has just landed at '+t);
  }
});
test('an engine lasts exactly while a powered vehicle moves, and rain while it rains',()=>{
  assert.deepEqual(of('engine').map(e=>[e.subject,e.start,e.duration]),[['bus',.5,3]]);
  assert.deepEqual(of('rain').map(e=>[e.start,e.duration]),[[0,4]]);
  assert.equal(soundEvents({...stage,effect:'none'},designs,4).some(e=>e.kind==='rain'),false);
});
test('only kinds with a chosen, audible sound become tracks',()=>{
  const events=soundEvents(stage,designs,4);
  assert.deepEqual(soundTracks(events,{},1,'s'),[]);
  assert.deepEqual(soundTracks(events,{engine:{assetId:'x',gain:0}},1,'s'),[]);
  const [track,...rest]=soundTracks(events,{engine:{assetId:'x',gain:.5}},1,'s');
  assert.deepEqual(rest,[]);
  assert.deepEqual([track.kind,track.src,track.start,track.duration,track.offset],['sound','x',.5,3,0]);
  assert.ok(track.gain>0&&track.gain<.5);
  assert.equal(new Set(soundTracks(events,{footstep:{assetId:'x',gain:1}},1,'s').map(t=>t.id)).size,of('footstep').length);
});

import {builtInKinds,builtInSound} from '../app/server/audio/built-in-sounds.mjs';
import {soundKinds} from '../app/shared/stick/sound-events.mjs';
import {stickProject} from './helpers/stick-project.mjs';
test('doors, paper, phones and the place itself make their sounds at the right moment',()=>{
  const room={environment:'room',actors:[{id:'a',x:-4,scale:1}],actions:[{subject:'a',kind:'walk',start:.2,duration:2,targetX:0},{subject:'a',kind:'pickup',object:'s',start:3,duration:1}],inserts:[{preset:'phone',start:5,duration:2},{preset:'document',start:7,duration:2}]};
  const events=soundEvents(room,{models:[{id:'s',name:'Bank slips'}]},9),at=k=>events.filter(e=>e.kind===k).map(e=>+e.start.toFixed(2));
  assert.deepEqual([at('door'),at('paper'),at('phone'),at('room'),at('outside')],[[.2],[3.63,7],[5.15],[0],[]]);
  assert.deepEqual(soundEvents({environment:'forest',actors:[],actions:[]},{},4).map(e=>e.kind),['outside']);
});
test('a steady sound repeats to fill its moment; a short one plays once',()=>{
  const tracks=soundTracks([{id:'r',kind:'room',start:0,duration:20},{id:'f',kind:'footstep',start:1,duration:.3}],{room:{assetId:'x',gain:1,seconds:8},footstep:{assetId:'y',gain:1,seconds:.2}},1,'s');
  assert.deepEqual(tracks.map(t=>[t.start,t.duration]),[[0,8],[8,8],[16,4],[1,.3]]);assert.equal(new Set(tracks.map(t=>t.id)).size,4);
});
test('every built-in sound is a real, unclipped recording that comes out the same each time, and loops meet without a click',()=>{
  assert.deepEqual([...builtInKinds].sort(),[...soundKinds].sort());
  for(const kind of builtInKinds){
    const {bytes,seconds,rate}=builtInSound(kind);assert.deepEqual(bytes,builtInSound(kind).bytes,kind);
    const s=new Int16Array(bytes.buffer.slice(bytes.byteOffset+44,bytes.byteOffset+bytes.length));assert.equal(s.length,Math.round(seconds*rate));
    const peak=s.reduce((m,v)=>Math.max(m,Math.abs(v)),0);assert.ok(peak>3000&&peak<20000,kind+' '+peak);
    let step=0;for(let i=1;i<s.length;i++)step=Math.max(step,Math.abs(s[i]-s[i-1]));
    assert.ok(Math.abs(s[0]-(['room','outside','rain','engine'].includes(kind)?s.at(-1):0))<=step*1.05+400,kind+' starts cleanly');
  }
});
test('one tap adds the built-in sounds to a project, once, and keeps a sound the person chose',async t=>{
  const f=await stickProject(t),path=`/projects/${f.id}/sequences`,sheet=async()=>(await f.ok(path)).stickSounds;
  assert.equal((await sheet()).music,false);
  await f.ok(path+'/stick-sounds',{builtIn:true});
  const first=await sheet();assert.deepEqual(Object.keys(first.choices).sort(),[...soundKinds].sort());
  await f.ok(path+'/stick-sounds',{kind:'rain',assetId:first.choices.room.assetId,gain:.5});await f.ok(path+'/stick-sounds',{builtIn:true});
  const again=await sheet();assert.equal(again.choices.rain.gain,.5);assert.equal(again.library.length,first.library.length);
  const out=await f.ok(path+'/preview',{shotId:(await f.doc()).draft.scenes[0].production.shots[0].id,visualOnly:true});
  assert.ok(out.shots[0].audio.some(a=>a.src?.includes(first.choices.outside.assetId)||a.src?.includes(first.choices.footstep.assetId)));
});
