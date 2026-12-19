import test from 'node:test';
import assert from 'node:assert/strict';
import {previewEffects} from '../app/shared/preview-effects.ts';
import {scenePlayback} from '../app/shared/scene-playback.ts';

const rain={id:'rain',shotId:'shot',name:'Rain',presetId:'precipitation.rain',start:0,end:4,intensity:.55,direction:0,speed:1};
test('artwork-only scene previews retain saved effects',()=>{
  const effects=previewEffects([rain]);
  const scene=scenePlayback([{id:'shot',title:'Street',seconds:4,stills:[{at:0,src:'art'}],effects}]);
  assert.equal(scene.shots[0].effects[0].kind,'rain');
  assert.equal(scene.shots[0].effects[0].end,4);
});
test('preview never promotes missing or unapproved masks to full-frame effects',()=>{
  assert.deepEqual(previewEffects([{...rain,maskId:'m',maskStatus:'pending',maskAssetId:'asset'}]),[]);
  assert.deepEqual(previewEffects([{...rain,maskId:'m',maskStatus:'approved'}]),[]);
  assert.deepEqual(previewEffects([{...rain,maskId:'m',maskStatus:'approved',maskAssetId:'asset',maskFrames:[{status:'pending'}]}]),[]);
  const [effect]=previewEffects([{...rain,maskId:'m',maskStatus:'approved',maskAssetId:'asset',sourceAssetId:'art'}]);
  assert.equal(effect.maskSrc,'/api/assets/asset');assert.equal(effect.maskSourceSrc,'art');
  assert.deepEqual(previewEffects([{...rain,presetId:'unknown'}]),[]);
});
