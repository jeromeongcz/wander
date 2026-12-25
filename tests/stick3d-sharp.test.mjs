// A close camera must not stretch a small picture of a person: characters are drawn with as many pixels as they cover.
import assert from 'node:assert/strict';
import test from 'node:test';
import {sharpened} from '../app/shared/stick3d/world.mjs';
import {figureEntry,figureKeys,trimFigures,releaseCaches,TEXTURE_CAP,PIXEL_CAP} from '../app/shared/stick3d/cache.mjs';

const card=(over={})=>({id:'a',position:[0,0,0],width:1.98,height:2.86,foot:.22,key:'a',picture:{w:288,h:416,zoom:80,centerY:2.2,nodes:()=>[]},...over});
const camera=z=>({position:[0,1.9,z],target:[0,1.9,0],fov:32});
/** Picture pixels for every pixel of the frame the card covers. */
const density=(c,z,h)=>c.picture.h/(h*c.height/(2*Math.tan(16*Math.PI/180)*z));

test('a close person gets a picture as large as they are on screen, and a far one keeps the small picture',()=>{
  const far=card();assert.equal(sharpened([far],camera(30),1080,1920)[0],far);
  assert.ok(sharpened([card()],camera(1),1080,1920)[0].picture.w<=2100,'closer than any shot goes, the picture stops growing');
  for(const z of [3,3.6,5,8]){
    const [c]=sharpened([card()],camera(z),1080,1920);
    assert.ok(density(c,z,1920)>=.89,`${z}: ${density(c,z,1920).toFixed(2)}`);assert.ok(c.picture.w*c.picture.h<=6.01e6);
    assert.ok(Math.abs(c.picture.zoom/80-c.picture.h/416)<.01,'the same drawing, only larger');assert.notEqual(c.key,'a');
  }
});
test('a slow zoom redraws a picture a few times, not on every frame',()=>{
  const keys=new Set(Array.from({length:90},(_,i)=>sharpened([card()],camera(5-i/45),1080,1920)[0].key));assert.ok(keys.size<=4,`${keys.size} sizes`);
});
test('nobody outside the frame or behind the camera costs a large picture',()=>{
  const beside=card({position:[4,0,0]}),behind=card({position:[0,0,9]});
  assert.deepEqual(sharpened([beside,behind],camera(3),1080,1920),[beside,behind]);
});
test('the pictures kept are limited by number and by pixels, and those of the last frame always stay',()=>{
  releaseCaches();const gone=[],add=(key,pixels)=>figureEntry(key,()=>({texture:null,dispose:()=>gone.push(key)}),pixels);
  for(let i=0;i<TEXTURE_CAP+6;i++)add('s'+i,1000);trimFigures(2);assert.equal(figureKeys().length,TEXTURE_CAP);assert.deepEqual(gone,['s0','s1','s2','s3','s4','s5']);
  for(let i=0;i<20;i++){add('b'+i,6e6);trimFigures(1);}
  assert.equal(figureKeys().length,PIXEL_CAP/6e6);assert.equal(figureKeys().at(-1),'b19');
  for(let i=0;i<12;i++)add('now'+i,6e6);trimFigures(12);assert.deepEqual(figureKeys(),Array.from({length:12},(_,i)=>'now'+i));
  releaseCaches();
});
