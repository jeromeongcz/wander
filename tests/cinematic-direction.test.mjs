import assert from 'node:assert/strict';
import test from 'node:test';
import {validateStage} from '../app/shared/stick/stage.mjs';
import {continuityProblems} from '../app/shared/continuity.mjs';
import {directedFocus,performanceBeat} from '../app/shared/stick/cinematic-direction.mjs';
import {scenePlanningPrompt,tellingRule} from '../app/server/creative/staged.mjs';
import {configDefault} from '../app/server/creative/schema.mjs';
import {planNotes} from '../app/shared/stick/plan-notes.mjs';
import {callerOf} from '../app/shared/stick/phone-sides.mjs';
import {resolveInserts} from '../app/shared/stick/props.mjs';

const actors=[{id:'lia',x:0,face:1,scale:1,color:'#aabbcc'},{id:'noel',x:2,face:-1,scale:1,color:'#bbccdd'}];
const phone={model:'phone',instance:'lia-phone',holder:'lia',reader:'lia',side:'messages',x:0,y:1,scale:1,front:false,motion:'none'};
const base={environment:'room',effect:'none',camera:'static',shot:'medium',time:'day',life:'gentle',transition:'Cut',actors,actions:[],props:[phone],objects:[],comic:[]};
const validate=stage=>validateStage(stage,{seconds:6,characterIds:['lia','noel'],modelIds:['phone']});

test('phone faces its reader and a linked insert requires the held device',()=>{
  assert.equal(validate(base).props[0].side,'back');
  assert.equal(callerOf(validate(base).props[0],[{kind:'talk',subject:'lia'}]),undefined,'reading while talking is not a call');
  assert.equal(validate({...base,shot:'shoulder'}).props[0].side,'messages');
  const insert={preset:'phone',presentation:'fullFrame',purpose:'read a message',start:1,duration:4,title:'Noel',text:'I will be home soon.',device:'lia-phone'};
  assert.equal(validate({...base,inserts:[insert]}).inserts[0].device,'lia-phone');
  const resolved=resolveInserts([insert],[{id:'phone',shapes:[{type:'rect',color:'#123456'}]}],[phone]);
  assert.equal(resolved[0].frameColor,'#123456');
  assert.throws(()=>validate({...base,inserts:[{...insert,device:'missing'}]}),/held device/);
  assert.throws(()=>validate({...base,props:[{...phone,reader:'missing'}]}),/reader and holder/);
});

test('memories keep their label and continuity resumes from the present',()=>{
  assert.equal(validate({...base,memory:'  school pickup  '}).memory,'school pickup');
  const shot=(id,stage)=>({id,sceneId:'s',stage:{actors,props:[],actions:[],...stage}});
  const present={props:[{model:'phone',holder:'lia'}]};
  const memory={memory:'school pickup',actors:[{id:'noel',x:-4}]};
  assert.deepEqual(continuityProblems([shot('a',present),shot('b',memory),shot('c',present)]),[]);
  assert.ok(continuityProblems([shot('a',present),shot('b',memory),shot('c',{})]).length>0);
});

test('dramatic intent guides focus and restrained performance without overriding explicit movement',()=>{
  const scene={actors,actions:[{subject:'noel',kind:'surprised'}],intent:'react',duration:6};
  assert.equal(directedFocus(scene),'noel');
  assert.equal(directedFocus({...scene,focus:'lia'}),'lia');
  assert.ok(performanceBeat({...scene,focus:'noel'},'noel',2)>0);
  assert.equal(performanceBeat({...scene,focus:'noel',actions:[{subject:'noel',kind:'turn',start:1,duration:3}]},'noel',2),0);
  assert.equal(performanceBeat({...scene,readers:['lia']},'lia',2),.65);
});

test('intentional holds do not produce a still-shot pacing note',()=>{
  const shot={id:'a',sceneId:'s',seconds:8,title:'Pause',stage:{intent:'hold',actions:[]}};
  assert.equal(planNotes([shot]).length,0);
  assert.equal(planNotes([{...shot,stage:{actions:[]}}])[0].kind,'still');
});

test('planning asks for motivated memories, phone inserts and visual storytelling',()=>{
  const scene={title:'Home',seconds:8,beat:'B',narration:'',dialogue:[],characters:[],environment:'Home',production:{id:'s',shots:[]}};
  const draft={characters:[],environments:[],props:[],scenes:[scene],artDirection:{fields:{}}};
  const prompt=scenePlanningPrompt(draft,scene,{title:'Test',kind:'Original short story',format:'16:9'},{...configDefault,duration:8});
  assert.match(prompt,/stage\.memory/);assert.match(prompt,/holder and reader/);assert.match(prompt,/fullFrame phone insert/);
  assert.match(tellingRule,/Narration adds private thoughts/);
});
