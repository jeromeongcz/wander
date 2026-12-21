import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtemp,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {loudness} from '../app/server/audio/envelope.mjs';
import {actorPose} from '../app/shared/stick/motion.mjs';

const actors=[{id:'a',x:0,scale:1,seed:1},{id:'b',x:2,scale:1,seed:2}];
const talk=(cue,t,id='a')=>actorPose(actors.find(a=>a.id===id),{duration:3,actors,actions:[],cues:[cue]},t).gesture.talk;

test('the mouth follows the recording, for the speaker only, from the trimmed start',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-lips-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const file=join(dir,'line.wav');
  execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','anullsrc=r=8000:cl=mono','-f','lavfi','-i','sine=frequency=300:sample_rate=8000','-filter_complex','[0]atrim=0:1[a];[1]atrim=0:1,volume=4[b];[0]atrim=0:1[c];[a][b][c]concat=n=3:v=0:a=1','-y',file]);
  const envelope=loudness(file,{trimStart:0,duration:3}),cue={speakerId:'a',start:0,duration:3,envelope};
  assert.equal(envelope.length,60);
  assert.equal(talk(cue,.5),0);assert.ok(talk(cue,1.5)>.2);assert.equal(talk(cue,2.5),0);
  assert.equal(talk(cue,1.5,'b'),0);
  assert.ok(loudness(file,{trimStart:1,duration:1})[0]>0);
});
test('without a recording the mouth moves for the length of the line',()=>{
  assert.ok(talk({speaker:'a',start:1,duration:1},1.5)>0);assert.equal(talk({speaker:'a',start:1,duration:1},2.5),0);
});
test('an unreadable recording is a named error',()=>{
  assert.throws(()=>loudness(join(tmpdir(),'wanderer-missing.wav'),{trimStart:0,duration:1}),/wanderer-missing\.wav/);
});
