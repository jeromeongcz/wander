import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createStickLibrary} from '../app/server/stick/library.mjs';
import {designKey} from '../app/shared/stick/designs.mjs';

const box={type:'rect',color:'#335577',points:[-1,0,1,2],width:.1,glow:false};
const person=id=>({id,type:'human',head:[box],torso:[box]});
const project=(who,designs)=>({characters:[{name:who,description:'',identity:{id:who,fields:{}}}],environments:[{name:'Grove',identity:{id:'grove',fields:{}}}],props:[],scenes:[],...(designs?{stickDesigns:designs}:{})});
function setup(){
  const db=new DatabaseSync(':memory:');
  const store={run:(sql,...a)=>db.prepare(sql).run(...a),get:(sql,...a)=>db.prepare(sql).get(...a),all:(sql,...a)=>db.prepare(sql).all(...a),exec:sql=>db.exec(sql)};
  const first=person('mira');
  const drafts={one:project('mira',{characters:[first],models:[],effects:[{id:'effect-snow',kind:'snow',color:'#ff0000'}],approved:{mira:designKey(first)}}),two:project('theo')};
  const creative={read:id=>({version:1,draft:drafts[id]&&structuredClone(drafts[id])}),saveDraft:(id,body)=>{drafts[id]=body.draft;return {version:body.version+1}}};
  return {library:createStickLibrary({store,creative}),drafts};
}
test('a saved design can be used in a second project, where it needs approval',()=>{
  const {library,drafts}=setup();
  const item=library.save({projectId:'one',designId:'mira'});
  assert.deepEqual([item.kind,item.name],['character','mira']);
  assert.deepEqual(library.names(),[{id:item.id,kind:'character',name:'mira',created:item.created}],'the names come without the drawing');
  assert.deepEqual(library.read(item.id),item);assert.throws(()=>library.read('nobody'),/not found/);
  library.use(item.id,{projectId:'two',targetId:'theo',version:1});
  assert.equal(drafts.two.stickDesigns.characters[0].id,'theo');
  assert.equal(drafts.two.stickDesigns.approved.theo,undefined);
  drafts.two.stickDesigns.characters[0].skin='#000000';
  assert.notEqual(library.list()[0].design.skin,'#000000','editing the copy leaves the library item');
  library.remove(item.id);
  assert.equal(library.list().length,0);assert.equal(drafts.two.stickDesigns.characters.length,1,'deleting keeps projects');
});
test('effects are saved and used by their kind',()=>{
  const {library,drafts}=setup();
  const item=library.save({projectId:'one',designId:'effect-snow'});
  library.use(item.id,{projectId:'two',version:1});
  assert.equal(drafts.two.stickDesigns.effects[0].color,'#ff0000');
});

test('using a saved character replaces earlier appearance presets for that character only',()=>{
  const {library,drafts}=setup();
  drafts.two.stickDesigns={looks:{theo:7,other:8},hairs:{theo:9,other:10},heads:{theo:'round',other:'oval'}};
  const item=library.save({projectId:'one',designId:'mira'});
  library.use(item.id,{projectId:'two',targetId:'theo',version:1});
  const d=drafts.two.stickDesigns;
  assert.deepEqual([d.looks,d.hairs,d.heads],[{other:8},{other:10},{other:'oval'}]);
});
test('missing, mismatched and invalid requests are refused',()=>{
  const {library}=setup();
  assert.throws(()=>library.save({projectId:'one',designId:'nobody'}),/not found/);
  assert.throws(()=>library.save({projectId:'none',designId:'mira'}),/not found/);
  const item=library.save({projectId:'one',designId:'mira'});
  assert.throws(()=>library.use(item.id,{projectId:'two',targetId:'place-grove',version:1}),/character/);
  assert.throws(()=>library.use('nope',{projectId:'two',targetId:'theo',version:1}),/not found/);
});
