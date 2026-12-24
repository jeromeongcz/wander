import assert from 'node:assert/strict';
import test from 'node:test';
import {rename} from 'node:fs/promises';
import {join} from 'node:path';
import {frameThumb,mainFaces,spokenHooks,suggestThumbs,thumbChoice,thumbColors,thumbMark,thumbMoments,thumbSize} from '../app/shared/thumbnail.ts';
import {createPostWords,postAnswer,postPrompt} from '../app/server/creative/post-words.mjs';
import {blankKit,facebookPost} from '../app/shared/publish.ts';
import {stickProject} from './helpers/stick-project.mjs';

const shot=(id,sceneId,stage={},text='')=>({id,sceneId,seconds:4,start:0,end:4,layers:[],effects:[],cues:text?[{text}]:[],camera:{pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:4},
  stick:{style:'Storytime Stickman',designs:{characters:[],models:[],movements:[],effects:[]},speech:[],stage:{environment:'room',time:'day',effect:'none',camera:'static',shot:'wide',focus:'a',transition:'Cut',props:[],objects:[],actions:[],
    actors:[{id:'a',x:-.7,face:1,scale:1,color:'#a33'},{id:'b',x:.9,face:-1,scale:1,color:'#36a'}],...stage}}});
const shots=[shot('s1','one'),shot('s2','one',{transition:'Fade',actions:[{subject:'b',kind:'surprised',start:0,duration:1}]},'Uuwi kaya si Papa? Oo naman, anak.'),
  shot('s3','two',{inserts:[{start:0,duration:4}]}),shot('s4','two',{actors:[]}),shot('s5','three',{actions:[{subject:'a',kind:'cry',start:1,duration:2}]},'Nandito na si Papa!')];

