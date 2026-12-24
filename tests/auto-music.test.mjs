// Music chosen or made without anyone picking it.
import assert from 'node:assert/strict';
import test from 'node:test';
import {moodsOf,pickSong} from '../app/shared/auto-music.ts';
import {composeMusic,musicFile} from '../app/server/audio/own-music.mjs';

const song=(id,moods,filipino=false)=>({id,name:id,moods,filipino,credit:'',duration:60});
test('a song follows the story: its mood, its language, and not the one used last time',()=>{
  assert.equal(moodsOf('Bisperas ng Pasko. Umiiyak si Ana, mag-isa. Noche Buena na.')[0],'christmas');assert.deepEqual(moodsOf('Isang bagay.'),['calm']);assert.equal(moodsOf('Takot at galit si Ben sa panganib.')[0],'tense');
  const songs=[song('en-sad',['sad']),song('ph-sad',['sad'],true),song('ph-sad-2',['sad'],true),song('ph-xmas',['christmas','happy'],true),song('en-happy',['happy'])];
  const pick=(language,moods,recent)=>pickSong(songs,{language,moods,recent})?.id;
  assert.equal(pick('Filipino',['sad']),'ph-sad');assert.equal(pick('English',['sad']),'en-sad');assert.equal(pick('Filipino',['sad'],['ph-sad']),'ph-sad-2');
  assert.equal(pick('Filipino',['christmas','sad']),'ph-xmas');assert.equal(pick('Filipino',['happy']),'en-happy','a Christmas song stays out of other stories');assert.equal(pick('Filipino',['tense']),undefined);
});
test('music the app makes is steady, unclipped and the same every time',()=>{
  const loud=m=>{let n=0;for(const v of m.samples)n+=v*v;return Math.sqrt(n/m.samples.length)/32768;};
  for(const mood of ['happy','calm','sad','tense','hopeful','christmas'])for(const filipino of [false,true]){
    const a=composeMusic({mood,filipino,seed:7,seconds:24}),b=composeMusic({mood,filipino,seed:7,seconds:24});
    assert.ok(a.seconds>20&&a.seconds<36,mood+a.seconds);assert.deepEqual(a.samples.subarray(0,5000),b.samples.subarray(0,5000));assert.ok(loud(a)>.02&&loud(a)<.4,mood+' '+loud(a));
    let peak=0;for(const v of a.samples)peak=Math.max(peak,Math.abs(v));assert.ok(peak<32767);
    // No long silence in the middle.
    const size=a.rate*2;for(let i=0;i+size<a.samples.length-size;i+=size){let n=0;for(let k=i;k<i+size;k++)n+=a.samples[k]**2;assert.ok(Math.sqrt(n/size)/32768>.004,mood+' quiet at '+i/a.rate);}
  }
  // There is a beat: a deep thump lands at the start of a bar once it has come in.
  const m=composeMusic({mood:'happy',seed:3,seconds:24}),bar=60/112*4,deep=at=>{let a=0,b=0;const s=Math.floor(at*m.rate);for(let i=0;i<4000;i++){a+=m.samples[s+i]*Math.cos(2*Math.PI*60*i/m.rate);b+=m.samples[s+i]*Math.sin(2*Math.PI*60*i/m.rate);}return Math.hypot(a,b);};
  assert.ok(deep(bar*4)>deep(bar*4+60/112*1.3)*1.5);
  assert.notDeepEqual(composeMusic({seed:1,seconds:12}).samples,composeMusic({seed:2,seconds:12}).samples);
  const file=musicFile({mood:'calm',seconds:12});assert.equal(file.toString('ascii',0,4),'RIFF');assert.equal(file.readUInt32LE(4),file.length-8);
});
