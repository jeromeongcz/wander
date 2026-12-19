import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveMaskFrameTimes} from '../app/server/sequence/mask-timing.mjs';
import {drawVisualEffects} from '../app/shared/sequence-frame.ts';

const shot={seconds:5,layers:[{start:0,end:5,speed:1,phase:0,loop:false,hold:true,
  frames:[{src:'a',duration:.75},{src:'b',duration:.75},{src:'c',duration:3},{src:'d',duration:.5}]}],effects:[]};

test('mask timing follows visible frames and rejects reordered selections',()=>{
  assert.deepEqual(resolveMaskFrameTimes(shot,['a','b','c','d'],24),[0,.75,1.5,4.5]);
  assert.throws(()=>resolveMaskFrameTimes(shot,['c','b'],24),/timeline order/);
  assert.throws(()=>resolveMaskFrameTimes(shot,['missing'],24),/timeline order/);
});

test('subject mask follows the same crop and placement as artwork',()=>{
  const calls=[];
  const off={translate(){},scale(){},save(){},restore(){},fillRect(){},createRadialGradient(){return {addColorStop(){}};},drawImage(...args){calls.push(args);}};
  const old=globalThis.document;
  globalThis.document={createElement:()=>({getContext:()=>off})};
  try{
    const ctx={save(){},restore(){},drawImage(){}},mask={};
    drawVisualEffects(ctx,100,100,{...shot,start:0,effects:[{kind:'fog',start:0,end:5,intensity:1,maskSrc:'mask',maskSourceSrc:'a'}]},0,new Map([['mask',mask]]),
      new Map([['a',{x:-10,y:-20,width:120,height:140,crop:{x:5,y:6,width:80,height:90,w:100,h:110}}]]));
    assert.deepEqual(calls[0],[mask,5,6,80,90,-10,-20,120,140]);
  }finally{globalThis.document=old;}
});

test('video overlays never reuse a subject mask from a different source',()=>{
  let painted=0;
  const ctx={save(){},restore(){},createRadialGradient(){return {addColorStop(){}};},fillRect(){painted++;}};
  const effects=[{kind:'fog',start:0,end:1,intensity:1,maskSrc:'missing',maskVideoId:'old'}];
  drawVisualEffects(ctx,100,100,{...shot,start:0,effects},0,new Map(),undefined,'new');
  assert.equal(painted,0);
});

test('masked firelight fills the mask surface regardless of subject position',()=>{
  const fills=[],clips=[],composites=[];
  const off={save(){},restore(){},fillRect(...args){fills.push(args);},drawImage(...args){clips.push(args);}};
  const old=globalThis.document;
  globalThis.document={createElement:()=>({getContext:()=>off})};
  try{
    const mask={},ctx={save(){},restore(){},drawImage(){composites.push(this.globalCompositeOperation);}};
    drawVisualEffects(ctx,100,80,{...shot,start:0,effects:[{kind:'fire',start:0,end:5,intensity:1,maskSrc:'mask'}]},0,new Map([['mask',mask]]));
    assert.deepEqual(fills,[[0,0,100,80]]);
    assert.deepEqual(clips,[[mask,0,0,100,80]]);
    assert.deepEqual(composites,['screen']);
    assert.equal(off.globalCompositeOperation,'destination-in');
  }finally{globalThis.document=old;}
});
