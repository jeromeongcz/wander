// Check video: what each shot is told about, and that every change it offers is one a shot can take.
import assert from 'node:assert/strict';
import test from 'node:test';
import {applyFix,fixedStages,fromShotCheck,stageFindings} from '../app/shared/video-check.ts';
import {validateStage} from '../app/shared/stick/stage.mjs';
import {actorPose} from '../app/shared/stick/motion.mjs';
import {captionCues} from '../app/server/audio/engine.mjs';
import {wordAt} from '../app/shared/caption-words.ts';

const names={person:id=>({m:'Nanay Mercy',n:'Nico',t:'Tatay'})[id],thing:id=>({rice:'Kanin',chicken:'Manok'})[id]};
const who=(id,x)=>({id,x,face:1,scale:1,color:'#d5a64e'}),sit=(...ids)=>ids.map(subject=>({subject,kind:'sit',start:0,duration:.5})),prop=(model,scale=.6,more={})=>({model,x:0,y:.5,scale,front:true,motion:'none',...more});
const stage=(more={})=>({environment:'room',effect:'none',camera:'static',shot:'medium',actors:[who('m',-2),who('n',0)],actions:[],props:[],objects:[],comic:[],...more});
const shot=(id,own,more={})=>({id,sceneId:'s1',title:id,seconds:4,stage:own,sequences:[],...more}),told=text=>[{kind:'narration',start:0,end:4,description:text}];
const said=(...shots)=>stageFindings(shots,names).map(f=>[f.shotId,f.line,f.text]);

