import assert from 'node:assert/strict';
import test from 'node:test';
import {buildAudioPlan} from '../app/server/sequence/audio-plan.mjs';
import {audioPrompts,cuePrompt,clock} from '../app/shared/audio-prompt.ts';

const cue=(id,kind,start,end,description,subjectId,action='')=>({id,kind,method:'audio',start,end,description,subjectId,action});
const shots=[
  {id:'s1',sceneId:'a',sceneTitle:'Arrival',title:'Gate',seconds:6,sequences:[cue('c1','narration',.15,5.8,'At dusk, the traveler Sato Ren reaches Mizunoe, a village hidden in the mountains.')]},
  {id:'s2',sceneId:'a',sceneTitle:'Arrival',title:'Street',seconds:5,sequences:[cue('c2','narration',0,2,'At midnight, Ren wakes to children laughing'),cue('c3','narration',2,5,'beneath the floorboards. He finds a trapdoor.')]},
  {id:'s3',sceneId:'b',sceneTitle:'Inn',title:'Door',seconds:4,sequences:[cue('c4','dialogue',.5,2,'“Who is there?”','ren','whispered'),cue('c5','dialogue',2.2,3.5,'“Only me.”','shige')]},
  {id:'s4',sceneId:'c',sceneTitle:'Night',title:'Roof',seconds:3,sequences:[]},
  {id:'s5',sceneId:'d',sceneTitle:'Dawn',title:'Hill',seconds:5,sequences:[cue('c7','narration',1,4,'By morning, the village was gone.')]},
];
const names={ren:'Sato Ren',shige:'Grandmother Shige'};
const directions=new Map([['c1',{emotion:'Calm curiosity',emphasis:'“Mizunoe”',delivery:'Atmospheric and intimate'}]]);
const base=buildAudioPlan({shots,edits:null,speakerOf:id=>names[id]??null,directions});
const plan={...base,project:{title:'The Village Without Children',language:'English',genre:['Mystery','AI decides']},profiles:[
  {id:'N01',identity:'@narrator',name:'Narrator',role:'Narrator',description:'Mature voice with warm, resonant character.',style:'Restrained storytelling',emotion:'Calm',pace:.9,pause:400,pronunciations:[{word:'Mizunoe',say:'mee-zoo-no-eh'}]},
  {id:'C01',identity:'ren',name:'Sato Ren',role:'Character',description:'Young adult voice, polite and observant.',style:'',emotion:'',pace:1,pause:0,pronunciations:[]},
  {id:'C02',identity:'shige',name:'Grandmother Shige',role:'Character',description:'Elderly voice, gentle and secretive.',style:'',emotion:'',pace:1,pause:0,pronunciations:[]}]};

test('the entire project prompt states duration, rules and profiles once, then every cue with exact times',()=>{
  const [{text,seconds,cues}]=audioPrompts(plan);
  assert.equal(seconds,23);assert.equal(cues,6);
  assert.match(text,/^Entire Project — Time-Synchronized Audio Generation/);
  assert.match(text,/Total approved video duration: 23\.000 seconds \(00:23\.000\)/);
  assert.match(text,/Genre: Mystery\n/,'a placeholder genre is not printed');
  assert.equal(text.match(/Global generation rules/g).length,1);
  assert.equal(text.match(/N01 — Narrator/g).length,1,'the profile is defined once; cues refer to its id');
  assert.match(text,/Cue 01 — N01 Narrator\nTime: 00:00\.150–00:05\.800 \(allocated 5\.650 seconds\)\nSilence before this cue: 0\.150 seconds\nEmotion: Calm curiosity\nDelivery: Atmospheric and intimate\nEmphasis: “Mizunoe”\nSpoken script:\nAt dusk,/);
  assert.match(text,/Cue 04 — C01 Sato Ren\nTime: 00:11\.500–00:13\.000/);
  assert.match(text,/Delivery: whispered/,'the cue\'s existing delivery note is kept');
  assert.match(text,/\* Mizunoe — say it as "mee-zoo-no-eh"/);
  assert.match(text,/Pace: about 90% of a natural pace\. Pause about 0\.4 seconds after sentences\./);
});

test('every approved line appears verbatim and no word or phrase times are invented',()=>{
  const [{text}]=audioPrompts(plan);
  for(const line of ['At dusk, the traveler Sato Ren reaches Mizunoe, a village hidden in the mountains.','At midnight, Ren wakes to children laughing','beneath the floorboards. He finds a trapdoor.','“Who is there?”','“Only me.”','By morning, the village was gone.'])
    assert.ok(text.includes('\n'+line),line);
  assert.doesNotMatch(text,/phrase timing/i);
});

