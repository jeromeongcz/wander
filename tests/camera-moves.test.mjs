// The storybook styles' own camera: a strong move in on a big feeling, a pull back that shows who else is there, and a focus that goes from one person to another.
import test from 'node:test';
import assert from 'node:assert/strict';
import {framing,lensOf,pulled,pushIn,surge} from '../app/shared/stick/camera.mjs';
import {cameraAt} from '../app/shared/stick3d/camera.mjs';
import {stageCamera} from '../app/shared/stick3d/stage-camera.mjs';
import {validateStage} from '../app/shared/stick/stage.mjs';
import {adjusted} from '../app/shared/stick/view.mjs';
import {retimeStage} from '../app/server/creative/speech-rebalance.mjs';
import {openFrames,chromePath} from './helpers/stick-frames.mjs';

const actors=[{id:'a',x:-1.4,face:1,scale:1,color:'#12998f'},{id:'b',x:1.4,face:-1,scale:1,color:'#f07b24'}];
const scene=(more={})=>({duration:5,actors,actions:[],lines:[],camera:'static',shot:'medium',focus:'a',auto:true,drift:true,book:true,...more});
const push=(s,t)=>pushIn(framing(s,t),t),cry=(intensity,subject='a')=>[{subject,kind:'cry',start:1,duration:3,intensity}];

