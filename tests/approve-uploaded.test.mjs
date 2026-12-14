import assert from 'node:assert/strict';
import test from 'node:test';
import {approveUploaded} from '../app/shared/approve-uploaded.ts';

function server({refuse={},jobStates=['running','completed']}={}){
  const calls=[],notes={};
  let asked=0;
  const request=async(path,body)=>{
    if(path==='/state')return {jobs:[{id:'job',state:jobStates[Math.min(asked++,jobStates.length-1)]}]};
    calls.push([path,body]);
    const key=body.fingerprint??path.split('/')[2];
    if(refuse[key])throw new Error(refuse[key]);
    return path.endsWith('/prepare')?{id:'job'}:{approved:1};
  };
  return {calls,notes,options:{projectId:'p',openingKey:'open',request,report:(key,text)=>{notes[key]=text;},wait:async()=>{}}};
}
const pictures=[{key:'k2',id:'b'},{key:'open',id:'a'},{key:'ref:hero',id:'r'}];

test('approves references, then the opening frame, then the keyframes',async()=>{
  const s=server();
  assert.deepEqual(await approveUploaded(pictures,s.options),{approved:3,failed:0});
  assert.deepEqual(s.calls.map(([path,body])=>path+' '+(body.fingerprint??body.resultId??body.selections.length)),
    ['/asset-list/hero/approve r','/projects/p/sequences/prepare 2','/projects/p/sequences/approve-frames open','/projects/p/sequences/approve-frames k2']);
});
test('a refused opening frame leaves the keyframes unapproved, and references are unaffected',async()=>{
  const s=server({refuse:{open:'Needs correction'}});
  assert.deepEqual(await approveUploaded(pictures,s.options),{approved:1,failed:2});
  assert.equal(s.notes['ref:hero'],'Approved');
  assert.match(s.notes.k2,/opening frame was not approved/);
});
test('a failed reference does not stop the frames',async()=>{
  const s=server({refuse:{hero:'Different style'}});
  assert.deepEqual(await approveUploaded(pictures,s.options),{approved:2,failed:1});
  assert.match(s.notes['ref:hero'],/Different style/);
});
