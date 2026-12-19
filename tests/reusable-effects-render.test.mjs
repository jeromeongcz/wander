import test from 'node:test';
import assert from 'node:assert/strict';
import {motionEffectCatalog,isSubjectEffect} from '../app/shared/motion-effects.ts';
import {previewEffects} from '../app/shared/preview-effects.ts';
import {drawVisualEffects} from '../app/shared/sequence-frame.ts';
import {maskEffectBounds} from '../app/shared/mask-effect-bounds.ts';

function canvasContext(){
  const calls=[];
  const ctx={calls,save(){},restore(){},translate(...a){calls.push(['translate',...a]);},
    scale(...a){calls.push(['scale',...a]);},rotate(){},drawImage(...a){calls.push(['image',...a]);},
    fillRect(...a){calls.push(['rect',...a]);},beginPath(){},moveTo(){},lineTo(){},stroke(){},fill(){},
    arc(){},ellipse(){},createRadialGradient(){return {addColorStop(){}};},
    getImageData(){const data=new Uint8ClampedArray(128*128*4);
      for(let y=32;y<64;y++)for(let x=16;x<32;x++)data[(y*128+x)*4+3]=255;
      return {data};}};
  return ctx;
}
test('all reusable presets reach the shared renderer in preview',()=>{
  const original=globalThis.document;globalThis.document={createElement:()=>({getContext:()=>canvasContext()})};
  try{
    for(const preset of motionEffectCatalog.filter(p=>!isSubjectEffect(p.id))){
      const [effect]=previewEffects([{id:'e',shotId:'s',name:preset.name,presetId:preset.id,
        start:0,end:4,intensity:.7,direction:0,speed:1}]);
      assert.equal(effect.kind,preset.kind);assert.equal(effect.renderVersion,2);
      assert.equal(drawVisualEffects(canvasContext(),640,360,{start:0,effects:[effect]},1,new Map()),1,preset.id);
      assert.equal(drawVisualEffects(canvasContext(),640,360,{start:0,effects:[effect]},4,new Map()),0,preset.id);
    }
  }finally{globalThis.document=original;}
});
test('masked presets are positioned over the selected area, including cropped artwork',()=>{
  const original=globalThis.document,surfaces=[];
  globalThis.document={createElement:()=>{const ctx=canvasContext();surfaces.push(ctx);return {getContext:()=>ctx};}};
  try{
    const mask={},placement={x:10,y:20,width:200,height:100,crop:{x:0,y:0,width:128,height:128,w:128,h:128}};
    assert.deepEqual(maskEffectBounds(mask,300,200,placement),{x:35,y:45,width:25,height:25});
    const ctx=canvasContext(),effect={renderVersion:2,kind:'fire',start:0,end:4,intensity:1,maskSrc:'mask',maskSourceSrc:'art'};
    assert.equal(drawVisualEffects(ctx,300,200,{start:0,effects:[effect]},1,new Map([['mask',mask]]),new Map([['art',placement]])),1);
    assert.ok(surfaces.some(s=>s.calls.some(c=>c[0]==='translate'&&c[1]===35&&c[2]===45)));
    assert.equal(drawVisualEffects(ctx,300,200,{start:0,effects:[effect]},1,new Map([['mask',mask]]),new Map()),0);
    const cropped={...placement,crop:{...placement.crop,x:24,width:40}};
    assert.deepEqual(maskEffectBounds(mask,300,200,cropped),{x:10,y:45,width:40,height:25});
    assert.equal(maskEffectBounds(mask,300,200,{...placement,crop:{...placement.crop,x:64,width:32}}),null);
  }finally{globalThis.document=original;}
});
