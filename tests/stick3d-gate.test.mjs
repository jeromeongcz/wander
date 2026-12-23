// Task 1 of the 3D plan, the gate: flat characters standing in a 3D world, drawn through the real drawSequence (the code preview and export call).
import assert from 'node:assert/strict';
import test from 'node:test';
import sharp from 'sharp';
import {chromePath,openFrames} from './helpers/stick-frames.mjs';

const extra=`
import {worldStats,loseContext,restoreContext,releaseCaches,readFigure} from './app/shared/stick3d/render.ts';
import {cacheSizes,figureKeys} from './app/shared/stick3d/cache.mjs';
window.__gate={
  stats:worldStats,sizes:cacheSizes,lose:loseContext,restore:restoreContext,release:releaseCaches,
  tryFrame:(shot,w,h,time)=>{try{return {url:window.__frame(shot,w,h,time)}}catch(e){return {error:String(e.message)}}},
  // Every half-transparent edge pixel of a stored figure picture must be a colour the figure really has (after undoing the premultiplied alpha), never white or a muddy blend with the background.
  edge:(shot,time)=>{
    window.__frame(shot,480,270,time);
    const f=readFigure(figureKeys()[0]),d=f.data,palette=new Map();
    for(let i=0;i<d.length;i+=4)if(d[i+3]===255)palette.set((d[i]>>3)+','+(d[i+1]>>3)+','+(d[i+2]>>3),[d[i],d[i+1],d[i+2]]);
    const colors=[...palette.values()];let semi=0,bad=0;
    for(let i=0;i<d.length;i+=4){const a=d[i+3];if(a===0||a===255)continue;semi++;
      const c=[d[i],d[i+1],d[i+2]].map(v=>Math.min(255,Math.round(v*255/a)));
      if(!colors.some(p=>Math.abs(p[0]-c[0])<40&&Math.abs(p[1]-c[1])<40&&Math.abs(p[2]-c[2])<40))bad++;}
    return {semi,bad,colors:colors.length};
  },
};`;

const actor=(id,x,color='#d5a64e',face=1,extra={})=>({id,x,face,scale:1,color,...extra});
const stage=(over={})=>({environment:'village',effect:'none',camera:'static',props:[],actors:[actor('a',-2.5)],actions:[],...over});
const shot=(st,{style='Bold Line Stickman',world3d='Sculpted Line 3D'}={})=>({id:'s',seconds:3,start:0,end:3,layers:[],effects:[],audio:[],cues:[],
  camera:{pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:3},
  stick:{style,designs:{characters:[],models:[],movements:[],effects:[]},speech:[],...(world3d===undefined?{}:{world3d}),stage:st}});
const W=480,H=270;
const decode=async png=>{const {data,info}=await sharp(png).ensureAlpha().raw().toBuffer({resolveWithObject:true});return {data,width:info.width,height:info.height};};
/** Bounding box of the pixels that differ between two frames. */
async function changed(a,b,limit=30){
  const [x,y]=await Promise.all([decode(a),decode(b)]);let x0=1e9,y0=1e9,x1=-1,y1=-1,n=0;
  for(let p=0;p<x.data.length;p+=4){
    if(Math.abs(x.data[p]-y.data[p])>limit||Math.abs(x.data[p+1]-y.data[p+1])>limit||Math.abs(x.data[p+2]-y.data[p+2])>limit){
      const i=p/4,px=i%x.width,py=Math.floor(i/x.width);n++;x0=Math.min(x0,px);x1=Math.max(x1,px);y0=Math.min(y0,py);y1=Math.max(y1,py);}
  }
  return {n,x0,x1,y0,y1,height:y1-y0+1};
}
const skip={skip:chromePath?false:'Chrome is not installed'};
const open=async t=>{const f=await openFrames({extra});t.after(()=>f.close());return f;};
const draw=async(f,s,time=1,w=W,h=H)=>(await f.render([{shot:s,w,h,time}]))[0];

test('the gate world with characters is the same picture every time it is drawn',skip,async t=>{
  const f=await open(t),s=shot(stage({actors:[actor('a',-2),actor('b',1.5,'#c56a66',-1)],actions:[{subject:'a',kind:'walk',start:0,duration:3,targetX:0}]}));
  const [a,b]=[await draw(f,s,1.2),await draw(f,s,1.2)];
  assert.deepEqual(a,b);
  const out=await draw(f,shot(stage({actors:[actor('a',-2),actor('b',1.5,'#c56a66',-1)],actions:[{subject:'a',kind:'walk',start:0,duration:3,targetX:0}]}),{world3d:null}),1.2);
  assert.notDeepEqual(a,out,'with the world Off the flat picture is drawn instead');
});

