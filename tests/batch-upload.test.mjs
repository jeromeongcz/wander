import test from 'node:test';
import assert from 'node:assert/strict';
import {frameNumberFromName,assignFiles,batchProblems} from '../app/shared/batch-upload.ts';

const frames=[{key:'a',label:'Opening Frame'},{key:'b',label:'Keyframe 0.75s'},{key:'c',label:'Keyframe 1.50s'}];
const png=name=>({name,type:'image/png',size:1000});

test('a number in the file name picks the frame, in any spelling',()=>{
  assert.equal(frameNumberFromName('IMAGE-2.png'),2);
  assert.equal(frameNumberFromName('image 3 - dusk.jpg'),3);
  assert.equal(frameNumberFromName('dusk.png'),null);
  const out=assignFiles([png('IMAGE-3.png'),png('IMAGE-1.png')],frames);
  assert.deepEqual(out.map(x=>x.frameKey),['c','a']);
  assert.deepEqual(out.map(x=>x.source),['name','name']);
});

test('files without a number fill the frames still free, in the order chosen',()=>{
  const out=assignFiles([png('IMAGE-2.png'),png('dusk.png'),png('night.png')],frames);
  assert.deepEqual(out.map(x=>x.frameKey),['b','a','c']);
  assert.deepEqual(out.map(x=>x.source),['name','order','order']);
  assert.deepEqual(batchProblems(out,frames),[]);
});

test('problems name the file: wrong type, too large, no frame left, duplicate frame',()=>{
  const files=[{name:'a.gif',type:'image/gif',size:10},{name:'big.png',type:'image/png',size:33*1024*1024},png('x1.png'),png('x2.png'),png('x3.png'),png('x4.png')];
  const problems=batchProblems(assignFiles(files,frames),frames);
  assert.ok(problems.some(p=>p.fileName==='a.gif'&&/PNG, JPEG or WebP/.test(p.message)));
  assert.ok(problems.some(p=>p.fileName==='big.png'&&/over 32 MB/.test(p.message)));
  assert.ok(problems.some(p=>p.fileName==='x4.png'&&/no frame left/.test(p.message)));
  const twice=batchProblems([{file:png('p.png'),frameKey:'a',source:'manual'},{file:png('q.png'),frameKey:'a',source:'manual'}],frames);
  assert.equal(twice.length,1);assert.equal(twice[0].fileName,'q.png');assert.match(twice[0].message,/Two images go to Opening Frame/);
});
