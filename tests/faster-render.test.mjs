// The final video is drawn with the graphics chip, and by the processor when that breaks off. No video is made here.
import assert from 'node:assert/strict';
import test from 'node:test';
import {withChip} from '../app/server/export/native.mjs';

const fast=['--workers','2'],safe=['--workers','1','--no-browser-gpu'];
async function render(fail,{aborted=false,drawn=false}={}){
  const tried=[],done=await withChip(async how=>{tried.push(how);if(tried.length===1&&fail)throw new Error(fail);return 'video';},{signal:{aborted},drawn:()=>drawn}).catch(e=>e.message);
  return {tried,done};
}
test('a video that works is drawn once, the fast way',async()=>assert.deepEqual(await render(),{tried:[fast],done:'video'}));
test('when the fast way breaks off, the processor draws it',async()=>assert.deepEqual(await render('HyperFrames could not use Chromium.'),{tried:[fast,safe],done:'video'}));
test('it is not drawn again after a cancel, without disk space or programs, or when every frame was there',async()=>{
  assert.deepEqual((await render('Rendering cancelled.',{aborted:true})).tried,[fast]);
  assert.deepEqual((await render('Mixing failed.',{drawn:true})).tried,[fast]);
  for(const why of ['Not enough free disk space for rendering.','Install the local HyperFrames prerequisites (Chromium and FFmpeg/FFprobe).'])assert.deepEqual((await render(why)).tried,[fast]);
});
