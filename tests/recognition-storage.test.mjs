import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createStore } from '../app/server/store.mjs';
import { createWhisperModelManager } from '../app/server/audio/recognition/model-manager.mjs';
import { portableSetting } from '../app/server/transfers/records.mjs';

test('managed model paths stay local to the computer and are excluded from portable settings', () => {
  assert.equal(portableSetting('audio_production_settings',{key:'whisperModelStorageRoot',value:'D:\\private-models'}),false);
  assert.equal(portableSetting('audio_production_settings',{key:'whisperActiveModel',value:'whisper-small'}),true);
});

test('managed Whisper storage relocation copies, verifies, switches, and then removes only the source model', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'whisper-storage-'));
  const store = createStore(':memory:');
  t.after(async () => { store.close(); await rm(dir, { recursive: true, force: true }); });
  const bytes = Buffer.from('verified-model-fixture');
  const item = { id: 'whisper-fixture', name: 'Whisper fixture', file: 'ggml-fixture.bin', bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex'), revision: 'test-rev', source: 'https://huggingface.co/fixture', description: 'Fixture only', license: 'fixture', commercialEligibility: 'unknown', languages: {}, runtime: 'fixture', acceleration: 'unknown' };
  const manager = createWhisperModelManager({ store, dir, catalog: [item] });
  await mkdir(manager.root, { recursive: true });
  const source = join(manager.root, item.file);
  await writeFile(source, bytes);
  store.run(`INSERT INTO speech_recognition_installations(model_id,installed_version,actual_path,installed_bytes,integrity_status,installed_at,last_error,state,updated_at)
    VALUES (?,?,?,?, 'verified',?,NULL,'installed-unvalidated',?)`, item.id, item.revision, source, bytes.length, Date.now(), Date.now());
  const parent = join(dir, 'external-ssd'); await mkdir(parent);
  const destination = join(parent, 'whisper-models');
  const plan = await manager.storagePlan(destination);
  assert.equal(plan.files.length, 1);
  assert.equal(plan.bytes, bytes.length);
  const result = await manager.relocateStorage({ destination, planId: plan.planId, confirm: true });
  assert.equal(result.sourceCleanupComplete, true);
  assert.equal(await readFile(join(destination, item.file), 'utf8'), bytes.toString());
  await assert.rejects(readFile(source));
  assert.equal(store.get('SELECT actual_path FROM speech_recognition_installations WHERE model_id=?', item.id).actual_path, join(destination, item.file));
  assert.equal((await manager.status()).storage.root, destination);
  const active = store.get("SELECT value FROM audio_production_settings WHERE key='whisperActiveModel'");
  assert.equal(active, undefined, 'relocation does not select or change a model');
});

test('relocation refuses an occupied destination and leaves source files untouched', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'whisper-storage-conflict-'));
  const store = createStore(':memory:');
  t.after(async () => { store.close(); await rm(dir, { recursive: true, force: true }); });
  const bytes = Buffer.from('model');
  const item = { id: 'whisper-fixture', name: 'Whisper fixture', file: 'fixture.bin', bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex'), revision: 'test-rev', source: 'https://huggingface.co/fixture', description: 'Fixture only', license: 'fixture', commercialEligibility: 'unknown', languages: {}, runtime: 'fixture', acceleration: 'unknown' };
  const manager = createWhisperModelManager({ store, dir, catalog: [item] });
  await mkdir(manager.root, { recursive: true });
  const source = join(manager.root, item.file); await writeFile(source, bytes);
  store.run(`INSERT INTO speech_recognition_installations(model_id,installed_version,actual_path,installed_bytes,integrity_status,installed_at,last_error,state,updated_at)
    VALUES (?,?,?,?, 'verified',?,NULL,'installed-unvalidated',?)`, item.id, item.revision, source, bytes.length, Date.now(), Date.now());
  const parent = join(dir, 'external-ssd'); await mkdir(parent);
  const destination = join(parent, 'occupied'); await mkdir(destination); await writeFile(join(destination, 'keep.txt'), 'keep');
  await assert.rejects(manager.storagePlan(destination), /already exists/);
  assert.equal(await readFile(source, 'utf8'), bytes.toString());
  assert.equal(await readFile(join(destination, 'keep.txt'), 'utf8'), 'keep');
});
