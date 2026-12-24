// The watermark: which texts are allowed, and places that are random, repeatable, inside the margins and never on a face.
import assert from 'node:assert/strict';
import test from 'node:test';
import {exportMark,watermarkPlaces,watermarkProblem} from '../app/shared/watermark.ts';
import {facesOnScreen} from '../app/shared/stick/faces.mjs';
import {optionsInput} from '../app/server/export/engine.mjs';
import {defaultExport} from '../app/shared/export.ts';
import {blankKit,watermarkOf} from '../app/shared/publish.ts';

const designs={characters:[],models:[],movements:[],effects:[]},sizes={'16:9':[1920,1080],'9:16':[1080,1920],'1:1':[1080,1080]};
const shot=(sceneId,stage={},more={})=>({title:'Shot '+sceneId,sceneId,from:0,to:4,seconds:4,cues:[{text:'Hello there'}],
  stick:{stage:{environment:'grove',shot:'wide',camera:'static',focus:'a',actors:[{id:'a',x:-1.5,scale:1,face:1},{id:'b',x:1.8,scale:1,face:-1}],actions:[{subject:'a',kind:'walk',start:0,duration:3,targetX:1}],props:[],objects:[],effect:'none',...stage},designs,style:'Bold Line Stickman',speech:[]},...more});
const mark={text:'WANDER',shuffle:0},now=()=>Promise.resolve();

test('any short text is accepted, but not emoji, line breaks or long text',()=>{
  for(const ok of ['WANDER','Peña Stories','© Mga Kwento 2','','Dr. Q & A!'])assert.equal(watermarkProblem(ok),null,ok);
  for(const bad of ['Hi 😀','two\nlines','🇵🇭','x'.repeat(25)])assert.ok(watermarkProblem(bad),JSON.stringify(bad));
  assert.throws(()=>optionsInput({...defaultExport,watermark:{text:'Hi 😀',shuffle:0}}),/emoji/);
  assert.deepEqual(optionsInput({...defaultExport,watermark:{text:' Me ',shuffle:3}}).watermark,{text:'Me',shuffle:3});
});
test('an export without a watermark is the same as one made before watermarks existed',()=>{
  assert.equal('watermark' in optionsInput(defaultExport),false);
  assert.equal(exportMark({on:false,text:'WANDER',shuffle:0}),undefined);assert.equal(exportMark({on:true,text:'  ',shuffle:0}),undefined);
});
test('a new project starts with the text used last, and the first one with WANDER',()=>{
  assert.equal(watermarkOf({},'x').text,'WANDER');
  const kits={a:{...blankKit,updated:1,watermark:{on:true,text:'Old',shuffle:4}},b:{...blankKit,updated:2,watermark:{on:true,text:'Tala',shuffle:9}}};
  assert.deepEqual(watermarkOf(kits,'new'),{on:true,text:'Tala',shuffle:0});assert.equal(watermarkOf(kits,'a').text,'Old');
});
for(const [format,[w,h]] of Object.entries(sizes))for(const world3d of [null,'Sculpted Line 3D'])test(`${format} ${world3d??'flat'}: places keep to the margins and off every face, and repeat`,async()=>{
  const shots=['s1','s1','s2','s3','s4'].map((id,i)=>{const q=shot(id,i===1?{shot:'medium'}:i===3?{shot:'close',focus:'b'}:{});q.stick.world3d=world3d;return q;});
  const places=await watermarkPlaces(shots,mark,format,'p',now);
  assert.deepEqual(await watermarkPlaces(shots,mark,format,'p',now),places);
  assert.notDeepEqual(await watermarkPlaces(shots,{...mark,shuffle:1},format,'p',now),places);
  assert.ok(places.filter(Boolean).length>=4,JSON.stringify(places));
  places.forEach((p,i)=>{
    if(!p)return;
    const l=p.x-p.width/2,r=p.x+p.width/2,t=p.y-p.size/2,b=p.y+p.size/2;
    assert.ok(l>=.119&&r<=.881&&t>=.119&&b<=.881,JSON.stringify(p));
    for(let at=0;at<4;at+=1/30)for(const f of facesOnScreen(shots[i].stick,4,at,w,h))
      assert.ok(l*w>f.cx+f.rx||r*w<f.cx-f.rx||t*h>f.cy+f.ry||b*h<f.cy-f.ry,`shot ${i} at ${at}`);
  });
  // The next scene has it somewhere else.
  for(const [a,b] of [[1,2],[2,3],[3,4]])if(places[a]&&places[b])assert.ok(Math.hypot(places[a].x-places[b].x,places[a].y-places[b].y)>.05,`${a} and ${b}`);
});
test('a shot with nowhere clear, or without a drawn picture, has no watermark',async()=>{
  const huge=shot('s2',{shot:'close',actors:[{id:'a',x:0,scale:1,face:1}],actions:[],inserts:[{preset:'document',presentation:'fullFrame',purpose:'x',start:0,duration:4,title:'Letter',rows:Array.from({length:6},()=>({label:'A',value:'B'}))}]});
  const places=await watermarkPlaces([shot('s1'),huge,{...shot('s3'),stick:null}],mark,'16:9','p',now);
  assert.ok(places[0]);assert.equal(places[1],null);assert.equal(places[2],null);
});
test('a ten-minute video is worked out quickly',async()=>{
  const shots=Array.from({length:120},(_,i)=>shot('s'+Math.floor(i/4),{},{to:5,seconds:5})),began=performance.now();
  await watermarkPlaces(shots,mark,'16:9','p',now);const took=performance.now()-began;
  assert.ok(took<15000,took+' ms');
});
