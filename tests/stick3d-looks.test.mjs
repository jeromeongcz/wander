// Tasks 10 and 11 of the 3D plan: the eight looks are data over one renderer. Each draws every set, deterministically, and keeps to its description.
import assert from 'node:assert/strict';
import test from 'node:test';
import sharp from 'sharp';
import * as THREE from 'three';
import {chromePath,openFrames} from './helpers/stick-frames.mjs';
import {looks} from '../app/shared/stick3d/looks.mjs';
import {gradeColor,applyLayers} from '../app/shared/stick3d/look-apply.mjs';
import {sets} from '../app/shared/stick3d/sets/index.mjs';
import {useLook} from '../app/shared/stick3d/kit.mjs';
import {environments} from '../app/shared/stick/stage.mjs';

const extra=`
import {worldStats} from './app/shared/stick3d/render.ts';
window.__gate={stats:worldStats};`;
const skip={skip:chromePath?false:'Chrome is not installed'};
const designs={characters:[],models:[],movements:[],effects:[]};
const stage=(over={})=>({environment:'village',effect:'none',camera:'static',props:[],actors:[{id:'a',x:0,face:1,scale:1,color:'#d5a64e'}],actions:[],gateShadows:true,...over});
const shot=(world3d,st)=>({id:'s',seconds:4,start:0,end:4,layers:[],effects:[],audio:[],cues:[],camera:{pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:4},stick:{style:'Bold Line Stickman',designs,speech:[],world3d,stage:st}});
const raw=async png=>{const {data,info}=await sharp(png).removeAlpha().raw().toBuffer({resolveWithObject:true});return {data,w:info.width,h:info.height};};
const named=name=>looks.find(l=>l.name===name);

test('there are eight looks, each a record with no character style in it',()=>{
  assert.equal(looks.length,8);
  assert.equal(new Set(looks.map(l=>l.id)).size,8);
  for(const look of looks){assert.ok(look.name.endsWith('3D'));assert.equal('figureStyle' in look,false);}
});

test('grading: grey has equal channels, a two-colour grade stays between its colours',()=>{
  const g=gradeColor(new THREE.Color('#e04030'),{gray:1}).getRGB({r:0,g:0,b:0},THREE.SRGBColorSpace);
  assert.ok(Math.abs(g.r-g.g)<1e-6&&Math.abs(g.g-g.b)<1e-6);
  const d=gradeColor(new THREE.Color('#808080'),{duo:['#000000','#ffffff']}).getRGB({r:0,g:0,b:0},THREE.SRGBColorSpace);
  assert.ok(d.r>.3&&d.r<.7);
});

test('paper layers snap to fixed depths and keep their order',()=>{
  const paper=named('Paper Model 3D');useLook(paper);
  const root=sets.village();const before=root.children.map((c,i)=>({i,z:c.position.z}));
  applyLayers(root,paper);
  const after=root.children.map(c=>c.position.z);
  const flattened=root.children.filter((c,i)=>c.scale.z!==1);assert.ok(flattened.length>3,'scenery was cut into layers');for(const c of flattened)assert.ok(Math.abs(c.position.z/paper.layers.gap-Math.round(c.position.z/paper.layers.gap))<1e-9,'on a layer');
  const order=before.slice().sort((a,b)=>a.z-b.z);
  const moved=order.filter(o=>root.children[o.i].scale.z!==1);for(let i=1;i<moved.length;i++)assert.ok(after[moved[i].i]>=after[moved[i-1].i],'nothing swapped past another layer');
  useLook(looks[0]);
});

test('every look draws every set without errors, and the same inputs give the same frame',skip,async t=>{
  const f=await openFrames({extra});t.after(()=>f.close());
  for(const look of looks){
    for(const environment of environments){
      const png=(await f.render([{shot:shot(look.name,stage({environment})),w:240,h:135,time:1}]))[0];
      const {data}=await raw(png),seen=new Set();for(let i=0;i<data.length;i+=51)seen.add(data[i]>>4);
      assert.ok(seen.size>2,`${look.name}/${environment} is not a blank picture`);
    }
    const a=(await f.render([{shot:shot(look.name,stage()),w:240,h:135,time:1}]))[0],b=(await f.render([{shot:shot(look.name,stage()),w:240,h:135,time:1}]))[0];
    assert.deepEqual(a,b,`${look.name}: the same inputs give the same frame`);
  }
});

test('the looks are different pictures of the same shot',skip,async t=>{
  const f=await openFrames({extra});t.after(()=>f.close());
  const seen=new Set();
  for(const look of looks)seen.add(Buffer.from((await f.render([{shot:shot(look.name,stage()),w:240,h:135,time:1}]))[0]).toString('base64'));
  assert.equal(seen.size,8);
});

test('monochrome draws no colour on figures or sets',skip,async t=>{
  const f=await openFrames({extra});t.after(()=>f.close());
  const {data}=await raw((await f.render([{shot:shot('Minimal Monochrome 3D',stage({actors:[{id:'a',x:0,face:1,scale:1,color:'#e02020'}]})),w:320,h:180,time:1}]))[0]);
  let coloured=0;for(let i=0;i<data.length;i+=3)if(Math.max(data[i],data[i+1],data[i+2])-Math.min(data[i],data[i+1],data[i+2])>12)coloured++;
  assert.ok(coloured/(data.length/3)<.002,`${coloured} coloured pixels`);
});

test('neon figures are darker than their rim',skip,async t=>{
  const f=await openFrames({extra});t.after(()=>f.close());
  const lit=await raw((await f.render([{shot:shot('Neon Silhouette 3D',stage()),w:480,h:270,time:1}]))[0]),empty=await raw((await f.render([{shot:shot('Neon Silhouette 3D',stage({actors:[]})),w:480,h:270,time:1}]))[0]);
  let n=0,sum=0,rim=0;
  for(let i=0;i<lit.data.length;i+=3){const d=Math.abs(lit.data[i]-empty.data[i])+Math.abs(lit.data[i+1]-empty.data[i+1])+Math.abs(lit.data[i+2]-empty.data[i+2]);
    if(d>40){const l=.299*lit.data[i]+.587*lit.data[i+1]+.114*lit.data[i+2];n++;sum+=l;if(l>110)rim++;}}
  assert.ok(n>400,'the figure is drawn');
  assert.ok(sum/n<80,`the figure is dark on average (${(sum/n).toFixed(0)})`);
  assert.ok(rim>20,`and a bright coloured rim shows (${rim} pixels)`);
});

test('low poly scenery has fewer triangles than the smooth look, and faceted shading',skip,async t=>{
  const f=await openFrames({extra});t.after(()=>f.close());
  const tris=async name=>{await f.render([{shot:shot(name,stage({actors:[]})),w:240,h:135,time:1}]);return f.evaluate(()=>window.__gate.stats().triangles);};
  const smooth=await tris('Sculpted Line 3D'),poly=await tris('Low Poly Storybook 3D');
  assert.ok(poly<smooth*.7,`${poly} triangles against ${smooth}`);
  assert.ok(poly>2000,'but it is still a scene');
  assert.equal(named('Low Poly Storybook 3D').shade,'flat');
});

test('woodcut grain is the same in neighbouring frames, so it never shimmers',skip,async t=>{
  const f=await openFrames({extra});t.after(()=>f.close());
  const still=stage({auto:false,actors:[]});
  const a=(await f.render([{shot:shot('Woodcut 3D',still),w:240,h:135,time:1}]))[0],b=(await f.render([{shot:shot('Woodcut 3D',still),w:240,h:135,time:1+1/30}]))[0];
  assert.deepEqual(a,b);
});
