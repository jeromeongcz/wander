import assert from 'node:assert/strict';
import test from 'node:test';
import {cameraPresets,presetCamera,savedCameraChoice} from '../app/shared/camera-presets.ts';

const within=(c)=>c.pan>=-.18&&c.pan<=.18&&c.tilt>=-.13&&c.tilt<=.13&&c.zoom>=-.16&&c.zoom<=.24&&c.shake>=0&&c.shake<=.01;

test('every preset stays inside the camera limits the server accepts, at any intensity',()=>{
  assert.deepEqual(cameraPresets.map(p=>p.label),['As planned','Static','Slow zoom in','Slow zoom out','Pan left','Pan right','Tilt up','Tilt down','Subtle handheld']);
  for(const {id} of cameraPresets)for(const intensity of [0,.5,1,1.5,2]){
    const camera=presetCamera(id,intensity);
    if(id==='planned')assert.equal(camera,null);else assert.ok(within(camera),id+' '+intensity+' '+JSON.stringify(camera));
  }
});

test('directions follow the renderer: left and up are negative',()=>{
  assert.ok(presetCamera('pan-left',1).pan<0&&presetCamera('pan-right',1).pan>0);
  assert.ok(presetCamera('tilt-up',1).tilt<0&&presetCamera('tilt-down',1).tilt>0);
  assert.ok(presetCamera('zoom-in',1).zoom>0&&presetCamera('zoom-out',1).zoom<0);
  assert.ok(presetCamera('handheld',1).shake>0);
});

test('a saved adjustment is read back as the preset and intensity that made it',()=>{
  assert.deepEqual(savedCameraChoice(undefined),{preset:'planned',intensity:1});
  assert.deepEqual(savedCameraChoice({intensity:1.5}),{preset:'planned',intensity:1.5});
  for(const {id} of cameraPresets)if(id!=='planned')
    assert.deepEqual(savedCameraChoice({intensity:1.5,camera:presetCamera(id,1.5)}),{preset:id==='static'?'static':id,intensity:1.5});
  assert.equal(savedCameraChoice({intensity:1,camera:{pan:.05,tilt:.01,zoom:0,shake:0,easing:'linear'}}).preset,'custom');
});