test('a shot is held beside the one before it: who sits, where they are, what lies there, how big it is and what time it is',()=>{
  const first=stage({actions:sit('m','n'),props:[prop('rice'),prop('chicken')],time:'night'});
  assert.deepEqual(said(shot('a',first),shot('b',stage({actions:sit('m','n'),props:[prop('rice'),prop('chicken')],time:'night'}))),[]);
  assert.deepEqual(said(shot('a',first),shot('b',stage({props:[prop('chicken',1)],time:'day',actors:[who('m',2),who('n',0)]}))),[
    ['b','follows','It is day here, but night in the shot before.'],['b','follows','Nanay Mercy and Nico sat in the shot before, but stand here.'],['b','follows','Nico and Nanay Mercy changed places since the shot before.'].map((v,i)=>i===2?'Nanay Mercy and Nico changed places since the shot before.':v),
    ['b','follows','Kanin from the shot before is gone.'],['b','size','Manok is bigger than in the shot before.']]);
});
test('what is meant is left alone: getting up, walking over, a thing given away, a close view, another place',()=>{
  const first=stage({actions:sit('m','n'),props:[prop('rice')]});
  assert.deepEqual(said(shot('a',first),shot('b',stage({props:[prop('rice')],actions:['m','n'].map(subject=>({subject,kind:'stand',start:0,duration:1}))}))),[]);
  assert.deepEqual(said(shot('a',stage({actions:[{subject:'m',kind:'walk',start:0,duration:3,targetX:2}]})),shot('b',stage({actors:[who('m',2),who('n',0)]}))),[]);
  assert.deepEqual(said(shot('a',stage({props:[prop('chicken')],actions:[{subject:'m',kind:'give',with:'n',object:'chicken',start:0,duration:2}]})),shot('b',stage())),[]);
  assert.deepEqual(said(shot('a',stage({props:[prop('rice')]})),shot('b',stage({shot:'close',focus:'m'}))),[]);
  assert.deepEqual(said(shot('a',first),shot('b',stage({environment:'village'}))),[]);
});
test('a feeling the narrator tells is seen, on the one it is about; what did not happen is not asked for',()=>{
  const laugh=stageFindings([shot('a',stage(),{sequences:told('Tumingin si Nico at natawa.')})],names)[0];
  assert.equal(laugh.line,'action');assert.deepEqual(laugh.fix.actions.map(a=>[a.subject,a.kind]),[['n','laugh']]);
  assert.deepEqual(stageFindings([shot('a',stage(),{sequences:told('Napatawa silang lahat.')})],names)[0].fix.actions.map(a=>a.subject),['m','n']);
  assert.deepEqual(said(shot('a',stage(),{sequences:told('Hindi siya umiyak kahit kailan.')})),[]);assert.deepEqual(said(shot('a',stage(),{sequences:told('She never once cried.')})),[]);
  assert.deepEqual(said(shot('a',stage({actions:[{subject:'m',kind:'laugh',start:0,duration:1}]}),{sequences:told('They laughed.')})),[]);
});
test('a new scene at another time of day gets a fade, unless it has one',()=>{
  const next=(more={})=>shot('b',stage({time:'night',...more}),{sceneId:'s2'});
  const [found]=stageFindings([shot('a',stage()),next()],names);assert.equal(found.fix.do,'fade');assert.equal(applyFix(stage(),found.fix).transition,'Fade');assert.deepEqual(said(shot('a',stage()),next({transition:'Fade'})),[]);
});
test('fixing everything reaches the shots after it too, and every fixed shot is one the app accepts',()=>{
  const shots=[shot('a',stage({actions:sit('m','n'),props:[prop('rice')]}),{sequences:told('They laughed.')}),shot('b',stage({actors:[who('m',2),who('n',0)]})),shot('c',stage())];
  const fixed=fixedStages(shots,names,stageFindings(shots,names),true);assert.deepEqual([...fixed.keys()].sort(),['a','b','c']);
  assert.deepEqual(stageFindings(shots.map(q=>({...q,stage:fixed.get(q.id)??q.stage})),names),[]);
  for(const [title,own] of fixed)validateStage(own,{characterIds:['m','n'],seconds:4,title});
  // One fix alone changes one shot.
  assert.deepEqual([...fixedStages(shots,names,stageFindings(shots,names).slice(0,1),false).keys()],['a']);
  const framed=applyFix(stage({actions:[{subject:'m',kind:'wave',start:0,duration:1,shot:'close',camera:'zoom'}]}),{do:'frame',focus:'n'});assert.equal(framed.focus,'n');assert.ok(!('shot' in framed.actions[0]));
});
test('what Check shots finds lands on its own line, with the change that fits',()=>{
  const at={shotId:'a',tab:'Motion & Animation',text:'x'};
  assert.equal(fromShotCheck({...at,line:'framed'})[0].line,'people');assert.deepEqual(fromShotCheck({...at,line:'covered',tab:'Captions'})[0].fix,{do:'lower'});
  assert.equal(fromShotCheck({...at,line:'covered'})[0].fix,undefined);assert.deepEqual(fromShotCheck({...at,line:'quiet',tab:'Audio'})[0].fix,{do:'trim'});assert.deepEqual(fromShotCheck({...at,line:'approved'}),[]);
});
test('whoever sits from the start of a shot is already seated; sitting down later still takes its time',()=>{
  const pose=(start,t,duration=.5)=>actorPose(who('m',0),{duration:4,actors:[who('m',0)],cues:[],actions:[{subject:'m',kind:'sit',start,duration}]},t).sitting;
  assert.equal(pose(0,0),1);assert.equal(pose(0,0,2),0);assert.equal(pose(1,.5),0);assert.ok(pose(1,1.25)>0&&pose(1,1.25)<1);
});
test('captions follow the voice: lines start with their first word, and the last word does not flash between two others',()=>{
  const words=['Tatay.','Nakauwi','na','po','kayo.'].map((word,i)=>({word,start:[.1,2,2.5,2.8,3][i],end:[.6,2.4,2.7,2.95,3.4][i]}));
  assert.deepEqual(captionCues('Tatay. Nakauwi na po kayo.',3.6,[],words).map(c=>[c.text,c.start,c.end]),[['Tatay.',.1,.6],['Nakauwi na po kayo.',2,3.4]]);
  assert.equal(captionCues('Tatay. Nakauwi na po kayo.',3.6,[]).length,2);
  const shown=words.map(w=>({text:w.word,start:w.start,end:w.end}));assert.equal(wordAt(shown,0),0);assert.equal(wordAt(shown,1),0);assert.equal(wordAt(shown,2.45),1);assert.equal(wordAt(shown,9),4);
});