test('a near shot leans in twice as quickly as before, only in the storybook styles',()=>{
  assert.ok(Math.abs(push(scene(),5)-1.16)<1e-9);assert.ok(Math.abs(push(scene({book:false}),5)-1.1)<1e-9);assert.equal(push(scene({auto:false,drift:false}),5),1);
});
test('the camera goes strongly towards a big feeling, not a small one, another person or a wide picture',()=>{
  const at=(more,t=5)=>{const s=scene(more);return surge(framing(s,t),t);};
  assert.equal(at({actions:cry(.8)}),1);assert.equal(at({actions:cry(.8)},.9),0,'not before it is felt');
  for(const more of [{actions:cry(.3)},{actions:cry(.8,'b')},{actions:cry(.8),shot:'wide'},{actions:cry(.8),camera:'pan'},{actions:cry(.8),book:false},{actions:cry(.8),auto:false}])assert.equal(at(more),null,JSON.stringify(more));
  assert.equal(at({camera:'push',book:false,auto:false}),1,'asked for, it always comes');
});
test('a pull back rests on one person, then shows everybody, in both formats',()=>{
  const stick={stage:{environment:'room',camera:'reveal',shot:'medium',focus:'b',actors,actions:[]},designs:{characters:[],models:[],movements:[],effects:[],cast:['a','b']},style:'Storybook Cartoon 3D',world3d:'Soft Studio 3D'},spots=[{id:'a',x:-.77,z:2.4},{id:'b',x:.77,z:2.4}];
  for(const aspect of [9/16,16/9]){
    const cam=t=>stageCamera(stick,spots,5,t,aspect),room=(c,x)=>Math.tan(c.fov*Math.PI/360)*aspect*(c.position[2]-2.4)-Math.abs(x-c.target[0]);
    const first=cam(0),last=cam(5);assert.ok(Math.abs(first.target[0]-.77)<.2);assert.ok(first.position[2]<last.position[2]-1);
    assert.ok(Math.abs(cam(.2).position[2]-first.position[2])<.01,'it rests');assert.ok(room(last,-.77)>.5&&room(last,.77)>.5);
    assert.ok(cam(2.2).position[2]>last.position[2]-.05,'and is quick');
  }
});
test('a group fits at the end of a move in, which began farther away',()=>{
  const at=push=>cameraAt({stage:{shot:'medium'},actors:[{id:'a',x:-1.5,z:2.4},{id:'b',x:1.5,z:2.4}],aspect:9/16,push,most:1.2}),far=push=>at(push).position[2]-2.4,half=Math.tan(20*Math.PI/180)*9/16;
  assert.ok(half*far(1.2)>=1.5+.7);assert.ok(Math.abs(far(1)/far(1.2)-1.2)<1e-6);
});
test('the focus goes to the other person as they begin to speak, and the picture does not cut meanwhile',()=>{
  const s=scene({refocus:{to:'b',start:2},lines:[{id:'a',start:0,duration:2},{id:'b',start:2.4,duration:2}]}),at=t=>lensOf(framing(s,t),t);
  assert.deepEqual(at(2.3).people,{a:0,b:1});assert.deepEqual(at(2.8).people,{a:1,b:0});const mid=at(2.55).people;assert.ok(mid.a>0&&mid.a<1&&Math.abs(mid.a+mid.b-1)<1e-9);
  assert.deepEqual([...new Set([.5,2,3,4.9].map(t=>JSON.stringify([framing(s,t).shot,framing(s,t).focus])))].length,1);
});
test('whoever is seen near is sharp and the place behind soft; a wide picture is sharp all over',()=>{
  const at=(more,t=1)=>{const s=scene(more);return lensOf(framing(s,t),t);};
  assert.deepEqual(at({shot:'close'}),{soft:1,people:{}});assert.ok(at({}).soft<1);assert.equal(at({shot:'wide'}),null);assert.equal(at({shot:'close',book:false}),null);
  const pull=scene({camera:'reveal',shot:'wide',focus:'b'});assert.equal(lensOf(framing(pull,0),0).soft,1);assert.equal(pulled(framing(pull,5),5),1);assert.equal(lensOf(framing(pull,5),5),null);
});
test('the plan keeps a change of focus that is possible, and it moves along when the shot is retimed',()=>{
  const check=(refocus,camera='static')=>validateStage({environment:'room',effect:'none',camera,shot:'medium',focus:'a',refocus,actors,actions:[],props:[]},{characterIds:['a','b'],seconds:4});
  assert.deepEqual(check({to:'b',start:9}).refocus,{to:'b',start:3.7});for(const bad of [null,{to:'a',start:1},{to:'c',start:1},{to:'b'}])assert.equal('refocus' in check(bad),false);
  assert.equal(check(null,'reveal').camera,'reveal');assert.equal(check(null,'push').camera,'push');assert.throws(()=>check(null,'spin'),/camera/);
  assert.equal(retimeStage({refocus:{to:'b',start:2}},.5,2).refocus.start,1);
});
test('the zoom planned for a shot is not added to the lens of the storybook styles',()=>{
  const cam={zoom:.12,pan:.09,tilt:0},of=(stage,style='Cinematic Cartoon 3D')=>adjusted({stage,style},cam);
  assert.equal(of({shot:'close'}).zoom,0);assert.equal(of({shot:'close'}).pan,.09);assert.equal(of({shot:'wide'}),cam);assert.equal(of({shot:'close'},'Cinematic Cartoon'),cam);assert.equal(of({shot:'wide',camera:'reveal'}).pan,0);
});
test('on screen the person in focus is sharp and the other one soft, and then the other way round',{skip:!chromePath},async()=>{
  const {createRequire}=await import('node:module'),sharp=createRequire(import.meta.url)('sharp'),frames=await openFrames();
  try{for(const style of ['Cinematic Cartoon 3D','Storybook Cartoon 3D']){
    const shot={id:'s',seconds:5,start:0,end:5,layers:[],effects:[],audio:[],cues:[],camera:{pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:5},stick:{style,world3d:'Soft Studio 3D',speech:[],designs:{characters:[],models:[],movements:[],effects:[],cast:['a','b']},stage:{environment:'room',effect:'none',camera:'static',shot:'medium',focus:'a',refocus:{to:'b',start:2},actors,actions:[],props:[],objects:[],comic:[]}}};
    const edges=async png=>{const {data,info:{width:w,height:h}}=await sharp(png).greyscale().raw().toBuffer({resolveWithObject:true}),sum=[0,0];for(let y=Math.round(h*.2);y<h*.7;y++)for(let x=1;x<w;x++){const d=data[y*w+x]-data[y*w+x-1];sum[x<w/2?0:1]+=d*d;}return sum;};
    const [before,after]=await Promise.all((await frames.render([1,3].map(time=>({shot,w:480,h:270,time})))).map(edges));
    assert.ok(before[0]>1.5*before[1],style+' first '+before);assert.ok(after[1]>1.5*after[0],style+' then '+after);
  }}finally{await frames.close();}
});
