import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {builtInWorlds,cleanWorld} from '../app/shared/worlds/world.mjs';
import {createWorlds} from '../app/server/worlds/library.mjs';

test('a world keeps only known things in known places',()=>{
  const w=cleanWorld({name:' A ',time:'noon',items:[{type:'house',x:999,z:'2',wall:'red',inside:'kitchen',run:'x'},{type:'script',x:0,z:0}]});
  assert.deepEqual(w,{name:'A',time:'night',items:[{type:'house',x:200,z:0,wall:'#c8a86a',inside:'kitchen'}]});
});
test('a built-in world is copied, and only the copy can be renamed or deleted',()=>{
  const db=new DatabaseSync(':memory:'),q=sql=>db.prepare(sql);
  const worlds=createWorlds({store:{exec:s=>db.exec(s),run:(s,...a)=>q(s).run(...a),get:(s,...a)=>q(s).get(...a),all:(s,...a)=>q(s).all(...a)}}),built=builtInWorlds[0];
  assert.throws(()=>worlds.remove(built.id),/cannot be changed/);
  const copy=worlds.copy(built.id);
  assert.equal(worlds.list().length,builtInWorlds.length+1);assert.equal(copy.world.items.length,built.world.items.length);
  assert.equal(worlds.rename(copy.id,'Our street').world.name,'Our street');
  assert.throws(()=>worlds.rename(copy.id,' '),/name/);
  worlds.remove(copy.id);assert.equal(worlds.list().length,builtInWorlds.length);
});
test('a new town holds only the chosen buildings and vehicles that exist',()=>{
  const db=new DatabaseSync(':memory:'),q=sql=>db.prepare(sql);
  db.exec("CREATE TABLE stick_library (kind TEXT, name TEXT, data TEXT, created INTEGER); INSERT INTO stick_library VALUES ('location','Harap ng simbahan','{\"views\":[{\"items\":[{\"name\":\"Front of the church\"},{\"name\":\"Sky\"}]}]}',1), ('location','Kusina','{}',1)");
  const worlds=createWorlds({store:{exec:s=>db.exec(s),run:(s,...a)=>q(s).run(...a),get:(s,...a)=>q(s).get(...a),all:(s,...a)=>q(s).all(...a)}});
  assert.deepEqual(worlds.choices().places,[{name:'Harap ng simbahan',label:'Church'}]);
  const made=worlds.create({name:'Mine',time:'morning',places:['Harap ng simbahan','Kusina'],vehicles:['jeepney','rocket']});
  assert.deepEqual(made.world.items.filter(i=>i.type==='place').map(i=>i.name),['Harap ng simbahan']);
  assert.deepEqual([...new Set(made.world.items.filter(i=>i.type==='vehicle').map(i=>i.kind))],['jeepney']);
  assert.deepEqual(worlds.designs(made.id)['Harap ng simbahan'].items,[{name:'Front of the church'}]);
  assert.throws(()=>worlds.create({name:' '}),/name/);
});

test('a world in a saved story cannot be deleted until the story chooses another world',t=>{
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());
  const q=sql=>db.prepare(sql),store={exec:s=>db.exec(s),run:(s,...a)=>q(s).run(...a),get:(s,...a)=>q(s).get(...a),all:(s,...a)=>q(s).all(...a)};
  const worlds=createWorlds({store}),copy=worlds.copy(builtInWorlds[0].id);
  db.exec("CREATE TABLE creative_plans (project_id TEXT, config TEXT); CREATE TABLE projects (id TEXT, title TEXT); INSERT INTO projects VALUES ('story','Our story')");
  store.run('INSERT INTO creative_plans VALUES (?,?)','story',JSON.stringify({town:copy.id}));
  assert.throws(()=>worlds.remove(copy.id),e=>e.status===409&&/world is used by/.test(e.message));
  assert.ok(worlds.list().some(w=>w.id===copy.id));
  store.run('UPDATE creative_plans SET config=?','{}');
  assert.deepEqual(worlds.remove(copy.id),{removed:true});
});
