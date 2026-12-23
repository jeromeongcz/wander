// Voices that fit who is speaking, word times from the voice itself, and captions that can be read over any picture.
import assert from 'node:assert/strict';
import test from 'node:test';
import {storyteller} from '../app/shared/storyteller.mjs';
import {edgeVoice,distinctEdgeVoice,edgeVoiceOptions,isEdgeVoice,runEdgeSpeech,wordsFrom} from '../app/server/audio/edge-voice.mjs';
import {captionLookAt,drawCaption,drawCaptionAt,captionLayoutOf} from '../app/shared/caption-look.ts';
import {phrases,cueWords} from '../app/shared/caption-words.ts';
import {placement} from '../app/shared/stick/inserts.mjs';
import {stickProject} from './helpers/stick-project.mjs';

const who=(id,name)=>({name,identity:{id,fields:{}}}),scene=(narration,...characters)=>({narration,characters});
test('a first-person story is told by the one main character the narration never names',()=>{
  const characters=[who('m','Mara'),who('n','Nico'),who('l','Aunt Lita')];
  const story=[scene('Apat na araw lang ako sa bahay. Gusto kong marinig ang kuwento ni Nico.','Mara','Nico'),scene('Naipadala ko ang matrikula.','Mara','Nico'),scene('Tulog siya.','Mara','Nico','Aunt Lita')];
  assert.equal(storyteller({characters,scenes:story})?.name,'Mara');
  assert.equal(storyteller({characters,scenes:[scene('I waited for Nico.','Mara','Nico')]})?.name,'Mara');
  assert.equal(storyteller({characters,scenes:[scene('Mara waited for Nico in the kitchen.','Mara','Nico')]}),null,'third person');
  assert.equal(storyteller({characters,scenes:[scene('I waited.','Mara','Nico')]}),null,'two could be telling it');
});
test('each online voice has a lower and a higher form, sent as a pitch and labelled as such',async()=>{
  assert.equal(edgeVoiceOptions().length,12);
  assert.equal(edgeVoice('edge:fil-PH-BlessicaNeural@low').gender,'female');assert.equal(isEdgeVoice('edge:fil-PH-BlessicaNeural@odd'),false);
  assert.match(edgeVoiceOptions().find(v=>v.id==='edge:fil-PH-BlessicaNeural@low').label,/Blessica.*lower/);
  let sent;await runEdgeSpeech('Hi','edge:fil-PH-BlessicaNeural@low',undefined,undefined,{transport:async a=>{sent=a;throw new Error('x')}}).catch(()=>{});
  assert.equal(sent.voice,'fil-PH-BlessicaNeural');assert.match(sent.pitch,/^-\d+Hz$/);
  await runEdgeSpeech('Hi','edge:fil-PH-BlessicaNeural',undefined,undefined,{transport:async a=>{sent=a;throw new Error('x')}}).catch(()=>{});
  assert.equal(sent.pitch,'+0Hz');
});
test('word times are read from the voice service, and anything unreadable is left out',()=>{
  const item=(Text,Offset,Duration,Type='WordBoundary')=>({Type,Data:{Offset,Duration,text:{Text}}});
  assert.deepEqual(wordsFrom([item('Apat',1e6,4e6),item('na',6e6,2e6),item('.',1,1,'SentenceBoundary'),{}]),[{word:'Apat',start:.1,end:.5},{word:'na',start:.6,end:.8}]);
});
test('a few words at a time: short groups that follow the spoken words',()=>{
  const {words}=cueWords({start:0,end:4,text:'Gusto kong marinig ang kuwento ni Nico tungkol sa klase.'}),groups=phrases(words);
  assert.equal(groups.map(g=>g.text).join(' '),'Gusto kong marinig ang kuwento ni Nico tungkol sa klase.');
  assert.ok(groups.every(g=>g.text.split(' ').length<=3));assert.equal(groups[1].start,groups[0].end);assert.equal(groups.at(-1).end,4);
});
const recorder=()=>{const calls=[];return {calls,ctx:new Proxy({measureText:t=>({width:t.length*10})},{get:(o,k)=>k in o?o[k]:(...a)=>{calls.push([k,...a]);},set:(o,k,v)=>{calls.push(['set '+String(k),v]);o[k]=v;return true;}})};};
const strokes=look=>{const r=recorder();drawCaption(r.ctx,360,640,'sana',{enabled:true,preset:'minimal',size:'medium',position:'bottom',...look});return r.calls.filter(c=>c[0]==='strokeText').length;};
test('text with no box behind it always gets a dark edge, unless the person turned the outline off',()=>{
  assert.equal(strokes({}),1);assert.equal(strokes({preset:'cinematic'}),1);assert.equal(strokes({outline:false}),0);assert.equal(strokes({preset:'classic'}),0);
});
test('while a card is up the captions move to the bottom, and the card leaves that space free',()=>{
  const look={enabled:true,preset:'minimal',size:'medium',position:.21},shot=presentation=>({stick:{stage:{inserts:[{preset:'document',presentation,purpose:'p',start:1,duration:4,title:'T',rows:[{label:'a',value:'b'}]}]}}});
  assert.equal(captionLookAt(look,shot('overlay'),.5),look);assert.equal(captionLookAt(look,shot('overlay'),2).position,'bottom');assert.equal(captionLookAt(look,{},2),look);
  for(const presentation of ['overlay','fullFrame'])for(const [w,h] of [[390,693],[640,360]]){
    const o=shot(presentation).stick.stage.inserts[0],p=placement(o,w,h),{y,font}=captionLayoutOf(captionLookAt(look,shot(presentation),2),w,h);
    assert.ok(p.y+p.ch*p.s<=y-font*.7,`${presentation} ${w}x${h}`);
  }
});
test('people of one gender get voices of their own while there are enough, an older one the lower voice',()=>{
  const plain='edge:fil-PH-BlessicaNeural';
  assert.equal(distinctEdgeVoice('Filipino','female',[]),plain);assert.equal(distinctEdgeVoice('Filipino','female',[plain],true),plain+'@low');
  assert.equal(distinctEdgeVoice('Filipino','female',[plain,plain+'@low']),plain+'@high');assert.equal(distinctEdgeVoice('Filipino','female',[plain,plain+'@low',plain+'@high']),plain);
});
test('a new story gives everyone a voice of their own and the storyteller hers; a wrong choice is pointed out and fixed in one step',async t=>{
  const f=await stickProject(t,{narration:'I walk to see Lita.',others:[{name:'Aunt Lita',description:'Her aunt, a woman of sixty'}],dialogue:[{speaker:'Mira',line:'Good morning.'},{speaker:'Aunt Lita',line:'Come in, child.'}]});
  const path=`/projects/${f.id}/sequences`,sheet=()=>f.ok(path),s=await sheet(),[story,mira,lita]=s.audio.filter(a=>['narration','dialogue'].includes(a.kind));
  assert.equal(story.voice,mira.voice);assert.notEqual(mira.voice,lita.voice);assert.match(lita.voice,/@low$/);assert.equal(s.teller,null);assert.deepEqual(s.sharedVoices,[]);
  await f.ok(path+'/voice',{sequenceId:story.id,voice:'edge:en-PH-JamesNeural'});
  const wrong=(await sheet()).teller;assert.equal(wrong.name,'Mira');assert.equal(wrong.voice,mira.voice);assert.match(wrong.now,/James/);
  await f.ok(path+'/voice',{sequenceId:story.id,voice:wrong.voice});assert.equal((await sheet()).teller,null);
  await f.ok(path+'/voice',{sequenceId:lita.id,voice:mira.voice});
  const [same]=(await sheet()).sharedVoices;assert.deepEqual([same.name,same.with],['Aunt Lita','Mira']);assert.notEqual(same.voice,mira.voice);
  await f.ok(path+'/voice',{sequenceId:same.sequenceId,voice:same.voice});assert.deepEqual((await sheet()).sharedVoices,[]);
});
