// A shot is only drawn again for the checks when something it is drawn from has changed.
import assert from 'node:assert/strict';
import test from 'node:test';
import {lookKey} from '../app/client/scene-production/shot-runner.ts';

const shot=(more={})=>({id:'q',title:'One',start:10,end:14,playStart:0,playEnd:4,seconds:4,layers:[],effects:[],audio:[],camera:{pan:0,zoom:0,shake:0},cues:[{text:'Hi',start:0,end:1}],captionLook:{position:'bottom'},
  stick:{style:'Cinematic Cartoon 3D',speech:[],stage:{place:'place-a',actors:[{id:'m',x:0}]},designs:{models:[{id:'place-a',shapes:[1]}]}},...more});
const key=(q,format='9:16',talks=false,cast=[['m','Mira']])=>lookKey(q,format,talks,cast),same=key(shot()),stick=change=>({stick:{...shot().stick,...change}});

test('another place in the video is no change',()=>assert.equal(key(shot({start:3,end:7,playStart:3,playEnd:7})),same));
test('everything that is drawn or said about a shot is a change',()=>{
  const changed={length:shot({seconds:5}),caption:shot({cues:[{text:'Ho',start:0,end:1}]}),'caption place':shot({captionLook:{position:'top'}}),camera:shot({camera:{pan:0,zoom:.1,shake:0}}),
    drawing:shot(stick({designs:{models:[{id:'place-a',shapes:[2]}]}})),people:shot(stick({stage:{place:'place-a',actors:[{id:'m',x:1}]}})),words:shot(stick({speech:[{speakerId:'m',start:0,duration:1}]})),style:shot(stick({style:'Storybook Cartoon 3D'}))};
  for(const [what,q] of Object.entries(changed))assert.notEqual(key(q),same,what);
  assert.notEqual(key(shot(),'16:9'),same);assert.notEqual(key(shot(),'9:16',true),same);assert.notEqual(key(shot(),'9:16',false,[['m','Maria']]),same);
});
test('a shake, a scrolling layer and an effect do depend on the place in the video',()=>{
  for(const more of [{camera:{pan:0,zoom:0,shake:.2}},{layers:[{}]},{effects:[{}]}])assert.notEqual(key(shot({...more,start:3})),key(shot(more)));
});
