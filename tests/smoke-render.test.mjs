import test from 'node:test';
import assert from 'node:assert/strict';
import {drawVisualEffects} from '../app/shared/sequence-frame.ts';
import {motionEffectById} from '../app/shared/motion-effects.ts';
import {app} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// Small software canvas for checking the smoke renderer's gradient output.
// It implements only the transforms and radial fills used by smoke.
class SmokeCanvas {
  constructor(w,h,base){
    this.w=w;this.h=h;this.pixels=new Float64Array(w*h*3).fill(base);
    this.transform=[1,1,0,0];this.stack=[];this.fillStyle='';
  }
  save(){this.stack.push([this.transform.slice(),this.fillStyle]);}
  restore(){[this.transform,this.fillStyle]=this.stack.pop();}
  translate(x,y){const [a,b,c,d]=this.transform;this.transform=[a,b,c+a*x,d+b*y];}
  scale(x,y){const [a,b,c,d]=this.transform;this.transform=[a*x,b*y,c,d];}
  createRadialGradient(x0,y0,r0,x,y,r){
    const stops=[];
    return {x,y,r,stops,addColorStop(at,color){
      const match=color.match(/^rgba\((\d+),(\d+),(\d+),([\d.e+-]+)\)$/);
      assert.ok(match,color);stops.push([at,match.slice(1).map(Number)]);
    }};
  }
  fillRect(x,y,w,h){
    const [a,b,c,d]=this.transform,g=this.fillStyle;
    for(let py=0;py<this.h;py++)for(let px=0;px<this.w;px++){
      const lx=(px+.5-c)/a,ly=(py+.5-d)/b;
      if(lx<x||lx>x+w||ly<y||ly>y+h)continue;
      const t=Math.min(1,Math.hypot(lx-g.x,ly-g.y)/g.r);
      const [lo,hi]=g.stops,alpha=(lo[1][3]*(1-t)+hi[1][3]*t);
      const i=(py*this.w+px)*3;
      for(let k=0;k<3;k++)this.pixels[i+k]=this.pixels[i+k]*(1-alpha)+(lo[1][k]*(1-t)+hi[1][k]*t)*alpha;
    }
  }
}
const effect={presetId:'atmosphere.smoke',kind:'smoke',start:0,end:12,intensity:.55,direction:0,speed:1};
const shot={start:0,effects:[effect]};
test('default smoke changes visible pixels and moves over time on light and dark artwork',()=>{
  for(const base of [35,128,225]){
    const first=new SmokeCanvas(128,72,base),later=new SmokeCanvas(128,72,base);
    assert.equal(drawVisualEffects(first,128,72,shot,0,new Map()),1);
    assert.equal(drawVisualEffects(later,128,72,shot,3,new Map()),1);
    let changed=0,moving=0;
    for(let i=0;i<first.pixels.length;i+=3){
      if(Math.max(...[0,1,2].map(k=>Math.abs(first.pixels[i+k]-base)))>=8)changed++;
      if(Math.max(...[0,1,2].map(k=>Math.abs(first.pixels[i+k]-later.pixels[i+k])))>=4)moving++;
    }
    assert.ok(changed>128*72*.10,'smoke is visible across the frame');
    assert.ok(moving>128*72*.10,'smoke changes between frames');
  }
  const empty=new SmokeCanvas(128,72,128);
  assert.equal(drawVisualEffects(empty,128,72,shot,12,new Map()),0);
  assert.equal(drawVisualEffects(empty,128,72,{...shot,effects:[{...effect,intensity:0}]},0,new Map()),0);
});
test('saved Smoke compiles into the selected shot preview',async t=>{
  assert.equal(motionEffectById.get('atmosphere.smoke').kind,'smoke');
  const f=await app(t),s=await sequenceControlFixture(f,{prepare:true,fullFrame:true});
  const applied=await f.post(s.scope+'/effects/library',{confirm:true,shotIds:[s.shot.id],presetId:'atmosphere.smoke',intensity:.55});
  assert.equal(applied.status,200);
  const preview=await f.post(s.scope+'/preview',{shotId:s.shot.id,fps:30,visualOnly:true});
  assert.equal(preview.status,200);
  assert.ok(preview.body.shots[0].effects.some(e=>e.kind==='smoke'&&e.intensity===.55));
});
