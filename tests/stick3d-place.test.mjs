// A place designed for the story is shown in a 3D world instead of a generic set.
import assert from 'node:assert/strict';
import test from 'node:test';
import sharp from 'sharp';
import {placeOf} from '../app/shared/stick/build.mjs';
import {backdropFor} from '../app/shared/stick3d/place.mjs';
import {worldWarnings} from '../app/shared/stick3d/world.mjs';
import {chromePath,openFrames} from './helpers/stick-frames.mjs';

const r=(color,...points)=>({type:'rect',color,points,width:0,glow:false});
const place={id:'place-k',name:'Kitchen',category:'object',shapes:[r('#30a060',-20,0,20,18),r('#a03060',-20,-12,20,0),r('#2040c0',-4,2,-1,5)],parts:[],seats:[]};
const designs={characters:[],models:[place],movements:[],effects:[]};
const stage=(over={})=>({environment:'room',place:'place-k',effect:'none',camera:'static',shot:'wide',time:'day',actors:[{id:'a',x:2,face:1,scale:1,color:'#d5a64e'}],actions:[],props:[],objects:[],comic:[],...over});
const shot=(st,world,ds=designs)=>({id:'s',seconds:4,start:0,end:4,layers:[],effects:[],audio:[],cues:[],camera:{pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:4},stick:{style:'Bold Line Stickman',designs:ds,speech:[],world3d:world,stage:st}});

test('the place gives its wall and floor colours, and no place means no backdrop',()=>{
  const p=placeOf(stage(),designs,'Bold Line Stickman');assert.equal(p.wall,'#30a060');assert.equal(p.floor,'#a03060');
  assert.equal(placeOf(stage({place:'place-gone'}),designs,'Bold Line Stickman'),null);
  assert.notEqual(p.key,placeOf(stage(),{...designs,models:[{...place,shapes:place.shapes.slice(0,2)}]},'Bold Line Stickman').key);
});
test('the wall stands behind everyone, however deep they go, and keeps its size on screen',()=>{
  const p=placeOf(stage(),designs,'Bold Line Stickman'),near=backdropFor(p,stage(),2.4),far=backdropFor(p,stage({actors:[{id:'a',x:0}],actions:[{subject:'a',kind:'walk',targetDepth:9}]}),2.4);
  assert.ok(near.position[2]<2.4-3);assert.ok(far.position[2]<2.4-9);assert.ok(Math.abs(near.width/(10.4-near.position[2])-far.width/(10.4-far.position[2]))<1e-9);
});
test('only a look with its own set still leaves the place out, and says so',()=>{
  assert.ok(!worldWarnings({stage:stage(),world3d:'Sculpted Line 3D'},4).some(w=>/location/.test(w)));
  assert.ok(worldWarnings({stage:stage(),world3d:'Neon Silhouette 3D'},4).some(w=>/designed location is not shown/.test(w)));
});
test('the designed place is really drawn, changes when redesigned, and Monochrome stays grey',{skip:chromePath?false:'Chrome is not installed'},async t=>{
  const f=await openFrames();t.after(()=>f.close());
  const count=async(s,want)=>{const {data}=await sharp((await f.render([{shot:s,w:480,h:270,time:1}]))[0]).removeAlpha().raw().toBuffer({resolveWithObject:true});let n=0;for(let i=0;i<data.length;i+=3)if(want(data[i],data[i+1],data[i+2]))n++;return n/(data.length/3);};
  const green=(a,b,c)=>b>a+30&&b>c+20,pink=(a,b,c)=>a>b+40&&a>c+20,blue=(a,b,c)=>c>a+50&&c>b+40;
  for(const look of ['Sculpted Line 3D','Soft Studio 3D']){const s=shot(stage(),look);assert.ok(await count(s,green)>.2,look+' wall');assert.ok(await count(s,pink)>.1,look+' floor');assert.ok(await count(s,blue)>.01,look+' drawn thing');}
  assert.ok(await count(shot(stage(),'Sculpted Line 3D',{...designs,models:[{...place,shapes:place.shapes.slice(0,2)}]}),blue)<.002);
  assert.ok(await count(shot(stage({actors:[]}),'Minimal Monochrome 3D'),(a,b,c)=>Math.max(a,b,c)-Math.min(a,b,c)>12)<.002);
  assert.deepEqual((await f.render([{shot:shot(stage(),'Sculpted Line 3D'),w:480,h:270,time:1}]))[0],(await f.render([{shot:shot(stage(),'Sculpted Line 3D'),w:480,h:270,time:1}]))[0]);
});
test('a cut-out casts the shadow of its outline, not of its whole picture frame',{skip:chromePath?false:'Chrome is not installed'},async t=>{
  const f=await openFrames();t.after(()=>f.close());
  // A thin post: its whole frame is eight units wide, so a frame-shaped shadow darkens far more floor than the post does.
  const post={id:'post',name:'Post',category:'object',shapes:[r('#ffffff',-.1,0,.1,2.5)],parts:[],seats:[]},ds={...designs,models:[place,post]};
  const with_=async props=>(await sharp((await f.render([{shot:shot(stage({actors:[],props}),'Sculpted Line 3D',ds),w:480,h:270,time:1}]))[0]).removeAlpha().raw().toBuffer({resolveWithObject:true})).data;
  const a=await with_([]),b=await with_([{model:'post',x:0,y:0,scale:1,front:false,motion:'none'}]);
  let dark=0;for(let i=0;i<a.length;i+=3)if(a[i]+a[i+1]+a[i+2]-b[i]-b[i+1]-b[i+2]>40)dark++;
  assert.ok(dark/(a.length/3)<.02,`${(dark/(a.length/3)*100).toFixed(1)}% of the picture is darkened`);assert.ok(dark>20,'it still casts a shadow');
});
