import test from 'node:test';
import assert from 'node:assert/strict';
import {openingReference,shotReferences,unlistedCast} from '../app/shared/shot-references.ts';

const row=(id,kind,name,extra={})=>({id,kind,name,chosen_asset_id:'asset-'+id,referenceStatus:'approved',...extra});
const saved=[row('lane','background','Village Lane'),row('ren','character','Sato Ren'),row('lantern','object','Shrine Lantern'),row('other','character','Headman')];

test('a shot lists the references for its own cast, in cast order',()=>{
  const list=shotReferences([{kind:'character',name:'Sato Ren'},{kind:'object',name:'shrine lantern '},{kind:'background',name:'Village Lane'}],saved);
  assert.deepEqual(list.map(item=>[item.name,item.kind,item.ready,item.assetId]),[['Sato Ren','character',true,'asset-ren'],['Shrine Lantern','object',true,'asset-lantern'],['Village Lane','background',true,'asset-lane']]);
});

test('an unapproved, outdated or missing picture is listed but not ready; an unknown member is left out',()=>{
  assert.equal(shotReferences([{kind:'character',name:'Sato Ren'}],[row('ren','character','Sato Ren',{chosenMime:'image/jpeg'})])[0].file,'Sato-Ren.jpg');
  const rows=[row('a','character','A',{referenceStatus:'review'}),row('b','object','B',{referenceStale:true}),row('c','object','C',{chosen_asset_id:null,referenceStatus:'missing'})];
  const list=shotReferences([{kind:'character',name:'A'},{kind:'object',name:'B'},{kind:'object',name:'C'},{kind:'object',name:'Nothing'}],rows);
  assert.deepEqual(list.map(item=>[item.name,item.ready,item.status]),[['A',false,'Needs review'],['B',false,'Outdated'],['C',false,'Missing']]);
});

test('the opening picture is a PNG reference, ready only once approved',()=>{
  assert.deepEqual(openingReference('a1',false,'IMAGE 1'),{id:'opening-frame',name:'Opening Frame',kind:'opening',ready:false,status:'Not approved',assetId:'a1',file:'Opening-Frame.png',prompt:'IMAGE 1',need:'none'});
  assert.equal(openingReference('a1',true,'').ready,true);
});

test('each reference is attached, generated or asked for, and shared identities appear once',()=>{
  const cast=[{kind:'character',name:'A'},{kind:'character',name:'B'},{kind:'object',name:'C'},{kind:'object',name:'D'},{kind:'character',name:'Twin'},{kind:'object',name:'Nothing'}];
  const rows=[row('a','character','A',{chosenMime:'image/jpeg'}),row('b','character','B',{referenceStatus:'review',chosenMime:'image/jpeg'}),
    row('c','object','C',{chosenMime:null}),row('d','object','D',{chosen_asset_id:null,referenceStatus:'failed'}),
    row('t','character','Twin',{chosen_asset_id:null,identity_source:'a'})];
  const list=shotReferences(cast,rows);
  assert.deepEqual(list.map(item=>[item.id,item.need,item.file]),[['a','attach','A.jpg'],['b','generate','B.png'],['c','request','C.png'],['d','generate','D.png']]);
  assert.deepEqual(unlistedCast(cast,rows),['Nothing']);
});
