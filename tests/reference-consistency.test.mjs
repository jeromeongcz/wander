import test from 'node:test';
import assert from 'node:assert/strict';
import {selectShotReference} from '../app/shared/image-generation-v2.ts';

// Continuity source selection: an explicit framing or focus choice wins over
// the default score; a disabled or unavailable identity is never selected.

test('the focus target wins over the default score, and a disabled identity is never selected', () => {
  const candidates = [
    {id:'a',name:'Kael',kind:'character',enabled:true,available:true},
    {id:'b',name:'Temple',kind:'object',enabled:true,available:true},
    {id:'c',name:'Lantern',kind:'object',enabled:false,available:true},
  ];
  assert.equal(selectShotReference(candidates,'Kael in a portrait','object').selectedId, 'b');
  assert.equal(selectShotReference(candidates,'Kael in a close-up','object').selectedId, 'b');
  assert.equal(selectShotReference(candidates,'Lantern in a close-up','object').selectedId, 'b');
});
