import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(new URL('../'+path, import.meta.url), 'utf8');
const panel = read('app/client/scene-production/sam2-models-panel.tsx');
const editor = read('app/client/scene-production/motion-effects-panel.tsx');
const settings = read('app/client/production-settings.tsx');

test('runtime management is mounted in settings only', () => {
  assert.match(settings, /<Sam2ModelsPanel\/>/);
  assert.doesNotMatch(editor, /Sam2ModelsPanel/);
  assert.match(editor, /<Sam2SubjectMaskPanel/);
});
test('installed runtimes offer verification without a reinstall action', () => {
  assert.match(panel, /!installing&&!runtimeInstalled&&<button/);
  assert.match(panel, /Verify SAM 2 Runtime/);
  assert.doesNotMatch(panel, /Review runtime reinstall/);
});
test('subject workflows expose image, keyframe and video actions', () => {
  assert.match(panel, /Track across saved keyframes/);
  assert.match(panel, /Track subject across selected keyframes/);
  assert.match(panel, /Track through approved video/);
  assert.match(panel, /Track subject through uploaded video/);
});

test('subject workflow offers guided selection, reversible points and mask inspection', () => {
  const inspector = read('app/client/scene-production/sam2-mask-preview.tsx');
  assert.match(editor, /Shot to target/);
  assert.match(editor, /Target a character or object/);
  assert.match(panel, /Undo point/);
  assert.match(panel, /Clear points/);
  assert.match(panel, /Sam2MaskPreview mask=\{mask\}/);
  assert.match(inspector, /maskImage/);
  assert.match(inspector, /sourceVideoId/);
  assert.match(inspector, /aria-pressed/);
});

test('approved masks have a separate confirmed deletion action', () => {
  assert.match(panel, /Delete approved mask/);
  assert.match(panel, /delete-approved/);
  assert.match(panel, /confirmGroup:true/);
});
