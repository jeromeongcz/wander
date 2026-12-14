import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {shotBatchPrompt,requestedImages} from '../app/shared/shot-batch-prompt.ts';
import {parseFrameFileName,projectSuffix,shotFileStem,suffixMatches} from '../app/shared/shot-file-names.ts';
import {assignFiles,batchProblems} from '../app/shared/batch-upload.ts';
import {app,job,until} from './helpers/imagegen-fixtures.mjs';

const settled=(f,id)=>until(async()=>['completed','failed'].includes((await job(f,id))?.state),'job did not finish',30000);
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

const projectId='b8b02520-3a0e-4e21-9308-dc5abecb2cae';
const files={projectId,scene:1,shot:1};
const states=[{opening:true,at:0,description:'Ren enters.'},{opening:false,at:0.75,description:'Ren walks.'},{opening:false,at:1.5,description:'Ren stops.'}];
const lane={file:'Lane.jpg',name:'Lane',kind:'environment'},openingFile={file:'Opening-Frame.png',name:'Opening Frame',kind:'opening'};
const requests=text=>[...text.matchAll(/^IMAGE (\d+) —/gm)].map(match=>Number(match[1]));
const frames=[1,2,3].map(n=>({key:'f'+n,label:'Frame '+n}));
const file=name=>({name,type:'image/png',size:10});

test('A: with no approved opening frame, IMAGE 1 is generated first and belongs in the ZIP',()=>{
  const text=shotBatchPrompt(states,{files,references:[lane]});
  assert.deepEqual(requests(text),[1,2,3]);
  assert.match(text,/Opening frame status: Not approved yet\. Generate IMAGE 1 first and wait for my acceptance\./);
  assert.match(text,/Requested images: 3\n/);
  assert.match(text,/Include the opening frame if it was newly generated and accepted/);
  assert.doesNotMatch(text,/Opening-Frame\.png/);
  assert.deepEqual(assignFiles([file('b2cae-scene1-shot1-img-1.png')],frames).map(item=>item.frameKey),['f1']);
});

test('B: an approved opening frame is attached, not requested, and left out of the ZIP',()=>{
  const text=shotBatchPrompt(states,{files,openingApproved:true,references:[openingFile,lane]});
  assert.deepEqual(requests(text),[2,3]);
  assert.match(text,/Opening frame status: Approved\. Reuse Opening-Frame\.png as the permanent master composition anchor\. Do not generate it\. If it is not attached, ask me for it/);
  assert.match(text,/- Opening-Frame\.png — approved opening frame \(image 1\)/);
  assert.match(text,/Requested images: 2\n/);
  assert.match(text,/Exclude any previously approved opening frame/);
});

test('C: an unapproved opening frame stays a request even when it is not selected',()=>{
  assert.deepEqual(requestedImages(states,false,[2]),[0,2]);
  // Its picture is not offered as a reference either.
  assert.doesNotMatch(shotBatchPrompt(states,{files,references:[openingFile]}),/Opening-Frame\.png/);
});

test('D: a partial run asks only for the chosen pictures and keeps their numbers',()=>{
  const text=shotBatchPrompt(states,{files,openingApproved:true,selected:[2],references:[openingFile]});
  assert.deepEqual(requests(text),[3]);
  assert.match(text,/Filename: b2cae-scene1-shot1-img-3\.png/);
  assert.equal(shotBatchPrompt(states,{files,openingApproved:true,selected:[]}),'');
});

test('E: the interactive prompt, the default, has every command and ends in a ZIP; batch keeps its own run',()=>{
  const text=shotBatchPrompt(states,{files});
  assert.match(text,/^Entire Shot — Interactive Sequential Image Generation\n/);
  for(const command of ['NEXT','MOVE ON','👍','ACCEPT','RETRY','👎','CORRECT','STATUS','EXPORT'])assert.ok(text.includes(command),command);
  assert.match(text,/If it is the final requested image, accept it and export the ZIP\./);
  assert.match(text,/when I issue EXPORT, package all accepted requested images into:\nb2cae-scene1-shot1\.zip\n/);
  const batch=shotBatchPrompt(states,{files,mode:'batch'});
  assert.match(batch,/^Entire Shot — Sequential Image Generation\n/);
  assert.match(batch,/Begin with the first requested visual state\./);
  assert.doesNotMatch(batch,/wait for my command|👍/);
});

test('F: five-character names, earlier longer names, and refusal of wrong or doubled numbers',()=>{
  assert.equal(projectSuffix(projectId),'b2cae');
  assert.equal(shotFileStem(files),'b2cae-scene1-shot1');
  for(const suffix of ['b2cae','dc5abecb2cae'])assert.ok(suffixMatches(projectId,suffix),suffix);
  for(const suffix of ['cae','aaaaa'])assert.ok(!suffixMatches(projectId,suffix),suffix);
  assert.equal(parseFrameFileName('dc5abecb2cae-scene1-shot1-img-2.png').number,2);
  const problems=names=>batchProblems(assignFiles(names.map(file),frames),frames,files).map(problem=>problem.message);
  assert.deepEqual(problems(['dc5abecb2cae-scene1-shot1-img-2.png','IMAGE-3.png','dusk.png']),[]);
  assert.match(problems(['IMAGE-2.png','b2cae-scene1-shot1-img-2.png'])[0],/already named image 2/);
  assert.match(problems(['IMAGE-9.png'])[0],/no image 9/);
  assert.match(problems(['b2cae-scene1-shot2-img-1.png'])[0],/not this shot/);
  assert.match(problems(['aaaaa-scene1-shot1-img-1.png'])[0],/not this shot/);
  // An approved frame is filled only by a file that names it.
  const kept=[{...frames[0],keep:true},...frames.slice(1)];
  assert.deepEqual(assignFiles([file('dusk.png')],kept).map(item=>item.frameKey),['f2']);
});

test('B and C: importing over a shot keeps the approved opening frame and earlier candidates',async t=>{
  const f=await app(t);
  const setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7,3],duration:10,renderingStyle:'Anime'});
  const base='/projects/'+setup.id;
  const key=(await f.get(base+'/sequences')).body.openingFrameApproval.openings[0].fingerprint;
  const bytes=await readFile(new URL('./fixtures/media/navy-64x48.webp',import.meta.url));
  const upload=async name=>{
    const sent=await fetch(f.url()+'/api'+base+'/sequences/import/'+key,{method:'POST',headers:{'Content-Type':'image/webp','X-Wanderer':'1','X-File-Name':name},body:bytes});
    assert.equal(sent.status,201,await sent.clone().text());return (await sent.json()).id;
  };
  const row=async()=>(await f.get(base+'/sequences')).body.assets.find(item=>item.fingerprint===key);
  const first=await upload('first.webp');
  assert.equal((await row()).binding,null,'an import is never approved by itself');
  const prepared=await f.post(base+'/sequences/prepare',{fingerprint:key,candidateId:first});
  assert.equal(prepared.status,202,JSON.stringify(prepared.body));await settled(f,prepared.body.id);
  const approval=await f.post(base+'/sequences/approve-frames',{fingerprint:key,candidateId:first});
  assert.equal(approval.status,200,JSON.stringify(approval.body));
  const before=(await row()).binding;
  assert.ok(before?.approved);
  await upload('second.webp');
  const after=await row();
  assert.deepEqual(after.binding,before,'the approved opening frame is untouched');
  assert.equal(after.candidates.length,2,'the earlier version stays in history');
});
