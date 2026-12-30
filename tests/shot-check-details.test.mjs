// Check shots: the details that used to be seen only in the finished video, and what an AI may be asked to change about them.
import assert from 'node:assert/strict';
import test from 'node:test';
import {designProblems} from '../app/shared/stick/design-check.mjs';
import {checkLines,fixItems,planFindings} from '../app/shared/shot-check.ts';
import {lookChecks,lookPrompt,readLook} from '../app/server/creative/shot-look.mjs';
import {inEachOther} from '../app/client/scene-production/shot-quality.ts';

const who=(id,x,more={})=>({id,x,face:1,scale:1,color:'#cc4444',fixed:true,...more}),name=id=>({a:'Ana',b:'Basti'})[id];
const shot=(actors,actions=[],world3d=null)=>({id:'s1',seconds:4,stick:{style:'Cinematic Cartoon',...(world3d?{world3d}:{}),speech:[],designs:{characters:[],models:[],movements:[],effects:[],cast:['a','b'],people:{}},
  stage:{environment:'room',time:'day',effect:'none',shot:'medium',camera:'static',transition:'Cut',actors,actions,objects:[],props:[]}}});

test('people drawn inside each other are found, flat and in the 3D world',()=>{
  for(const world of [null,'Graphic Novel 3D']){
    assert.match(inEachOther(shot([who('a',0),who('b',.3)],[],world),name)??'',/Ana and Basti/,String(world));
    assert.equal(inEachOther(shot([who('a',-2),who('b',2)],[],world),name),null);
  }
  assert.equal(inEachOther(shot([who('a',0)]),name),null);
  assert.equal(inEachOther(shot([who('a',-1),who('b',1)],[{id:'h',subject:'a',with:'b',kind:'hug',start:.3,duration:3.5}]),name),null,'a hug is meant to be close');
});
test('what a shot shows without a design, or with a visible fault, is named once',()=>{
  const table={id:'mesa',name:'Mesa',category:'object',parts:[],seats:[],shapes:[{type:'rect',color:'#a0602f',points:[-1,2,1,3],width:.1,glow:false}]};
  const sheet={renderingStyle:'Cinematic Cartoon',stickCast:[],stickDesigns:{characters:[],models:[table],effects:[],approved:{}},stickThings:[{id:'mesa',name:'Mesa',use:'object'},{id:'gasera',name:'Gasera',use:'object'},{id:'silya',name:'Silya',use:'object'}],
    shots:['q1','q2'].map(id=>({id,sceneId:'s1',stage:{actors:[],props:[{model:'mesa',x:0,y:0,scale:1},{model:'gasera',x:1,y:0,scale:1}]}})),audio:[],approvals:{shots:[]}};
  const found=planFindings(sheet,[]).filter(f=>f.line==='drawn');
  assert.deepEqual(found.map(f=>[f.designId,f.text]),[['mesa','Mesa: It floats above the ground instead of resting on it.'],['gasera','Gasera is shown but has no design.']]);
  assert.ok(checkLines.some(l=>l.id==='drawn'&&!l.must)&&checkLines.some(l=>l.id==='apart'&&!l.must));
});
test('one request for each shot or drawing, and none for what an AI cannot change',()=>{
  const at={sceneId:'s1',shotId:'q1',tab:'Motion & Animation'};
  const items=fixItems([{...at,line:'moves',text:'Nobody does anything here.'},{...at,line:'framed',text:'Ana sits on nothing.',look:true},{line:'drawn',tab:'References',designId:'mesa',text:'Mesa: It floats.'},
    {...at,line:'covered',tab:'Captions',text:'Captions cover Ana’s face.'},{line:'voices',tab:'Audio',text:'Same voice.'},{...at,line:'approved',text:'Ready for you to approve.'},{line:'plays',sceneId:'s1',tab:'Motion & Animation',text:'This scene could not be played.'}]);
  assert.deepEqual(items,[{key:'q1',shotId:'q1',sceneId:'s1',lines:['moves'],look:true,text:'Nobody does anything here. Ana sits on nothing.'},{key:'mesa',designId:'mesa',lines:['drawn'],look:false,text:'Mesa: It floats.'}]);
  assert.ok(fixItems(Array.from({length:9},()=>({...at,line:'moves',text:'x'.repeat(200)})))[0].text.length<=480);
});
test('the AI look judges details, and says whether the shot or the place has to change',()=>{
  const draft={logline:'l',characters:[],environments:[{name:'Bakuran',description:'A yard with a mango tree and pots.'}],scenes:[{title:'One',environment:'Bakuran',beat:'b',narration:'',dialogue:[],characters:[],production:{shots:[{title:'q',seconds:4,fields:{},dialogue:[]}]}}]};
  const prompt=lookPrompt(draft,0,false);assert.match(prompt,/- details: nobody sits/);assert.match(prompt,/mango tree/);assert.doesNotMatch(prompt,/lack of detail/);
  const good={shot:1,...Object.fromEntries(lookChecks.map(c=>[c,'good']))},read=problems=>readLook({shots:[{...good,details:'problem',problems}]},1)[0].problems;
  assert.deepEqual(read([{check:'details',about:'place',level:'stop',what:'The yard is bare.',fix:'Add the tree.'}]),[{check:'details',about:'place',level:'stop',what:'The yard is bare.',fix:'Add the tree.'}]);
  assert.equal(read([{check:'details',what:'She sits on nothing.',fix:'Add a chair.'}])[0].about,'shot');
  assert.equal(readLook({shots:[{...good,details:undefined}]},1),null);
});

