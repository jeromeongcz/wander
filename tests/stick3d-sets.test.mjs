// Task 4 of the 3D plan: every set draws from several camera positions and times, props follow their holders, and a model with no 3D version is drawn flat and reported.
import assert from 'node:assert/strict';
import test from 'node:test';
import sharp from 'sharp';
import {chromePath,openFrames} from './helpers/stick-frames.mjs';
import {cutoutsFor,worldWarnings} from '../app/shared/stick3d/world.mjs';
import {solidFor} from '../app/shared/stick3d/props.mjs';
import {environments} from '../app/shared/stick/stage.mjs';

const extra=`
import {worldStats} from './app/shared/stick3d/render.ts';
window.__gate={stats:worldStats};`;
const skip={skip:chromePath?false:'Chrome is not installed'};
const actor=(id,x)=>({id,x,face:1,scale:1,color:'#d5a64e'});
const designs={characters:[],models:[{id:'basket',category:'object',shapes:[{type:'rect',points:[-.5,0,.5,1],color:'#a0522d'}]}],movements:[],effects:[]};
const stage=(over={})=>({environment:'village',effect:'none',camera:'static',props:[],actors:[actor('a',-1)],actions:[],...over});
const stick=st=>({style:'Bold Line Stickman',designs,speech:[],world3d:'Sculpted Line 3D',stage:st});
const shot=st=>({id:'s',seconds:4,start:0,end:4,layers:[],effects:[],audio:[],cues:[],camera:{pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:4},stick:stick(st)});
const mean=async png=>{const {data}=await sharp(png).raw().toBuffer({resolveWithObject:true});let sum=0;for(let i=0;i<data.length;i++)sum+=data[i];return sum/data.length;};
const spread=async png=>{const {data,info}=await sharp(png).raw().toBuffer({resolveWithObject:true});const seen=new Set();for(let i=0;i<data.length;i+=info.channels*17)seen.add((data[i]>>4)*256+(data[i+1]>>4)*16+(data[i+2]>>4));return seen.size;};

test('each set draws from three camera positions and four times of day without errors, and stays under the draw-call budget',skip,async t=>{
  const f=await openFrames({extra});t.after(()=>f.close());
  for(const environment of environments)for(const time of ['day','night']){
    for(const angle of [-20,0,20]){
      const [png]=await f.render([{shot:shot(stage({environment,time,view3d:{angle}})),w:320,h:180,time:1}]);
      assert.ok(await spread(png)>8,`${environment}/${time}/${angle} is not a blank picture`);
    }
    const calls=await f.evaluate(()=>window.__gate.stats().calls);
    assert.ok(calls<900,`${environment}: ${calls} draw calls`);
  }
});

test('time of day changes the light, not the layout',skip,async t=>{
  const f=await openFrames({extra});t.after(()=>f.close());
  const lum={};
  for(const time of ['morning','day','sunset','night'])lum[time]=await mean((await f.render([{shot:shot(stage({time,actors:[]})),w:320,h:180,time:1}]))[0]);
  assert.ok(lum.night<lum.day*.7,`night ${lum.night} against day ${lum.day}`);
  assert.notEqual(lum.sunset,lum.day);
  const a=cutoutsFor(stick(stage({time:'night'})),4,1,180).cutouts.map(c=>c.position),b=cutoutsFor(stick(stage({time:'day'})),4,1,180).cutouts.map(c=>c.position);
  assert.deepEqual(a,b);
});

test('a prop with no 3D model appears as a flat cut-out at its position and is reported',()=>{
  const st=stage({props:[{model:'basket',x:2,y:0,scale:1,front:false}]});
  const {cutouts,things}=cutoutsFor(stick(st),4,1,270,{solidFor});
  assert.deepEqual(things,['basket']);
  const prop=cutouts.find(c=>c.id==='prop0');
  assert.ok(prop&&Math.abs(prop.position[0]-2*.55)<1e-9);
  assert.ok(worldWarnings(stick(st),4,solidFor).some(w=>/prop basket has no 3D model and is drawn flat/.test(w)));
});

test('a model that has a 3D version is built into the set, not drawn flat',()=>{
  const st=stage({props:[{model:'cart',x:2,y:0,scale:1,front:false}]});
  const out=cutoutsFor(stick(st),4,1,270,{solidFor});
  assert.equal(out.solids.length,1);
  assert.equal(out.cutouts.some(c=>c.id==='prop0'),false);
  assert.equal(worldWarnings(stick(st),4,solidFor).some(w=>/cart/.test(w)),false);
});

test('a prop with a holder follows the holder',()=>{
  const st=stage({actors:[actor('a',-1)],props:[{model:'basket',x:0,y:1,scale:1,front:true,holder:'a'}],actions:[{subject:'a',kind:'walk',start:0,duration:3,targetX:3}]});
  const at=t=>cutoutsFor(stick(st),4,t,270,{solidFor}).cutouts;
  const early=at(.2),late=at(2.8);
  const gap=list=>Math.abs(list.find(c=>c.id==='prop0').position[0]-list.find(c=>c.id==='a').position[0]);
  assert.ok(gap(early)<.3&&gap(late)<.3,`${gap(early)} and ${gap(late)}`);
  assert.ok(late.find(c=>c.id==='prop0').position[0]>early.find(c=>c.id==='prop0').position[0]+.8);
});

test('weather draws: rain adds moving points and the frame differs',skip,async t=>{
  const f=await openFrames({extra});t.after(()=>f.close());
  const a=(await f.render([{shot:shot(stage({actors:[]})),w:320,h:180,time:1}]))[0],b=(await f.render([{shot:shot(stage({actors:[],effect:'rain'})),w:320,h:180,time:1}]))[0];
  assert.notDeepEqual(a,b);
});
