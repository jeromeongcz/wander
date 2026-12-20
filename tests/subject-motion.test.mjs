import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultSubjectMotion as defaults,subjectMotionKinds,subjectMotionTransform,validateSubjectMotion} from '../app/shared/subject-motion.ts';
import {createStore} from '../app/server/store.mjs';
import {createMotionEffects} from '../app/server/sequence/motion-effects.mjs';
import {previewEffects} from '../app/shared/preview-effects.ts';

test('motion settings are bounded and every motion has a deterministic transform',()=>{
  assert.deepEqual(validateSubjectMotion(defaults),defaults);
  for(const input of [{...defaults,pivotX:-1},{...defaults,rate:9},{...defaults,loop:1},{...defaults,damping:NaN}])
    assert.throws(()=>validateSubjectMotion(input));
  for(const kind of subjectMotionKinds){
    const at=subjectMotionTransform(kind,defaults,.2,4,640,360);
    assert.deepEqual(at,subjectMotionTransform(kind,defaults,.2,4,640,360));
    assert.ok(Object.values(at).every(Number.isFinite));
    assert.notDeepEqual(at,{angle:0,dx:0,dy:0,scale:1},kind);
  }
  assert.equal(subjectMotionTransform('motion-swing',{...defaults,loop:false},4,4,640,360).angle,0);
});
test('subject motion persists settings and requires a single approved still mask',t=>{
  const store=createStore(':memory:');t.after(()=>store.close());
  store.run('INSERT INTO projects(id,title,format,kind,updated) VALUES (?,?,?,?,?)','p','Test','16:9','Folklore',1);
  store.exec('CREATE TABLE sequence_subject_masks(project_id TEXT,mask_id TEXT,shot_id TEXT,mask_asset_id TEXT,status TEXT,source_asset_id TEXT,source_video_id TEXT,tracking_id TEXT)');
  store.run('INSERT INTO sequence_subject_masks VALUES (?,?,?,?,?,?,?,?)','p','m','s','a','approved','source',null,null);
  const effects=createMotionEffects({store,creative:{},publish(){},changed(){},shotsFor:()=>[{id:'s',seconds:4}],validMaskSource:()=>true,subjectMotionRange:()=>({start:1,end:2})});
  const body={confirm:true,shotIds:['s'],presetId:'subject.swing',maskId:'m',motionOptions:defaults};
  assert.throws(()=>effects.applyLibrary('p',{...body,motionOptions:{}}));
  assert.throws(()=>effects.applyLibrary('p',{...body,maskId:undefined}),/approved subject mask/);
  effects.applyLibrary('p',body);
  const [row]=effects.rows('p');assert.deepEqual(row.motionOptions,defaults);assert.equal(row.start,1);assert.equal(row.end,2);
  const [effect]=previewEffects([{...row,maskStatus:'approved',maskAssetId:'a',name:'Swing'}]);
  assert.equal(effect.kind,'motion-swing');assert.deepEqual(effect.motionOptions,defaults);
  assert.throws(()=>effects.applyLibrary('p',body),/existing subject motion/);
  effects.remove('p',{instanceId:row.id});
  store.run('UPDATE sequence_subject_masks SET tracking_id=?','track');
  assert.throws(()=>effects.applyLibrary('p',body),/still-image mask/);
});

test('cutout renderer caches the repair and moves the cutout around the selected pivot',async()=>{
  const {subjectMotionFrame}=await import('../app/shared/subject-motion-render.ts');
  const old=globalThis.document,surfaces=[];
  globalThis.document={createElement:()=>{
    const calls=[],ctx={calls,drawImage(...args){calls.push(['draw',...args]);},clearRect(){},save(){},restore(){},
      translate(...args){calls.push(['translate',...args]);},rotate(...args){calls.push(['rotate',...args]);},scale(){},
      getImageData(_x,_y,w,h){return {data:new Uint8ClampedArray(w*h*4)};},putImageData(){}};
    const canvas={width:0,height:0,getContext:()=>ctx};surfaces.push({canvas,ctx});return canvas;
  }};
  try{
    const image={},mask={},o={...defaults,pivotX:.4,pivotY:.2,amount:1};
    const a=subjectMotionFrame(image,mask,'motion-swing',o,0,4,100,80),count=surfaces.length;
    const b=subjectMotionFrame(image,mask,'motion-swing',o,.25,4,100,80);
    assert.equal(a,b);assert.equal(surfaces.length,count);
    const output=surfaces.find(s=>s.canvas===b).ctx.calls;
    assert.ok(output.some(c=>c[0]==='translate'&&c[1]===40&&c[2]===16));
    assert.ok(output.some(c=>c[0]==='rotate'&&c[1]>0));
  }finally{globalThis.document=old;}
});


test('subject motion stays inside the continuous matching still',async()=>{
  const {visibleMaskRange}=await import('../app/server/sequence/mask-timing.mjs');
  const frame=src=>({src,duration:1});
  const layer={start:0,end:3,speed:1,phase:0,loop:false,hold:true,frames:[frame('a'),frame('b'),frame('c')]};
  assert.deepEqual(visibleMaskRange({seconds:3,layers:[layer]},'b',30),{start:1,end:2});
  assert.equal(visibleMaskRange({seconds:3,layers:[layer]},'missing',30),null);
});


test('looped rotation returns to the starting orientation even for fractional durations',()=>{
  for(const damping of [0,.6]){
    const o={...defaults,damping};
    const end=subjectMotionTransform('motion-rotate',o,1.37-1e-7,1.37,640,360).angle;
    assert.ok(Math.abs(Math.sin(end))<1e-5);
    assert.ok(Math.abs(Math.cos(end)-1)<1e-5);
  }
});