test('the check judges things as large as they are drawn, and a place by the view its shots show',()=>{
  const box=(x1,y1,x2,y2)=>({type:'rect',points:[x1,y1,x2,y2],color:'#884422'}),wide={id:'pan',category:'object',shapes:[box(-3,0,6,1.5)]},view={id:'v',name:'Corner'};
  assert.match(designProblems({...wide,name:'Statue'},'object').join(' '),/larger/);
  assert.deepEqual([designProblems({...wide,name:'Kawali',size:'table'},'object'),designProblems({...wide,name:'Kawali',size:'big'},'object')],[[],[]],'the app draws these small beside people');
  const eatery={id:'eatery',name:'Eatery',shapes:[box(-20,0,20,18),box(-20,-12,20,0),box(-4,1.2,-1,1.5),box(-2.7,0,-2.4,1.2)],views:[view]};
  const told=stage=>planFindings({shots:[{id:'q',title:'Q',stage:{place:'eatery',actors:[],...stage}}],scenes:[],audio:[],approvals:{shots:[]},stickDesigns:{models:[eatery]},stickThings:[{id:'eatery',name:'Eatery',use:'place'}]},[]).filter(f=>f.line==='drawn').map(f=>f.text);
  assert.deepEqual(told({matchView:{view:'v'}}),[]);
  assert.match(told({}).join(' '),/one leg/,'a shot without the view shows the flat drawing');
});

test('only what a viewer would notice stops the video; the rest is a note',async()=>{
  const {blocking,videoFindings}=await import('../app/shared/video-check.ts');
  const sheet={shots:[{id:'q',sceneId:'s',title:'One',seconds:4}],audio:[],approvals:{shots:[]},captions:{enabled:true,cues:[]}};
  const look={scenes:[{sceneId:'s',current:true,shotIds:['q'],shots:[{problems:[{check:'details',level:'note',what:'A cup is missing.',fix:''},{check:'action',level:'stop',what:'Nobody hugs.',fix:''},{check:'place',what:'Saved before there were levels.',fix:''}]}]}]};
  const all=videoFindings(sheet,{look});
  assert.equal(all.length,3);assert.deepEqual(blocking(all).map(f=>f.text),['Nobody hugs.','Saved before there were levels.']);
});
