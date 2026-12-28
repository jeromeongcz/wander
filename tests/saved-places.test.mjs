// Saved places are shown in Assets as homes with their views.
import assert from 'node:assert/strict';
import test from 'node:test';
import {savedPlaces} from '../app/shared/saved-places.ts';

test('rooms and the front of one home make one card, and other places keep their own',()=>{
  const place=name=>({kind:'location',name}),names=l=>l.map(i=>i.name);
  // Newest first, as the library lists them.
  const {homes,outdoors}=savedPlaces([place('Asul na bahay: Kusina'),place('Asul na bahay: Sala'),place('Harap ng asul na bahay'),{kind:'object',name:'Silya'},place('Kuwarto sa ospital'),place('Lumang bahay: Sala'),place('Harap ng bahay'),place('Kalye sa bayan')]);
  assert.deepEqual(homes.find(h=>h.name==='Asul na bahay').views.map(v=>[v.label,v.item.name]),[['Harap','Harap ng asul na bahay'],['Sala','Asul na bahay: Sala'],['Kusina','Asul na bahay: Kusina']]);
  assert.deepEqual(homes.map(h=>[h.name,h.views.length]).sort(),[['Asul na bahay',3],['Kuwarto sa ospital',1],['Lumang bahay',2]]);
  assert.deepEqual(names(outdoors),['Kalye sa bayan']);
  // A waiting shed at the road is no room of a house.
  assert.deepEqual(names(savedPlaces([place('Province waiting shed')]).outdoors),['Province waiting shed']);
  // With two homes to choose from, a front with no exact name stands on its own.
  assert.deepEqual(names(savedPlaces([place('Asul na bahay: Sala'),place('Lumang bahay: Sala'),place('Harap ng bahay')]).outdoors),['Harap ng bahay']);
});
