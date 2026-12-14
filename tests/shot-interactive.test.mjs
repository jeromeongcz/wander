import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {shotBatchPrompt,requestedImages} from '../app/shared/shot-batch-prompt.ts';
import {parseFrameFileName,projectSuffix,shotFileStem,suffixMatches} from '../app/shared/shot-file-names.ts';
import {archiveProblem,assignFiles,batchProblems} from '../app/shared/batch-upload.ts';
import {app,job,until} from './helpers/imagegen-fixtures.mjs';

const settled=(f,id)=>until(async()=>['completed','failed'].includes((await job(f,id))?.state),'job did not finish',30000);
import {shotReferences} from '../app/shared/shot-references.ts';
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
  assert.match(text,/Total requested shot images: 3\n/);
  assert.match(text,/Include the opening frame if it was newly generated and accepted/);
  assert.doesNotMatch(text,/Opening-Frame\.png/);
  assert.deepEqual(assignFiles([file('b2cae-scene1-shot1-img-1.png')],frames).map(item=>item.frameKey),['f1']);
});

test('B: an approved opening frame is attached, not requested, and left out of the ZIP',()=>{
  const text=shotBatchPrompt(states,{files,openingApproved:true,references:[openingFile,lane]});
  assert.deepEqual(requests(text),[2,3]);
  assert.match(text,/Opening frame status: Approved\. Reuse Opening-Frame\.png as the permanent master composition anchor\. Do not generate it\. If it is not attached, ask me for it/);
  assert.match(text,/- Opening-Frame\.png — approved opening frame \(image 1\)/);
  assert.match(text,/Total requested shot images: 2\n/);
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

const ren={id:'ren-id',name:'Sato Ren',type:'character',file:'Sato-Ren.png',prompt:'An old traveller, full body, plain background.',aspectRatio:'16:9'};
const lantern={id:'lantern-id',name:'Shrine Lantern',type:'object',file:'Shrine-Lantern.png',prompt:'A mossy stone lantern.'};
const at=(text,part)=>{const index=text.indexOf(part);assert.ok(index>=0,part);return index;};

test('missing references are made first, one at a time, then the shot, then two ZIPs',()=>{
  const text=shotBatchPrompt(states,{files,references:[lane],missingReferences:[ren,lantern]});
  assert.match(text,/Reference generation status: 2 to generate before the shot\nTotal requested reference images: 2\nTotal requested shot images: 3\nTotal generation operations: 5\n/);
  assert.match(text,/REFERENCE 1 — Sato Ren\nReference type: character\nReference identifier: ren-id\nFilename: Sato-Ren\.png\nAspect ratio: 16:9\nGeneration instructions:\nAn old traveller, full body, plain background\.\nDependencies:\nNone\./);
  assert.ok(at(text,'REFERENCE 1')<at(text,'REFERENCE 2')&&at(text,'REFERENCE 2')<at(text,'IMAGE 1 —'));
  assert.match(text,/Do not generate the opening frame or any keyframe until every required reference/);
  assert.match(text,/does not approve it in WanderHub/);
  assert.match(text,/b2cae-scene1-shot1-references\.zip\nShot images:\nb2cae-scene1-shot1\.zip\n/);
  assert.match(text,/operation for REFERENCE 1 only\./);
  assert.match(text,/- Lane\.jpg — Lane \(environment reference\)/);
});

test('missing references with an approved opening frame follow its appearance and leave it alone',()=>{
  const text=shotBatchPrompt(states,{files,openingApproved:true,references:[openingFile],missingReferences:[ren]});
  assert.match(text,/Match the appearance already established in Opening-Frame\.png/);
  assert.doesNotMatch(text,/IMAGE 1 —/);
  assert.match(text,/Total generation operations: 3\n/);
  // With no shot picture selected only the reference and its ZIP remain.
  const only=shotBatchPrompt(states,{files,openingApproved:true,selected:[],missingReferences:[ren]});
  assert.match(only,/Total requested shot images: 0\n/);
  assert.doesNotMatch(only,/Shot images:/);
});

test('an approved picture that cannot be attached is asked for, and unwritten details are reported',()=>{
  const text=shotBatchPrompt(states,{files,unavailableReferences:[{name:'Lane',kind:'environment'}],missingInformation:['Well: no authored reference description']});
  assert.match(text,/- Lane \(environment reference\) — approved, but not attached\. Ask me for it; do not regenerate it\./);
  assert.match(text,/Missing Information\n- Well: no authored reference description/);
  assert.match(text,/Do not generate yet\./);
  assert.doesNotMatch(text,/REFERENCE 1/);
});

test('with everything approved nothing extra is added, and batch never makes references',()=>{
  const text=shotBatchPrompt(states,{files,references:[lane]});
  assert.doesNotMatch(text,/REFERENCE 1|references\.zip|Missing Reference Requests|Production order/);
  assert.doesNotMatch(shotBatchPrompt(states,{files,mode:'batch',missingReferences:[ren]}),/REFERENCE 1|Sato-Ren/);
});

test('reference pictures go to their reference by name and never take a frame number',()=>{
  const targets=[...frames,{key:'ref:ren',label:'Character · Sato Ren',keep:true,reference:{id:'ren-id',type:'character',name:'Sato Ren'}},{key:'ref:2',label:'Object · Image 2',keep:true,reference:{id:'img-2',type:'object',name:'Image 2'}}];
  const assigned=assignFiles(['sato_ren (1).PNG','b2cae-scene1-shot1-img-2.png','dusk.png','IMAGE-5.png'].map(file),targets);
  assert.deepEqual(assigned.map(item=>item.frameKey),['ref:ren','f2','f1',null]);
  assert.match(batchProblems(assigned,targets,files)[0].message,/no image 5/);
  const big=[{name:'Sato-Ren.png',type:'image/png',size:17*1024*1024}];
  assert.match(batchProblems(assignFiles(big,targets),targets,files)[0].message,/16 MB/);
  assert.equal(archiveProblem('b2cae-scene1-shot1-references.zip',files),null);
  assert.equal(archiveProblem('pictures.zip',files),null);
  assert.match(archiveProblem('b2cae-scene2-shot1-references.zip',files),/not this shot/);
});

test('import: references become candidates of their records, and shot pictures stay on their frames',async t=>{
  const f=await app(t);
  const setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7,3],duration:10,renderingStyle:'Anime'});
  const base='/projects/'+setup.id;
  const get=async()=>(await f.get(base+'/sequences')).body;
  const before=await get();
  const key=before.openingFrameApproval.openings[0].fingerprint;
  const bytes=await readFile(new URL('./fixtures/media/navy-64x48.webp',import.meta.url));
  const send=async path=>{
    const sent=await fetch(f.url()+'/api'+path,{method:'POST',headers:{'Content-Type':'image/webp','X-Wanderer':'1','X-File-Name':'x.webp'},body:bytes});
    assert.equal(sent.status,201,await sent.clone().text());const body=await sent.json();return body.resultId??body.id;
  };
  const list=shotReferences(before.shots[0].cast,before.references);
  assert.ok(list.length&&list.every(item=>item.need==='generate'));
  const prompt=(await f.get('/asset-list/'+list[0].id+'/external-prompt?profile=universal')).body;
  assert.equal(prompt.authored,true);assert.ok(prompt.positive.length>0);
  // The shot picture arrives before any reference is approved.
  const picture=await send(base+'/sequences/import/'+key);
  const candidates=[];
  for(const reference of list)candidates.push(await send('/asset-list/'+reference.id+'/upload'));
  const uploaded=await get();
  assert.deepEqual(shotReferences(uploaded.shots[0].cast,uploaded.references).map(item=>item.status),list.map(()=>'Needs review'),'imports are never approved by themselves');
  for(const [index,reference] of list.entries()){
    const approved=await f.post('/asset-list/'+reference.id+'/approve',{resultId:candidates[index],confirm:true,acknowledge:true});
    assert.equal(approved.status,200,JSON.stringify(approved.body));
  }
  const after=await get();
  assert.ok(shotReferences(after.shots[0].cast,after.references).every(item=>item.need==='attach'));
  const row=after.assets.find(item=>item.fingerprint===key);
  assert.ok(row,'approving references does not move the shot’s frames');
  assert.ok(row.candidates.some(candidate=>candidate.id===picture),'the earlier picture is still there');
  const prepared=await f.post(base+'/sequences/prepare',{fingerprint:key,candidateId:picture});
  assert.equal(prepared.status,202,JSON.stringify(prepared.body));await settled(f,prepared.body.id);
  const approval=await f.post(base+'/sequences/approve-frames',{fingerprint:key,candidateId:picture});
  assert.equal(approval.status,200,JSON.stringify(approval.body));
});
