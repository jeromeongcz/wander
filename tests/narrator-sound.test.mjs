// One sound for the narrator in the whole video: copies of the recordings, same length, about as loud, made once.
import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {mkdtemp,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createNarratorSound,narratorSounds} from '../app/server/sequence/narrator-sound.mjs';

/** Two seconds of a voice-like tone. */
function wav(hz){const rate=24000,n=rate*2,b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);
  for(let i=0;i<n;i++)b.writeInt16LE(Math.round(4000*[1,2,3,5,8].reduce((s,h)=>s+Math.sin(2*Math.PI*hz*h*i/rate)/h,0)),44+i*2);return b;}
async function setup(t){
  const media=await mkdtemp(join(tmpdir(),'narrator-sound-')),db=new DatabaseSync(':memory:'),store={exec:q=>db.exec(q),get:(q,...a)=>db.prepare(q).get(...a),all:(q,...a)=>db.prepare(q).all(...a),run:(q,...a)=>db.prepare(q).run(...a),tx:f=>f()};
  t.after(async()=>{db.close();await rm(media,{recursive:true,force:true});});
  db.exec("CREATE TABLE projects(id TEXT PRIMARY KEY);INSERT INTO projects VALUES('p');CREATE TABLE assets(id TEXT PRIMARY KEY,scene_id TEXT,project_id TEXT,name TEXT,mime TEXT,bytes INTEGER,created INTEGER,owner TEXT)");
  for(const [id,hz] of [['n1',140],['n2',160],['d1',220]]){await writeFile(join(media,id),wav(hz));store.run("INSERT INTO assets VALUES(?,'s',NULL,?,'audio/wav',1,1,NULL)",id,id+'.wav');}
  const line=(kind,src)=>({kind,src,start:0,duration:2,offset:0,gain:1}),shots=[{id:'a',audio:[line('narration','n1'),line('dialogue','d1')]},{id:'b',audio:[line('narration','n2')]},{id:'c'}];
  return {media,store,shots,sound:createNarratorSound({store,media,err:(status,message)=>Object.assign(new Error(message),{status})})};
}
const samples=b=>{let at=12;while(b.toString('latin1',at,at+4)!=='data')at+=8+b.readUInt32LE(at+4);const n=Math.floor((b.length-at-8)/2),out=new Float64Array(n);for(let i=0;i<n;i++)out[i]=b.readInt16LE(at+8+i*2)/32768;return out;};
const rms=x=>Math.sqrt(x.reduce((s,v)=>s+v*v,0)/x.length);

test('the narrator changes and nobody else, in the same time, and the choice can be taken back',async t=>{
  const f=await setup(t),before=structuredClone(f.shots),plain=await readFile(join(f.media,'n1'));
  assert.equal(f.sound.apply('p',f.shots),f.shots);
  for(const {id} of narratorSounds){
    await f.sound.choose('p',f.shots,id);const now=f.sound.apply('p',f.shots);
    assert.notEqual(now[0].audio[0].src,'n1');assert.deepEqual(now[0].audio[1],f.shots[0].audio[1]);assert.notEqual(now[1].audio[0].src,'n2');
    assert.deepEqual({...now[0].audio[0],src:'n1'},f.shots[0].audio[0]);
    const x=samples(await readFile(join(f.media,now[0].audio[0].src)));
    assert.ok(x.length/48000>1.97&&x.length/48000<2.3,id+' lasts '+x.length/48000);assert.ok(Math.max(...x)<=.91&&rms(x)>.03,id+' '+rms(x));
  }
  assert.deepEqual(f.shots,before);assert.deepEqual(await readFile(join(f.media,'n1')),plain);
  await f.sound.choose('p',f.shots,null);assert.equal(f.sound.apply('p',f.shots),f.shots);
  await assert.rejects(f.sound.choose('p',f.shots,'robot'),/from the list/);
});
test('copies are made once, a sample reuses them, and a new recording is refused until it has one',async t=>{
  const f=await setup(t),{src}=await f.sound.sample(f.shots,'deep');
  assert.equal(f.sound.chosen('p'),null);assert.equal((await readdir(f.media)).length,4,'only the first line');
  await Promise.all([f.sound.choose('p',f.shots,'deep'),f.sound.prepare(f.shots,'deep')]);
  assert.equal(f.sound.apply('p',f.shots)[0].audio[0].src,src);assert.equal((await readdir(f.media)).length,5);
  const next=[{id:'a',audio:[{kind:'narration',src:'d1'}]}];assert.throws(()=>f.sound.apply('p',next),/not ready/);
  await f.sound.prepare(next,'deep');f.sound.apply('p',next);
  await rm(join(f.media,src));await f.sound.prepare(f.shots,'deep');assert.notEqual(f.sound.apply('p',f.shots)[0].audio[0].src,src,'a lost copy is made again');
  await rm(join(f.media,'n2'));await assert.rejects(f.sound.choose('p',f.shots,'warm'),/plain recordings are kept/);assert.equal(f.sound.chosen('p'),'deep');
  assert.ok((await readdir(f.media)).every(n=>!n.endsWith('.part')));
});
