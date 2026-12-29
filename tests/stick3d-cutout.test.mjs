// Task 3 of the 3D plan: characters are flat cut-outs in the 3D world, in the project's character style, standing at their depth.
import assert from 'node:assert/strict';
import test from 'node:test';
import sharp from 'sharp';
import {chromePath,openFrames} from './helpers/stick-frames.mjs';
import {cutoutsFor,FIGURE_FPS,CUT} from '../app/shared/stick3d/world.mjs';
import {STREET_Z,CAMERA_Z,CAMERA_CLEARANCE} from '../app/shared/stick/stage.mjs';

const extra=`
import {worldStats} from './app/shared/stick3d/render.ts';
window.__gate={stats:worldStats};`;
const actor=(id,x,extra={},color='#d5a64e')=>({id,x,face:1,scale:1,color,...extra});
const stage=(over={})=>({environment:'village',effect:'none',camera:'static',props:[],actors:[actor('a',-2)],actions:[],...over});
const noDesigns={characters:[],models:[],movements:[],effects:[]};
const stick=(st,{style='plain',designs=noDesigns}={})=>({style,designs,speech:[],world3d:'Sculpted Line 3D',stage:st});
const shot=(st,o)=>({id:'s',seconds:4,start:0,end:4,layers:[],effects:[],audio:[],cues:[],camera:{pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:4},stick:stick(st,o)});
const W=480,H=270;
const decode=async png=>{const {data,info}=await sharp(png).ensureAlpha().raw().toBuffer({resolveWithObject:true});return {data,width:info.width};};
async function changed(a,b,limit=30){
  const [x,y]=await Promise.all([decode(a),decode(b)]);let x0=1e9,y0=1e9,x1=-1,y1=-1,n=0;
  for(let p=0;p<x.data.length;p+=4)if(Math.abs(x.data[p]-y.data[p])>limit||Math.abs(x.data[p+1]-y.data[p+1])>limit||Math.abs(x.data[p+2]-y.data[p+2])>limit){
    const i=p/4,px=i%x.width,py=Math.floor(i/x.width);n++;x0=Math.min(x0,px);x1=Math.max(x1,px);y0=Math.min(y0,py);y1=Math.max(y1,py);}
  return {n,x0,x1,y0,y1,width:x1-x0+1,height:y1-y0+1};
}
// Which pixels a figure covers, from the picture without it: its own outline.
async function coverage(empty,png,limit=30){
  const [x,y]=await Promise.all([decode(empty),decode(png)]);const mask=new Uint8Array(x.data.length/4);
  for(let i=0;i<mask.length;i++){const p=i*4;mask[i]=Math.abs(x.data[p]-y.data[p])>limit||Math.abs(x.data[p+1]-y.data[p+1])>limit||Math.abs(x.data[p+2]-y.data[p+2])>limit?1:0;}
  return mask;
}
async function colours(png){
  const {data}=await decode(png);let red=0,blue=0;
  for(let p=0;p<data.length;p+=4){const [r,g,b]=[data[p],data[p+1],data[p+2]];if(r>170&&g<90&&b<90)red++;if(b>170&&r<90&&g<110)blue++;}
  return {red,blue};
}
const skip={skip:chromePath?false:'Chrome is not installed'};
const open=async t=>{const f=await openFrames({extra});t.after(()=>f.close());return f;};
const draw=async(f,s,time=1)=>(await f.render([{shot:s,w:W,h:H,time}]))[0];

test('cut-outs stand at the actor x and depth, in world units, the same every time',()=>{
  const st=stage({actors:[actor('a',-2,{depth:1}),actor('b',2)],actions:[{subject:'b',kind:'walk',start:0,duration:2,targetX:0,targetDepth:-2}]});
  const one=cutoutsFor(stick(st),4,1,270),two=cutoutsFor(stick(st),4,1,270);
  const plain=c=>c.map(({picture,...rest})=>({...rest,picture:{...picture,nodes:undefined}}));
  assert.deepEqual(plain(one.cutouts),plain(two.cutouts));
  const [a,b]=one.cutouts;
  assert.equal(a.id,'a');assert.ok(Math.abs(a.position[2]-(STREET_Z-1))<1e-9);
  assert.ok(b.position[2]>STREET_Z-0.01&&b.position[2]<STREET_Z+2,'b is walking toward the camera: nearer than the street line');
  const later=cutoutsFor(stick(st),4,2,270).cutouts[1];
  assert.ok(later.position[2]>b.position[2]+.5,'its z grows as it comes toward the camera');
});

test('a character is the same size everywhere and never comes closer to the camera than the limit',()=>{
  const near=cutoutsFor(stick(stage({actors:[actor('a',0,{depth:-4})]})),4,1,270);
  const [c]=near.cutouts;
  assert.ok(c.position[2]<=CAMERA_Z-CAMERA_CLEARANCE);
  assert.equal(c.height,CUT.height*.55);
  assert.deepEqual(near.layout.warnings.filter(w=>/close to the camera/.test(w)).length,1);
});