test('a character nearer the camera is larger, stands lower on the ground and keeps its feet on it',skip,async t=>{
  const f=await open(t),still=z=>shot(stage({gateShadows:false,actors:[actor('a',0,'#d5a64e',1,{depth:z})]}));
  const empty=await draw(f,shot(stage({actors:[]})));
  const near=await changed(empty,await draw(f,still(-2.6))),far=await changed(empty,await draw(f,still(4.4)));
  assert.ok(near.height>far.height*1.25,`near ${near.height}px vs far ${far.height}px`);
  assert.ok(near.y1>far.y1,'the nearer feet are lower in the picture');
  // Both stand on the street: the lowest pixel of each is below the horizon and above the bottom edge.
  assert.ok(far.y1>H*.45&&near.y1<H,'feet stay on the ground');
});

test('a character casts a shadow on the ground that follows it',skip,async t=>{
  const f=await open(t),at=x=>(on)=>shot(stage({gateShadows:on,actors:[actor('a',x)]}));
  const left=await changed(await draw(f,at(-2)(false)),await draw(f,at(-2)(true)),12);
  const right=await changed(await draw(f,at(2)(false)),await draw(f,at(2)(true)),12);
  assert.ok(left.n>300&&right.n>300,`shadow pixels ${left.n} and ${right.n}`);
  assert.ok(right.x0>left.x0+40,`the shadow moved ${left.x0} to ${right.x0}`);//  moved with the character');
});

test('an unchanged pose reuses its picture, a new pose draws one new picture',skip,async t=>{
  const f=await open(t),s=shot(stage({actions:[{subject:'a',kind:'walk',start:0,duration:3,targetX:2}]}));
  const first=await draw(f,s,.5),u1=(await f.evaluate(()=>window.__gate.stats())).figures;
  await draw(f,s,.5);
  assert.equal((await f.evaluate(()=>window.__gate.stats())).figures,u1,'same pose, no new drawing');
  const later=await draw(f,s,1.0);
  assert.equal((await f.evaluate(()=>window.__gate.stats())).figures,u1+1,'a new pose draws one new picture');
  assert.notDeepEqual(first,later,'the character moved');
});

test('after the WebGL context is lost and given back the same frame is drawn again',skip,async t=>{
  const f=await open(t),s=shot(stage({actors:[actor('a',-1),actor('b',2,'#c56a66',-1)]}));
  const before=await draw(f,s,1);
  await f.evaluate(()=>window.__gate.lose());
  await new Promise(r=>setTimeout(r,300));
  const lost=await f.evaluate(([sh,w,h])=>window.__gate.tryFrame(sh,w,h,1),[s,W,H]);
  assert.match(lost.error??'',/WebGL was lost/,'it fails loudly, not as a black frame');
  await f.evaluate(()=>window.__gate.restore());
  await new Promise(r=>setTimeout(r,500));
  assert.deepEqual(await draw(f,s,1),before);
});

test('releaseCaches empties the texture cache and drawing afterwards still works',skip,async t=>{
  const f=await open(t),s=shot(stage({actions:[{subject:'a',kind:'walk',start:0,duration:3,targetX:2}]}));
  const before=await draw(f,s,.7);
  assert.ok((await f.evaluate(()=>window.__gate.sizes())).textures>0);
  await f.evaluate(()=>window.__gate.release());
  assert.equal((await f.evaluate(()=>window.__gate.sizes())).textures,0);
  assert.deepEqual(await draw(f,s,.7),before);
});

test('the cut-out edge blends with the background, with no white fringe',skip,async t=>{
  const f=await open(t);
  for(const style of ['Bold Line Stickman','Soft Illustrated Stickman','Hand-Drawn Stickman']){
    const r=await f.evaluate(([s,time])=>window.__gate.edge(s,time),[shot(stage(),{style}),1]);
    assert.ok(r.semi>100,`${style}: the edge has soft pixels (${r.semi})`);
    assert.ok(r.bad/r.semi<.03,`${style}: ${r.bad} of ${r.semi} edge pixels are a colour the figure does not have`);
  }
});

test('the cut-out is drawn in the chosen character style and the world stays the same',skip,async t=>{
  const f=await open(t),st=stage({actors:[actor('a',3)]});
  const [bold,hand]=[await draw(f,shot(st,{style:'Bold Line Stickman'})),await draw(f,shot(st,{style:'Hand-Drawn Stickman'}))];
  assert.ok((await changed(bold,hand,20)).n>1500,'the figure itself differs by character style');
  const [a,b]=await Promise.all([sharp(bold).extract({left:0,top:0,width:130,height:H}).raw().toBuffer(),sharp(hand).extract({left:0,top:0,width:130,height:H}).raw().toBuffer()]);
  assert.deepEqual(a,b,'the world, away from the figure, is identical');
  assert.notDeepEqual(bold,hand);
});
