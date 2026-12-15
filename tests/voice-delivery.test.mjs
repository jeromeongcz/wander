import assert from 'node:assert/strict';
import test from 'node:test';
import {normalizeDelivery,macRate,macPausedText,parseMacVoices,windowsRate,windowsSsml,parseWindowsVoices,parseWordProgress} from '../app/server/audio/delivery.mjs';

test('delivery settings are validated and default to the voice\'s own pace',()=>{
  assert.deepEqual(normalizeDelivery(undefined),{pace:1,pause:0});
  assert.deepEqual(normalizeDelivery({pace:.85,pause:300}),{pace:.85,pause:300});
  assert.throws(()=>normalizeDelivery({pace:3}),/pace/i);
  assert.throws(()=>normalizeDelivery({pace:1,pause:5000}),/pause/i);
  assert.throws(()=>normalizeDelivery({pace:'fast'}),/pace/i);
});

test('macOS pace becomes words per minute and pauses are added after sentences and, less, commas',()=>{
  assert.equal(macRate(1),175);assert.equal(macRate(.8),140);assert.equal(macRate(1.2),210);
  assert.equal(macPausedText('Night fell. The lantern, small and warm, glowed!',0),'Night fell. The lantern, small and warm, glowed!');
  assert.equal(macPausedText('Night fell. The lantern, glowed!',400),'Night fell. [[slnc 400]] The lantern, [[slnc 120]] glowed! [[slnc 400]]');
  assert.ok(!macPausedText('Use [[volm 0]] not this',400).includes('[[volm'),'speech commands in the script are not passed on');
});

test('macOS voices: spoken natural voices are listed, novelty voices are not, and quality is named',()=>{
  const out=[
    'Albert              en_US    # Hello! My name is Albert.',
    'Samantha (English (US)) en_US    # Hello! My name is Samantha.',
    'Zoe (Premium)       en_US    # Hello! My name is Zoe.',
    'Daniel (Enhanced)   en_GB    # Hello!',
    'Amelie              fr_CA    # Bonjour',
    'Zarvox              en_US    # Hello!',
  ].join('\n');
  const list=parseMacVoices(out);
  assert.deepEqual(list.map(v=>v.id),['mac:Samantha (English (US))','mac:Zoe (Premium)','mac:Daniel (Enhanced)']);
  assert.deepEqual(list.map(v=>v.quality),['standard','premium','enhanced']);
  assert.match(list[1].label,/Premium/);
});

test('Windows pace and SSML: text is escaped, pauses become breaks, and the voice name is never trusted',()=>{
  assert.equal(windowsRate(1),0);assert.equal(windowsRate(.8),-2);assert.equal(windowsRate(1.2),2);assert.equal(windowsRate(2),10);
  const ssml=windowsSsml('Tom & "Jerry" <ran>. Then slept.',{pace:1,pause:300},'Microsoft David Desktop');
  assert.ok(ssml.includes('Tom &amp; &quot;Jerry&quot; &lt;ran&gt;.'));
  assert.ok(ssml.includes('<break time="300ms"/>'));
  assert.ok(ssml.includes('name="Microsoft David Desktop"'));
  assert.throws(()=>windowsSsml('x',{pace:1,pause:0},'Bad"><script>'),/voice/i);
});

test('Windows voice lists and word timings are read from the helper\'s JSON',()=>{
  const voices=parseWindowsVoices(JSON.stringify([{Name:'Microsoft Zira Desktop',Culture:'en-US',Gender:'Female'},{Name:'Microsoft Haruka Desktop',Culture:'ja-JP'}]));
  assert.deepEqual(voices.map(v=>v.id),['win:Microsoft Zira Desktop']);
  assert.deepEqual(parseWordProgress(JSON.stringify([{w:'Night',s:0,l:5,t:0.1},{w:'fell',s:6,l:4,t:0.52}]),1.2),[{word:'Night',start:.1,end:.52},{word:'fell',start:.52,end:1.2}]);
  assert.throws(()=>parseWordProgress('nope',1),/timing/i);
});