test('pictures are redrawn about FIGURE_FPS times a second, staggered across the cast',()=>{
  const st=stage({actors:[0,1,2,3,4].map(i=>actor('p'+i,-4+i*2)),actions:[0,1,2,3,4].map(i=>({subject:'p'+i,kind:'walk',start:0,duration:4,targetX:-3+i*2}))});
  const seen=new Set();let drawn=0,frames=60;
  for(let i=0;i<frames;i++){for(const c of cutoutsFor(stick(st),4,i/30,270).cutouts)if(!seen.has(c.key)){seen.add(c.key);drawn++;}}
  const perFrame=drawn/frames;
  assert.ok(perFrame>=5*FIGURE_FPS/30-.3&&perFrame<=5*FIGURE_FPS/30+.3,`${perFrame.toFixed(2)} pictures a frame for 5 characters`);
});

test('a crowd is one wide cut-out behind the cast',()=>{
  const {cutouts}=cutoutsFor(stick(stage({crowd:{count:8,activity:'walk'}})),4,1,270);
  assert.equal(cutouts[0].id,'crowd');
  assert.ok(cutouts[0].width>6&&cutouts[0].position[2]<STREET_Z-3,'behind the cast');
  assert.equal(cutouts.length,2);
  assert.equal(cutoutsFor(stick(stage()),4,1,270).cutouts.length,1,'no crowd, no crowd picture');
});

test('a walk toward the camera makes the character bigger and lower, with feet on the ground',skip,async t=>{
  const f=await open(t),walk=stage({auto:false,gateShadows:false,actors:[actor('a',0,{depth:3})],actions:[{subject:'a',kind:'walk',start:0,duration:3,targetX:0,targetDepth:-2.5}]});
  const empty=await draw(f,shot(stage({auto:false,actors:[]})));
  const start=await changed(empty,await draw(f,shot(walk),.1)),end=await changed(empty,await draw(f,shot(walk),3.9));
  assert.ok(end.height>start.height*1.4,`${start.height}px then ${end.height}px`);
  assert.ok(end.y1>start.y1,'feet moved down the picture');
  assert.ok(end.y1<H,'feet stay in the picture');
});

test('facing left and right mirror the cut-out',skip,async t=>{
  const f=await open(t),at=face=>shot(stage({gateShadows:false,actors:[actor('a',0,{face})]}));
  const empty=await draw(f,shot(stage({actors:[]})));
  const [r,l]=[await changed(empty,await draw(f,at(1))),await changed(empty,await draw(f,at(-1)))];
  assert.notDeepEqual(await draw(f,at(1)),await draw(f,at(-1)));
  assert.ok(Math.abs(r.height-l.height)<=3,'same figure, mirrored');
});

test('a saved design is drawn from that design, and an animal body type has its own shape',skip,async t=>{
  const f=await open(t);
  const design=type=>({id:'a',type,skin:'#e8b991',footColor:'#3a3038',browColor:'#2a2028',eyes:{x:.36,y:0,size:.14},mouth:{y:-.42,width:.2},
    limbs:Object.fromEntries(['upperArm','forearm','thigh','shin'].map(k=>[k,{color:'#e8b991',width:.13}])),hairBack:[],head:[{type:'ellipse',color:'#7a4a2a',points:[0,0,1,.5],width:.1}],hairFront:[],torso:[{type:'ellipse',color:'#7a4a2a',points:[0,0,1,.5],width:.1}]});
  const st=stage({gateShadows:false,actors:[actor('a',0)]}),empty=await draw(f,shot(stage({actors:[]})));
  const plain=await draw(f,shot(st)),human=await draw(f,shot(st,{designs:{...noDesigns,characters:[design('human')]}}));
  assert.notDeepEqual(plain,human,'the saved design changes the cut-out');
  // Only the outlines are compared: the floor and light around a figure shift a little in both pictures.
  const animal=await coverage(empty,await draw(f,shot(st,{designs:{...noDesigns,characters:[design('quadruped')]}}))),person=await coverage(empty,human);
  let apart=0;for(let i=0;i<animal.length;i++)if(animal[i]!==person[i])apart++;
  assert.ok(apart>200,`an animal body has its own outline (${apart} pixels differ)`);
});

test('the nearer character is drawn in front of the farther one',skip,async t=>{
  const f=await open(t),pair=(near,far)=>shot(stage({gateShadows:false,actors:[actor('a',0,{depth:near},'#e02020'),actor('b',0,{depth:far},'#2040e0')]}));
  const redFront=await colours(await draw(f,pair(-1,2))),blueFront=await colours(await draw(f,pair(2,-1)));
  assert.ok(redFront.red>blueFront.red*1.3,`the red shirt shows more when it is in front: ${JSON.stringify([redFront,blueFront])}`);
  assert.ok(blueFront.blue>redFront.blue*1.3,'the blue shirt shows more when it is in front');
});

test('a crowd draws behind the cast and the picture changes with the crowd',skip,async t=>{
  const f=await open(t),a=await draw(f,shot(stage())),b=await draw(f,shot(stage({crowd:{count:10,activity:'stand'}})));
  assert.ok((await changed(a,b,20)).n>800);
});
