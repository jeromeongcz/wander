import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {townCamera} from '../app/shared/stick3d/town.mjs';
import {builtInWorlds} from '../app/shared/worlds/world.mjs';
import {placesIn} from '../app/shared/worlds/spots.mjs';

test('portrait wide shots retain the outer edges of both figures',()=>{
  const town={id:'built-in-isidro',at:placesIn(builtInWorlds[0].world).find(p=>p.key==='kitchen')};
  const actors=[{id:'A',x:-2.1,z:0},{id:'B',x:2.1,z:0}],aspect=9/16;
  const c=townCamera(town,{position:[0,1.6,8],target:[0,1.1,0],fov:40},0,{stage:{shot:'wide'},actors,aspect});
  const cam=new PerspectiveCamera(c.fov,aspect,.01,1000);
  cam.position.fromArray(c.position);cam.lookAt(...c.target);cam.updateMatrixWorld();
  for(const a of actors)for(const dx of [-.4,.4])for(const y of [0,1.85]){
    const p=new Vector3(a.x+dx,y,a.z).project(cam);
    assert.ok(Math.abs(p.x)<=1&&Math.abs(p.y)<=1);
  }
});