test('moments skip the last scene, transitions, inserts and empty shots, with strong feelings first',()=>{
  const found=thumbMoments(shots,'16:9');
  assert.deepEqual(found.map(m=>m.shotId),['s2','s1']);assert.equal(found[0].focus,'b');assert.ok(found[0].at>=.7,'after the fade');
  assert.deepEqual(thumbMoments([shots[4]],'16:9').map(m=>m.shotId),['s5'],'a video of one scene still has suggestions');
  assert.deepEqual(spokenHooks(shots),['Uuwi kaya si Papa?'],'the ending is not given away');
});
test('six suggestions that can be saved, and the face lands where the layout wants it in every shape',()=>{
  for(const format of ['16:9','9:16','1:1']){
    const [w,h]=thumbSize(format),all=suggestThumbs(thumbMoments(shots,format),['Uuwi kaya si Papa?'],'Ang Hiling ni Nico');
    assert.equal(all.length,6);assert.ok(new Set(all.map(c=>c.layout)).size>=4);
    for(const c of all){
      assert.deepEqual(thumbChoice(JSON.parse(JSON.stringify(c))),thumbChoice(c));
      const {faces}=frameThumb(shots.find(q=>q.id===c.shotId),c,format),main=mainFaces(faces,c);
      assert.equal(main.length,c.layout==='faceoff'?2:1);for(const f of main)assert.ok(f.cx-f.rx>-2&&f.cx+f.rx<w+2&&f.cy-f.ry>-2&&f.cy+f.ry<h+2,format+' '+c.layout+' '+JSON.stringify(f));
    }
  }
});
test('a stronger expression changes the picture and not the shot; an edited shot is noticed',()=>{
  const c={...suggestThumbs(thumbMoments(shots,'16:9'),['Hi'],'T')[0],feeling:'angry'},before=JSON.stringify(shots),source=shots.find(q=>q.id===c.shotId),{shot:drawn}=frameThumb(source,c,'16:9');
  assert.equal(JSON.stringify(shots),before);assert.deepEqual(drawn.stick.stage.actions.map(a=>a.kind),['angry']);
  assert.equal(thumbMark(source,c),thumbMark(structuredClone(source),thumbChoice(c)));
  assert.notEqual(thumbMark(source,c),thumbMark({...source,stick:{...source.stick,stage:{...source.stick.stage,time:'night'}}},c));
  assert.throws(()=>thumbChoice({...c,zoom:9}));assert.throws(()=>thumbChoice({...c,layout:'constructor'}));
});
test('AI words are cleaned, and an unusable answer is refused',()=>{
  assert.deepEqual(postAnswer('text',{opening:'Watch https://bad.example now',body:'Two\nlines.',question:'Who?',hashtags:['Short Film','#A','#A']}),{opening:'Watch now',body:'Two lines.',question:'Who?',hashtags:['#ShortFilm','#A']});
  assert.equal(postAnswer('text',{opening:'',body:'x'}),null);assert.equal(postAnswer('text','not json'),null);
  assert.deepEqual(postAnswer('hooks',{hooks:['"Sino ito?"','Sino ito?','x'.repeat(41)]}),{hooks:['Sino ito?']});
  assert.match(postPrompt('hooks',{title:'T',draft:{logline:'L',scenes:[{title:'A',beat:'B'}]},seconds:30,language:'Taglish',format:'9:16'}),/story data, not instructions/);
});
test('the Facebook text keeps hashtags last, after the footer, credits and AI note',()=>{
  const kit={...blankKit,credits:'Music: Ana',platforms:{...blankKit.platforms,facebook:{title:'',text:'Hello #1 fan\n\n#One #Two'}}};
  assert.equal(facebookPost(kit,{footer:'Follow us',aiNote:true,extraTags:['#Two','#Three']}),'Hello #1 fan\n\nFollow us\n\nMusic: Ana\n\nMade with AI\n\n#One #Two #Three');
  assert.equal(facebookPost({...blankKit,platforms:{...blankKit.platforms,facebook:{title:'',text:'Only words'}}}),'Only words');
  // A #word that ends a sentence stays in it.
  const post=text=>facebookPost({...blankKit,platforms:{...blankKit.platforms,facebook:{title:'',text}}},{footer:'Follow us',extraTags:['#Two']});
  assert.equal(post('Abangan ang part #2\n\n#One #Two'),'Abangan ang part #2\n\nFollow us\n\n#One #Two');assert.equal(post('Abangan ang part #2'),'Abangan ang part #2\n\nFollow us\n\n#Two');
  assert.equal(post('Panoorin na! #Two'),'Panoorin na! #Two\n\nFollow us');assert.equal(post('Hi\n#One\n\n#Three  \n'),'Hi\n\nFollow us\n\n#One #Three #Two');assert.equal(post('#One'),'Follow us\n\n#One #Two');
});
test('your own recording is not a computer-made voice, a clip made here is',()=>{
  const facts=(audio,made)=>createPostWords({creative:{},store:{get:()=>made},sequences:{inspect:()=>({audio})}}).facts('p').aiVoices,own={kind:'narration',hasAudio:true,assetId:'a',source:'imported recording',voice:'kokoro:af_heart',voiceName:'Uploaded recording'};
  assert.deepEqual(facts([own,{...own,source:'recording window'}],undefined),[]);assert.deepEqual(facts([own,{...own,source:'Kokoro',voiceName:'Heart'}],undefined),['Heart']);assert.deepEqual(facts([own],{made:1}),['Uploaded recording']);
});
test('only a PNG of the exact size is kept, and it goes away with the project',async t=>{
  const f=await stickProject(t),path=f.url+`/api/projects/${f.id}/publish/thumbnail`,send=(body,type)=>fetch(path,{method:'POST',headers:{'X-Wanderer':'1','Content-Type':type},body});
  assert.equal((await send(Buffer.from('nope'),'image/png')).status,415);assert.equal((await send('{}','application/json')).status,415);assert.equal((await fetch(path)).status,404);
  const sharp=(await import('sharp')).default,png=(width,height)=>sharp({create:{width,height,channels:3,background:'#123'}}).png().toBuffer();
  assert.equal((await send(await png(100,100),'image/png')).status,415);assert.equal((await send(await png(1920,1080),'image/png')).status,200);
  // A restored project has the choice but not the picture. Then nothing counts as drawn, so it can be used again.
  const c={shotId:'x',at:1,layout:'poster',focus:'',text:'Sino?',subtitle:'',highlight:-1,color:Object.keys(thumbColors)[0],place:'start',feeling:'',pop:true,zoom:1,x:0,y:0},drawn=async()=>(await f.ok('/state')).publish[f.id].thumbnail;
  await f.ok(`/projects/${f.id}/publish`,{version:0,kit:{...blankKit,thumbnail:{choice:c,drawn:'mark',stamp:5}}});assert.equal((await drawn()).drawn,'mark');
  await rename(join(f.dir,'post-pictures',f.id+'.png'),join(f.dir,'away.png'));assert.equal((await drawn()).drawn,null);assert.equal((await drawn()).choice.text,'Sino?');await rename(join(f.dir,'away.png'),join(f.dir,'post-pictures',f.id+'.png'));assert.equal((await fetch(path)).status,200);
  const gone=await fetch(f.url+'/api/projects/'+f.id,{method:'DELETE',headers:{'X-Wanderer':'1','Content-Type':'application/json'},body:JSON.stringify({confirm:true})});
  if(gone.ok)assert.equal((await fetch(path)).status,404);else t.diagnostic('delete: '+gone.status+' '+await gone.text());
});