test('continuing sentences are marked on both cues and silent shots and scenes are stated',()=>{
  const [{text}]=audioPrompts(plan);
  assert.match(text,/Continuity: the sentence continues in the next cue\. Do not end with falling intonation and do not pause at the boundary\./);
  assert.match(text,/Continuity: continues the sentence from the previous cue/);
  assert.match(text,/Scene — Night \(00:15\.000–00:18\.000\)\nNo speech in this scene\. Keep it silent\./);
  assert.match(text,/Silence after the last cue until 00:23\.000: 1\.000 seconds/);
});

test('an entire scene prompt keeps project cue numbers and times, and measures silence inside the file',()=>{
  const [{text,title}]=audioPrompts(plan,{sceneIds:['b']});
  assert.equal(title,'Scene — Inn');
  assert.match(text,/This file covers: 00:11\.000–00:15\.000\. File time 00:00\.000 is project time 00:11\.000\./);
  assert.match(text,/Cue 04 — C01 Sato Ren/);
  assert.match(text,/Silence before this cue: 0\.500 seconds/);
  assert.doesNotMatch(text,/N01 — Narrator/,'only the voices used in this scene are described');
  assert.doesNotMatch(text,/At dusk/);
});

test('selected scenes stay on the project timeline and leave a left-out scene silent',()=>{
  const [{text,title,seconds}]=audioPrompts(plan,{sceneIds:['b','d']});
  assert.match(title,/^Selected Scenes — Inn, Dawn$/);
  assert.equal(seconds,12);
  const lastGap=/Cue 06 — N01 Narrator\nTime: 00:19\.000–00:22\.000 \(allocated 3\.000 seconds\)\nSilence before this cue: 4\.500 seconds/;
  assert.match(text,lastGap,'the gap counts from the previous cue in this file, across the scenes left out');
});

test('long projects can be split at scene boundaries; each part is a complete prompt',()=>{
  const parts=audioPrompts(plan,{chunkSeconds:12});
  assert.ok(parts.length>=2);
  parts.forEach((part,i)=>{
    assert.match(part.text,new RegExp('Part '+(i+1)+' of '+parts.length));
    assert.equal(part.text.match(/Global generation rules/g).length,1);
    assert.match(part.text,/Voice profiles/);
  });
  assert.equal(parts.reduce((n,p)=>n+p.cues,0),6,'every cue is in exactly one part');
  assert.equal(audioPrompts(plan,{chunkSeconds:1000}).length,1);
});

test('a single cue prompt carries its voice, direction, pronunciation, target and continuity',()=>{
  const text=cuePrompt(plan,'c2');
  assert.match(text,/^Say exactly these words:\nAt midnight, Ren wakes to children laughing\nLanguage: English\nVoice: N01 — Narrator\. Mature voice/);
  assert.match(text,/Target duration: 2\.0 seconds \(project time 00:06\.000–00:08\.000\)/);
  assert.match(text,/The sentence continues in the next cue/);
  assert.match(text,/Pronunciation: Mizunoe = mee-zoo-no-eh/);
  assert.match(cuePrompt(plan,'c1'),/Emotion: Calm curiosity\nDelivery: Atmospheric and intimate\nEmphasis: “Mizunoe”/);
  assert.equal(cuePrompt(plan,'missing'),'');
});

test('a dialogue cue with no identified speaker is called out in a combined prompt',()=>{
  const withUnknown=buildAudioPlan({shots:[{id:'x',sceneId:'a',sceneTitle:'A',title:'T',seconds:5,sequences:[cue('u1','dialogue',0,2,'“Hello.”',null)]}],edits:null,speakerOf:()=>null});
  const [{text}]=audioPrompts({...withUnknown,project:plan.project,profiles:[]});
  assert.match(text,/Cue 01 has no identified speaker in the approved plan\. Resolve it in Creative Studio before recording; do not guess a voice\./);
  assert.match(text,/Cue 01 — Unresolved speaker/);
});

test('the prompt generator does not hardcode a genre, a gender or a voice type',()=>{
  const [{text}]=audioPrompts({...plan,project:{...plan.project,genre:[]},profiles:plan.profiles.map(p=>({...p,description:'',style:'',emotion:'',pronunciations:[],pace:1,pause:0}))});
  assert.doesNotMatch(text,/\b(horror|male|female|man|woman)\b/i);
  assert.doesNotMatch(text,/Genre:/);
  assert.equal(clock(66),'01:06.000');
});
