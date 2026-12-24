import test from 'node:test';
import assert from 'node:assert/strict';
import { validateInserts, expand, readingSeconds, readability, checkLayout, fitInserts } from '../app/shared/stick/inserts.mjs';
import { chatApps } from '../app/shared/stick/chat-apps.mjs';
import { stageSchema } from '../app/shared/stick/stage.mjs';

const phone = more => ({ preset: 'phone', presentation: 'fullFrame', purpose: 'reveals unsent texts', start: 0, duration: 6, layout: 'message', title: 'Mula kay Nanay',
  messages: [{ from: 'me', text: 'Miss na kita, anak.', note: 'Hindi naipadala' }], ...more });
const texts = o => expand(o, false).items.filter(x => x.kind === 'text').map(x => x.text);

test('a phone message can say that it was never sent, and the line is kept and drawn', () => {
  const [o] = validateInserts([phone()], { seconds: 6 });
  assert.equal(o.messages[0].note, 'Hindi naipadala');
  assert.ok(texts(o).includes('Mula kay Nanay') && texts(o).includes('Hindi naipadala'));
  assert.equal(readingSeconds(o), readingSeconds(phone({ messages: [{ from: 'me', text: 'Miss na kita, anak.' }] })), 'the small line needs no extra reading time');
});

test('messages without a line are saved and drawn as before', () => {
  const plain = phone({ messages: [{ from: 'me', text: 'a' }, { from: 'them', text: 'b' }] });
  assert.deepEqual(validateInserts([plain], { seconds: 6 })[0].messages, plain.messages);
  const ys = o => expand(o, false).items.filter(x => x.kind === 'rect').map(x => x.y);
  assert.ok(ys(phone({ messages: [{ from: 'me', text: 'a', note: 'n' }, { from: 'them', text: 'b' }] })).at(-1) > ys(plain).at(-1), 'the next message moves down for the line');
});

test('the editor warns when nobody is named, and the plan may give the line', () => {
  assert.ok(readability(phone({ title: undefined }), 390, 693).warnings.some(w => /whose messages/.test(w)));
  assert.ok(!readability(phone(), 390, 693).warnings.some(w => /whose messages/.test(w)));
  assert.match(JSON.stringify(stageSchema), /"from":.{0,80}"text":.{0,80}"note"/);
});

test('every messaging app is drawn its own way, readable in a tall and a wide video', () => {
  const chat = { messages: [{ from: 'them', text: 'Anak, kumain ka na ba?', note: '8:14 PM' }, { from: 'me', text: 'Mamaya na, Nay.', note: 'Seen' }] }, seen = new Set();
  for (const app of chatApps) {
    const [o] = validateInserts([phone({ ...chat, app })], { seconds: 6 });
    assert.equal(o.app, app);
    seen.add(JSON.stringify(expand(o, false).items));
    for (const wide of [true, false]) assert.deepEqual(checkLayout(o, wide).problems, [], app);
    for (const [w, h] of [[390, 219], [390, 693]]) assert.deepEqual(readability(o, w, h).problems, [], app);
  }
  assert.equal(seen.size, chatApps.length);
  assert.throws(() => validateInserts([phone({ app: 'pager' })], { seconds: 6 }), /unknown messaging app/);
});

test('a planned chat with no app named is a text message; a saved one from before keeps its look', () => {
  assert.equal(fitInserts([phone({ app: null })], { seconds: 6 })[0].app, 'text');
  assert.equal(fitInserts([phone({ app: 'messenger' })], { seconds: 6 })[0].app, 'messenger');
  assert.equal(validateInserts([phone()], { seconds: 6 })[0].app, undefined);
  assert.equal(fitInserts([phone({ layout: 'call', messages: undefined })], { seconds: 6 })[0].app, undefined);
});

test('three unsent texts fit on the screen, each bubble as tall as its words; long words and too many messages are handled', () => {
  const unsent = phone({ app: 'text', messages: ['Anak, kumain ka na ba?', 'Miss na kita, anak.', 'Huwag na. Baka makaistorbo ako.'].map(text => ({ from: 'me', text, note: 'Hindi naipadala' })) });
  assert.deepEqual(checkLayout(unsent, false).problems, []);
  assert.ok(Math.max(...expand(unsent, false).items.filter(x => x.kind === 'text').map(x => x.y)) < 106);
  assert.ok(texts(phone({ app: 'text', messages: [{ from: 'them', text: 'https://example.com/' + 'a'.repeat(80) }] })).length > 3);
  const many = fitInserts([phone({ app: 'whatsapp', duration: 12, messages: Array.from({ length: 8 }, () => ({ from: 'them', text: 'This is a rather long message that takes up space', note: '8:14 PM' })) })], { seconds: 12 })[0];
  assert.ok(many.messages.length > 0 && many.messages.length < 8);
});
