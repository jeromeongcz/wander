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

test('progress counts preparing and then approving, one step per picture each',async()=>{
  const steps=[];
  const s=server();
  let asked=0;
  const jobs=[{id:'job',state:'running',done:0},{id:'job',state:'running',done:1},{id:'job',state:'completed',done:2}];
  const inner=s.options.request;
  const request=async(path,body)=>path==='/state'?{jobs:[jobs[Math.min(asked++,2)]]}:inner(path,body);
  await approveUploaded(pictures,{...s.options,request,progress:(done,total,label)=>steps.push(done+'/'+total+' '+label)});
  // One reference to approve, two frames to prepare and then approve: five steps.
  assert.deepEqual(steps,[
    '0/5 Approving 1 of 3…',
    '1/5 Preparing 1 of 2…',
    '1/5 Preparing 1 of 2…',
    '2/5 Preparing 2 of 2…',
    '3/5 Approving 2 of 3…',
    '4/5 Approving 3 of 3…',
    '5/5 Approved 3 of 3',
  ]);
});

test('once prepared, a frame still in line says it is waiting',async()=>{
  const s=server(),seen=[];
  const inner=s.options.request;
  const request=async(path,body)=>{if(path.endsWith('/approve-frames'))seen.push({...s.notes});return inner(path,body);};
  await approveUploaded(pictures,{...s.options,request});
  assert.equal(seen[0].open,'Approving…');
  assert.equal(seen[0].k2,'Waiting');
});

test('with several shots, only the keyframes of a refused opening frame wait',async()=>{
  const s=server({refuse:{a1:'Needs correction'}});
  const many=[{key:'a2',id:'1'},{key:'b2',id:'2'},{key:'a1',id:'3'},{key:'b1',id:'4'}];
  assert.deepEqual(await approveUploaded(many,{...s.options,openingKey:undefined,openings:{a1:'a1',a2:'a1',b1:'b1',b2:'b1'}}),{approved:2,failed:2});
  assert.match(s.notes.a2,/opening frame was not approved/);
  assert.equal(s.notes.b2,'Approved');
});
test('a picture that was already prepared is still approved when approval is retried',async()=>{
  const s=server({refuse:{p:'No generated frames in this scope need preparation.'}});
  assert.deepEqual(await approveUploaded([{key:'open',id:'a'}],s.options),{approved:1,failed:0});
  assert.equal(s.notes.open,'Approved');
});
test('the retry also carries on when the message arrives with extra text around it',async()=>{
  const s=server({refuse:{p:'Request failed: No generated frames in this scope need preparation. (409)'}});
  assert.deepEqual(await approveUploaded([{key:'open',id:'a'}],s.options),{approved:1,failed:0});
});
