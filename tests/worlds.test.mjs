import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {builtInWorlds,cleanWorld} from '../app/shared/worlds/world.mjs';
import {createWorlds} from '../app/server/worlds/library.mjs';

test('a world keeps only known things in known places',()=>{
  const w=cleanWorld({name:' A ',time:'noon',items:[{type:'house',x:999,z:'2',wall:'red',inside:'kitchen',run:'x'},{type:'script',x:0,z:0}]});
  assert.deepEqual(w,{name:'A',time:'night',items:[{type:'house',x:40,z:0,wall:'#c8a86a',inside:'kitchen'}]});
});
test('a built-in world is copied, and only the copy can be renamed or deleted',()=>{
  const db=new DatabaseSync(':memory:'),q=sql=>db.prepare(sql);
  const worlds=createWorlds({store:{exec:s=>db.exec(s),run:(s,...a)=>q(s).run(...a),get:(s,...a)=>q(s).get(...a),all:(s,...a)=>q(s).all(...a)}}),built=builtInWorlds[0];
  assert.throws(()=>worlds.remove(built.id),/cannot be changed/);
  const copy=worlds.copy(built.id);
  assert.equal(worlds.list().length,2);assert.equal(copy.world.items.length,built.world.items.length);
  assert.equal(worlds.rename(copy.id,'Our street').world.name,'Our street');
  assert.throws(()=>worlds.rename(copy.id,' '),/name/);
  worlds.remove(copy.id);assert.equal(worlds.list().length,1);
});
