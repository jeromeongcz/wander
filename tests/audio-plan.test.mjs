import assert from 'node:assert/strict';
import test from 'node:test';
import {buildAudioPlan,timelineShots,normalizeProfile,normalizeDirection} from '../app/server/sequence/audio-plan.mjs';

const cue=(id,kind,start,end,description,subjectId,action='')=>({id,kind,method:'audio',start,end,description,subjectId,action});
const shots=[
  {id:'s1',sceneId:'a',sceneTitle:'Arrival',title:'Gate',seconds:6,sequences:[cue('c1','narration',.15,5.8,'At dusk, the traveler reaches the village.'),{id:'bg',kind:'background',method:'frames',start:0,end:6}]},
  {id:'s2',sceneId:'a',sceneTitle:'Arrival',title:'Street',seconds:5,sequences:[cue('c2','narration',0,2,'At midnight, Ren wakes to children laughing'),cue('c3','narration',2,5,'beneath the floorboards. He finds a trapdoor.')]},
  {id:'s3',sceneId:'b',sceneTitle:'Inn',title:'Door',seconds:4,sequences:[cue('c4','dialogue',.5,2,'“Who is there?”','ren'),cue('c5','dialogue',1.8,3.5,'“Only me.”','shige'),cue('c6','dialogue',3.6,4,'“Wait.”',null)]},
];
const names={ren:'Sato Ren',shige:'Grandmother Shige'};
const plan=buildAudioPlan({shots,edits:null,speakerOf:id=>names[id]??null});
const cues=plan.scenes.flatMap(s=>s.shots.flatMap(q=>q.cues));

test('project time follows the shots in timeline order, not the sum of recording lengths',()=>{
  assert.equal(plan.seconds,15);
  assert.deepEqual(plan.scenes.map(s=>[s.id,s.start,s.end]),[['a',0,11],['b',11,15]]);
  const byId=Object.fromEntries(cues.map(c=>[c.id,c]));
  assert.deepEqual([byId.c1.start,byId.c1.end],[.15,5.8]);
  assert.deepEqual([byId.c2.start,byId.c3.end],[6,11]);
  assert.deepEqual([byId.c4.start,byId.c4.end],[11.5,13]);
  assert.equal(byId.c1.shotStart,.15);
});

test('silence before each cue and planned overlaps are measured from the previous cue',()=>{
  const byId=Object.fromEntries(cues.map(c=>[c.id,c]));
  assert.equal(byId.c1.gapBefore,.15);
  assert.equal(byId.c2.gapBefore,.2);
  assert.equal(byId.c3.gapBefore,0);
  assert.equal(byId.c5.gapBefore,-.2,'the second speaker starts before the first finishes: a planned overlap');
});

test('a sentence that does not finish continues into the next cue of the same speaker',()=>{
  const byId=Object.fromEntries(cues.map(c=>[c.id,c]));
  assert.equal(byId.c2.continuesNext,true);assert.equal(byId.c3.continuesFromPrevious,true);
  assert.equal(byId.c1.continuesNext,false);
  assert.equal(byId.c4.continuesNext,false,'a finished sentence does not continue');
});

test('the approved wording is carried unchanged and cue numbers follow project order',()=>{
  assert.equal(cues.find(c=>c.id==='c4').text,'“Who is there?”');
  assert.deepEqual(cues.map(c=>c.number),[1,2,3,4,5,6]);
});

test('a dialogue cue with no identified speaker is flagged, never invented',()=>{
  assert.deepEqual(plan.unresolved.map(u=>u.cueId),['c6']);
  assert.equal(cues.find(c=>c.id==='c6').speaker,null);
  assert.equal(cues.find(c=>c.id==='c1').speaker,'Narrator');
});

test('a saved timeline edit reorders and trims the prompt timeline',()=>{
  const edited=timelineShots(shots,[{id:'s3',start:0,end:4},{id:'s1',start:1,end:6},{id:'s2',start:0,end:5}]);
  assert.equal(edited.custom,true);
  assert.deepEqual(edited.shots.map(x=>[x.shot.id,x.start,x.end]),[['s3',0,4],['s1',4,9],['s2',9,14]]);
  const trimmed=buildAudioPlan({shots,edits:[{id:'s3',start:0,end:4},{id:'s1',start:1,end:6},{id:'s2',start:0,end:5}],speakerOf:id=>names[id]??null});
  const first=trimmed.scenes.flatMap(s=>s.shots).find(x=>x.id==='s1').cues[0];
  assert.equal(first.start,4,'the cue starts at the start of the trimmed shot window');
  assert.equal(first.cutByTrim,true,'the trim cuts the first second of the line, so it is flagged');
  assert.equal(timelineShots(shots,[{id:'s1'}]).outdated,true,'edits that no longer fit these shots are ignored');
});

test('profile text and cue direction are validated and kept as plain text',()=>{
  assert.deepEqual(normalizeProfile({description:'  Warm   voice ',pronunciations:[{word:'Mizunoe',say:'mee-zoo-no-eh'}]}),
    {description:'Warm voice',style:'',emotion:'',pronunciations:[{word:'Mizunoe',say:'mee-zoo-no-eh'}]});
  for(const bad of [{description:'x'.repeat(301)},{pronunciations:[{word:'a',say:''}]},{pronunciations:[{word:'A',say:'x'},{word:'a',say:'y'}]},{pronunciations:'no'},{style:'bad\u0001'}])
    assert.throws(()=>normalizeProfile(bad),JSON.stringify(bad));
  assert.deepEqual(normalizeDirection({emotion:'Calm',emphasis:'“lantern”'}),{emotion:'Calm',emphasis:'“lantern”',delivery:''});
  assert.throws(()=>normalizeDirection({delivery:'x'.repeat(301)}));
});
