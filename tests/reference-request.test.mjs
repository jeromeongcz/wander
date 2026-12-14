import assert from 'node:assert/strict';
import test from 'node:test';
import {parseReferenceFileName,referenceRequestFile,referenceSetPrompt,referenceType} from '../app/shared/reference-request.ts';
import {archiveProblem,assignFiles,batchProblems,matchReference,SKIP} from '../app/shared/batch-upload.ts';

const projectId='b8b02520-3a0e-4e21-9308-dc5abecb2cae';
const make=(id,name,type)=>({id,name,type,file:referenceRequestFile(projectId,{id,name,type}),prompt:'Saved prompt for '+name+'.',aspectRatio:'16:9'});
const lane=make('aaaa-a1234','Mizunoe Village Lane','environment'),ren=make('bbbb-b1234','Sato Ren','character'),lantern=make('cccc-d1234','Shrine Lantern','object');
const target=item=>({key:'ref:'+item.id,label:item.name,keep:true,reference:{id:item.id,type:item.type,name:item.name}});
const targets=[lane,ren,lantern].map(target);
const file=(name,size=10)=>({name,type:'image/png',size});
const keys=names=>assignFiles(names.map(name=>file(name)),targets,projectId).map(item=>item.frameKey??item.issue??null);

test('a reference filename carries project, type, name and the reference’s own ID ending',()=>{
  assert.equal(lane.file,'b2cae-ref-environment-mizunoe-village-lane-a1234.png');
  assert.equal(ren.file,'b2cae-ref-character-sato-ren-b1234.png');
  assert.deepEqual(parseReferenceFileName('b2cae-ref-object-shrine-lantern-d1234 (1).PNG'),{project:'b2cae',type:'object',suffix:'d1234'});
  assert.match(referenceRequestFile(projectId,{id:'x-99999',name:'村',type:'environment'}),/-ref-environment-reference-99999\.png$/);
  assert.deepEqual([{kind:'background'},{kind:'character'},{kind:'object'},{kind:'character',face_of:'x'}].map(referenceType),['environment','character','object','face']);
});

test('the reference prompt numbers each request, keeps the commands and ends in the project ZIP',()=>{
  const text=referenceSetPrompt([lane,ren],{projectId,projectName:'The Village',renderingStyle:'Illustrated',approved:[{file:'Shrine-Lantern.jpg',name:'Shrine Lantern',type:'object'}]});
  assert.match(text,/^Reference Artwork — Interactive Sequential Generation\n/);
  assert.match(text,/Requested references: 2\n/);
  assert.match(text,/REFERENCE 2 — Sato Ren\nReference type: character\nReference identifier: bbbb-b1234\nFilename: b2cae-ref-character-sato-ren-b1234\.png\nAspect ratio: 16:9\nGeneration instructions:\nSaved prompt for Sato Ren\.\nDependencies:\nNone\./);
  assert.match(text,/- Shrine-Lantern\.jpg — Shrine Lantern \(object reference\)/);
  for(const command of ['NEXT','MOVE ON','👍','ACCEPT','RETRY','👎','CORRECT','STATUS','EXPORT'])assert.ok(text.includes(command),command);
  assert.match(text,/into:\nb2cae-references\.zip\n/);
  assert.doesNotMatch(text,/IMAGE \d|keyframe/i);
  assert.equal(referenceSetPrompt([],{projectId}),'');
});

test('uploads map by filename, take partial sets, and never guess',()=>{
  assert.deepEqual(keys([ren.file,lantern.file]),['ref:bbbb-b1234','ref:cccc-d1234']);
  // A changed name part still maps by the ID ending; the exact plain name maps too.
  assert.deepEqual(keys(['b2cae-ref-character-ren-b1234.png','Shrine Lantern.jpg']),['ref:bbbb-b1234','ref:cccc-d1234']);
  assert.deepEqual(keys(['aaaaa-ref-character-sato-ren-b1234.png','b2cae-ref-character-x-zzzzz.png','portrait.png']),['other-project','unknown',null]);
  const twins=[target(make('1-11111','Guard','character')),target(make('2-22222','Guard','object'))];
  assert.equal(matchReference('Guard.png',twins,projectId),'ambiguous');
  const assigned=assignFiles([file('portrait.png'),file('aaaaa-ref-character-sato-ren-b1234.png')],targets,projectId);
  assert.deepEqual(batchProblems(assigned,targets).map(problem=>problem.message),['Not matched to a reference. Choose one or leave it out.','This picture is named for another project.']);
  assert.deepEqual(batchProblems(assigned.map(item=>({...item,frameKey:SKIP})),targets),[]);
  const doubled=assignFiles([file(ren.file),file('Sato-Ren.png')],targets,projectId);
  assert.ok(batchProblems(doubled,targets).length>0,'a second file for one reference has to be resolved');
  assert.equal(archiveProblem('b2cae-references.zip',undefined,projectId),null);
  assert.match(archiveProblem('aaaaa-references.zip',undefined,projectId),/not this one/);
});
