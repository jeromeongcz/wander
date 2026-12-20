import test from 'node:test';
import assert from 'node:assert/strict';
import {parseFrameFileName,projectSuffix,shotFileStem,referenceBundleFileName} from '../app/shared/shot-file-names.ts';
import {assignFiles,batchProblems} from '../app/shared/batch-upload.ts';

const frames=[1,2,3,4,5].map(n=>({key:'f'+n,label:'Frame '+n}));
const file=name=>({name,type:'image/png',size:10});
const shot={projectId:'b8b02520-3a0e-4e21-9308-dc5abecb2cae',scene:1,shot:1};
// Pictures named by the earlier, longer suffix still import.
const named={suffix:'dc5abecb2cae',scene:1,shot:1};
test('a shot filename is built from the project ID and read back',()=>{
  assert.equal(projectSuffix(shot.projectId),'b2cae');
  assert.equal(shotFileStem(shot),'b2cae-scene1-shot1');
  assert.deepEqual(parseFrameFileName('dc5abecb2cae-scene1-shot1-img-3 (1).png'),{number:3,shot:named});
  assert.deepEqual(parseFrameFileName('IMAGE-2.png'),{number:2,shot:null});
  assert.equal(parseFrameFileName('dusk.png'),null);
});

test('only some pictures regenerated still go to their own frames',()=>{
  const files=['dc5abecb2cae-scene1-shot1-img-5.png','dc5abecb2cae-scene1-shot1-img-3.png'].map(file);
  const assigned=assignFiles(files,frames);
  assert.deepEqual(assigned.map(item=>[item.frameKey,item.source]),[['f5','name'],['f3','name']]);
  assert.deepEqual(batchProblems(assigned,frames,shot),[]);
});

test('a picture made for another shot blocks the upload and says so',()=>{
  const assigned=assignFiles([file('dc5abecb2cae-scene2-shot1-img-1.png'),file('IMAGE-2.png')],frames);
  assert.deepEqual(batchProblems(assigned,frames,shot).map(problem=>problem.message),['This picture is named for scene 2 shot 1 of project dc5abecb2cae, not this shot.']);
});

test('reference ZIP names identify the project, scene and shot',()=>{
  assert.equal(referenceBundleFileName({projectId:'443b502f5701',scene:1,shot:1}),'443b502f5701-scene1-shot1-references.zip');
  assert.equal(referenceBundleFileName({...shot,scene:3,shot:2}),'dc5abecb2cae-scene3-shot2-references.zip');
});
