import test from 'node:test';
import assert from 'node:assert/strict';
import { voiceLicenseSummary } from '../app/client/voice-license.ts';

test('summarizes upstream license metadata without treating acceptance as commercial permission', () => {
  const result=voiceLicenseSummary({license:'apache-2.0',review_status:'unreviewed',commercial_inference:'unknown',blockers:['terms_unverified'],source_url:'https://example.com/license'}, {required:false,accepted:true});
  assert.equal(result.name,'Apache 2.0');
  assert.equal(result.commercial,'Unverified');
  assert.equal(result.review,'Unreviewed');
  assert.equal(result.acceptance,'Not required by VoiceStudio');
  assert.deepEqual(result.blockers,['Terms unverified']);
  assert.equal(result.sourceUrl,'https://example.com/license');
});
test('handles missing or unsafe metadata', () => {
  assert.equal(voiceLicenseSummary(null).name,'Unknown');
  assert.equal(voiceLicenseSummary('MIT').name,'MIT');
  assert.equal(voiceLicenseSummary({source_url:'javascript:alert(1)'}).sourceUrl,null);
  assert.equal(voiceLicenseSummary({commercial_use:false}).commercial,'Reported restricted');
});
