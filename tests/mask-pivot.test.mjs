import test from 'node:test';
import assert from 'node:assert/strict';
import {maskTopPivot} from '../app/shared/mask-pivot.ts';

test('automatic pivot uses only the approved mask alpha bounds',()=>{
  const pixels=new Uint8ClampedArray(8*6*4);
  // White transparent background must not affect the bounds.
  for(let i=0;i<pixels.length;i+=4){pixels[i]=255;pixels[i+1]=255;pixels[i+2]=255;}
  for(let y=2;y<5;y++)for(let x=3;x<7;x++)pixels[(y*8+x)*4+3]=255;
  assert.deepEqual(maskTopPivot(pixels,8,6),{pivotX:5/8,pivotY:2/6});
  assert.equal(maskTopPivot(new Uint8ClampedArray(8*6*4),8,6),null);
  assert.equal(maskTopPivot(pixels,9,6),null);
});
