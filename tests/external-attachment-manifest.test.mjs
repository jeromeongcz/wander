import assert from 'node:assert/strict';
import test from 'node:test';
import {buildExternalAttachmentManifest} from '../app/server/sequence/attachment-manifest.mjs';

test('manifest returns only selected, available, current approved library versions with stable labels and filenames',()=>{
  const rows=[
    {id:'char-version-123456789',asset_id:'asset123456789',title:'Traveler portrait',role:'Character',approved:123,mime:'image/png'},
    {id:'pending',asset_id:'pending-asset',title:'Draft',role:'Character',approved:null,mime:'image/jpeg'},
    {id:'old',asset_id:'old-asset',title:'Old identity',role:'Character',approved:123,mime:'image/jpeg'},
    {id:'broken',asset_id:null,title:'Missing file',role:'Object',approved:123,mime:null},
  ];
  const result=buildExternalAttachmentManifest({keys:['char-version-123456789','pending','old','broken','missing'],rows,
    identities:[{name:'Traveler',referenceIds:['char-version-123456789']}],isStale:id=>id==='old'});
  assert.deepEqual(result.attachments,[{
    assetId:'asset123456789',versionId:'char-version-123456789',filename:'wanderhub-traveler-portrait-asset123.png',
    label:'Traveler',subject:'Traveler',role:'character identity',approvalStatus:'approved',
    purpose:'Preserve Traveler’s identity and approved appearance. Do not copy the reference image’s pose or studio background.',
    title:'Traveler portrait',entryId:'char-version-123456789',available:true,
  }]);
  assert.equal(result.warnings[0].code,'reference-not-current-approved');
  assert.match(result.warnings[0].message,/4 selected references were/);
});

test('the same selected and approved versions always produce the same manifest',()=>{
  const input={keys:['style'],rows:[{id:'style',asset_id:'12345678-asset',title:'Project style',role:'Reference sheet',approved:1,mime:'image/webp'}]};
  assert.deepEqual(buildExternalAttachmentManifest(input),buildExternalAttachmentManifest(input));
});
