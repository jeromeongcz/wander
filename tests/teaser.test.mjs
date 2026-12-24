// A teaser: a copy of one approved shot plays before the title and the story.
import assert from 'node:assert/strict';
import test from 'node:test';
import {teaserChoices,teaserOf} from '../app/server/sequence/teaser.mjs';
import {makeTimeline,subtitleFile} from '../app/server/export/native.mjs';
import {masterAudioPlan} from '../app/server/export/master-audio.mjs';
import {teaserFade} from '../app/shared/export-look.ts';

const shots=[4,1,5,9,3,4,4].map((seconds,i)=>({id:'s'+i,sceneId:'scene'+(i>2?2:1),title:'Shot '+i,seconds}));
test('the AI chooses from shots of 2 to 8 seconds that are neither the first nor near the ending',()=>{
  // 30 seconds: what ends after 22.5 could give the ending away.
  assert.deepEqual(teaserChoices(shots).map(q=>q.id),['s2','s4']);
  assert.deepEqual(teaserChoices(shots.slice(0,2)),[]);
});
test('the copy has its own name, starts with a plain cut and belongs to no scene',()=>{
  const copy=teaserOf({...shots[2],stick:{stage:{transition:'Fade',shot:'wide'},previous:{seconds:1}},audio:[{id:'a'}]});
  assert.deepEqual([copy.id,copy.sceneId,copy.teaser,copy.seconds],['teaser',null,true,5]);
  assert.deepEqual(copy.stick.stage,{transition:'Cut',shot:'wide'});assert.equal(copy.stick.previous,undefined);assert.equal(copy.audio.length,1);
});
test('the teaser comes first, then the title, then the story; its captions are in the subtitle file',()=>{
  const say=(text,extra)=>({seconds:4,sequence:{cues:[{start:1,end:2,text}]},...extra});
  const t=makeTimeline([say('Wait',{teaser:true}),say('Hi'),{seconds:2}],30,{lead:2,tail:1});
  assert.deepEqual(t.timeline.map(s=>s.start),[0,6,10]);
  assert.deepEqual([t.titleStart,t.leadSeconds,t.sceneEnd,t.duration,t.frames],[4,2,12,13,390]);
  assert.match(subtitleFile(t.timeline),/00:00:01,000 --> 00:00:02,000\nWait[^]*00:00:07,000 --> 00:00:08,000\nHi/);
  assert.equal(makeTimeline([{seconds:3}],30,{lead:2}).titleStart,0);
});
test('sounds placed on the story stay with the story; the background music runs under both',()=>{
  const music={asset:{id:'m'},duration:60,settings:{gain:.25,loop:false,duck:false,fadeIn:0,fadeOut:0}},placement={id:'p',scope:'all',sceneId:null,shotId:null,assetId:'x',start:1,sourceStart:0,sourceEnd:3,gain:.5,fadeIn:0,fadeOut:0};
  const plan=masterAudioPlan({videoSeconds:10,timeline:[{start:0,seconds:4,sceneId:null,shotId:'teaser',teaser:true},{start:4,seconds:6,sceneId:'a',shotId:'s'}],
    masterSound:{sceneSound:{},music,mix:{placements:[placement],shots:[{id:'s',sceneId:'a',seconds:6}],whole:true,assets:{x:{id:'x'}}}}});
  assert.equal(plan.mix[0].start,5);assert.equal(plan.music[0].start,0);
});
test('the teaser goes to black at its very end',()=>{
  assert.equal(teaserFade(4,2),0);assert.ok(teaserFade(4,3.9)>.5);assert.equal(teaserFade(4,4),1);
});
