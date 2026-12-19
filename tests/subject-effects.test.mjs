import test from 'node:test';
import assert from 'node:assert/strict';
import {motionEffectCatalog,isSubjectEffect,isSubjectMotionPreset} from '../app/shared/motion-effects.ts';
import {drawVisualEffects} from '../app/shared/sequence-frame.ts';
import {createMotionEffects} from '../app/server/sequence/motion-effects.mjs';
import {createStore} from '../app/server/store.mjs';

const presets=motionEffectCatalog.filter(x=>isSubjectEffect(x.id)&&!isSubjectMotionPreset(x.id));
test('subject effects require approved masks and remain project scoped',t=>{
  const store=createStore(':memory:');t.after(()=>store.close());
  store.run('INSERT INTO projects(id,title,format,kind,updated) VALUES (?,?,?,?,?)','p','Test','16:9','Folklore',1);
  store.exec('CREATE TABLE sequence_subject_masks(project_id TEXT,mask_id TEXT,shot_id TEXT,mask_asset_id TEXT,status TEXT,source_asset_id TEXT,source_video_id TEXT,tracking_id TEXT)');
  store.run('INSERT INTO sequence_subject_masks VALUES (?,?,?,?,?,?,?,?)','p','mask','s','asset','approved','source',null,null);
  const effects=createMotionEffects({store,creative:{effectProposal:()=>null},publish(){},changed(){},
    shotsFor:()=>[{id:'s',seconds:4},{id:'other',seconds:4}],validMaskSource:()=>true});
  assert.equal(presets.length,4);
  for(const preset of presets){
    assert.throws(()=>effects.applyLibrary('p',{confirm:true,shotIds:['s'],presetId:preset.id}),/approved subject mask/);
    assert.throws(()=>effects.applyLibrary('p',{confirm:true,shotIds:['other'],presetId:preset.id,maskId:'mask'}),/exact shot/);
    const result=effects.applyLibrary('p',{confirm:true,shotIds:['s'],presetId:preset.id,maskId:'mask'});
    assert.equal(result.applied,1);
  }
  assert.equal(effects.rows('p').length,4);
  store.run('UPDATE sequence_subject_masks SET status=?','rejected');
  assert.throws(()=>effects.applyLibrary('p',{confirm:true,shotIds:['s'],presetId:presets[0].id,maskId:'mask'}),/approved subject mask/);
});

test('subject rendering uses the mask placement and never paints without a mask',()=>{
  const old=globalThis.document,surfaces=[];
  const context=()=>{
    const calls=[];
    return {calls,save(){},restore(){},fillRect(...a){calls.push(['fill',...a]);},
      drawImage(...a){calls.push(['image',...a]);},globalCompositeOperation:'source-over'};
  };
  globalThis.document={createElement:()=>{const c=context(),canvas={getContext:()=>c};surfaces.push({canvas,c});return canvas;}};
  try{
    for(const preset of presets){
      const ctx=context(),mask={},shot={start:0,effects:[{kind:preset.kind,start:0,end:4,intensity:.55,maskSrc:'mask',maskSourceSrc:'art'}]};
      const placement={x:10,y:20,width:50,height:40,crop:{x:1,y:2,width:30,height:35,w:60,h:70}};
      assert.equal(drawVisualEffects(ctx,100,80,shot,1,new Map([['mask',mask]]),new Map([['art',placement]])),1);
      assert.deepEqual(surfaces.at(-2).c.calls[0],['image',mask,1,2,30,35,10,20,50,40]);
      assert.equal(ctx.calls.length,1);
      assert.equal(drawVisualEffects(ctx,100,80,shot,1,new Map()),0);
      assert.equal(drawVisualEffects(ctx,100,80,{...shot,effects:[{...shot.effects[0],maskSrc:undefined}]},1,new Map()),0);
      assert.equal(drawVisualEffects(ctx,100,80,shot,1,new Map([['mask',mask]]),new Map()),0);
    }
  }finally{globalThis.document=old;}
});
