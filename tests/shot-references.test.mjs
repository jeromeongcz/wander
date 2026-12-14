import test from 'node:test';
import assert from 'node:assert/strict';
import {openingReference,shotReferences} from '../app/shared/shot-references.ts';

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
  assert.deepEqual(openingReference('a1',false,'IMAGE 1'),{id:'opening-frame',name:'Opening Frame',kind:'opening',ready:false,status:'Not approved',assetId:'a1',file:'Opening-Frame.png',prompt:'IMAGE 1'});
  assert.equal(openingReference('a1',true,'').ready,true);
});
