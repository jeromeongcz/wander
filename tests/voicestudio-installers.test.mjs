import test from 'node:test';
import assert from 'node:assert/strict';
import { voiceStudioInstaller } from '../app/server/engine-management/voicestudio-installers.mjs';

test('official installer links are pinned to supported host architectures', () => {
  for (const [platform, arch] of [['win32','x64'],['win32','arm64'],['darwin','arm64'],['darwin','x64'],['linux','x64']]) {
    const installer = voiceStudioInstaller(platform, arch);
    assert.equal(installer.version, '0.6.1');
    assert.equal(installer.url, 'https://github.com/debpalash/VoiceStudio/releases/download/v0.6.1/' + installer.filename);
    assert.match(installer.sha256, /^[0-9a-f]{64}$/);
    assert.ok(installer.bytes > 0);
  }
  assert.equal(voiceStudioInstaller('win32','x64').signed, false);
  assert.equal(voiceStudioInstaller('darwin','arm64').signed, true);
  assert.equal(voiceStudioInstaller('linux','arm64'), null);
});
