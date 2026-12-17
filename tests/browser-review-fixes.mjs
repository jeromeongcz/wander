import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { app, until } from './helpers/app-fixtures.mjs';
import { kinds } from '../app/shared/model.ts';
import { configDefault } from '../app/shared/creative.ts';

async function open(t, plans) {
  const f = await app(t), ids = {};
  const db = new DatabaseSync(join(f.dir, 'wanderer.sqlite'));
  for (const [title, config] of Object.entries(plans)) {
    ids[title] = (await f.post('/projects', { title, format: '16:9', kind: kinds[0] })).body.id;
    db.prepare('INSERT INTO creative_plans(project_id,config,draft,version) VALUES (?,?,null,1)').run(ids[title], config);
  }
  db.close();
  const browser = await chromium.launch({ executablePath: process.env.WANDERER_BROWSER, args: ['--no-sandbox'] });
  t.after(() => browser.close());
  const page = await browser.newPage(), seen = [];
  page.on('response', async r => {
    const url = new URL(r.url());
    if (url.pathname === '/api/state') seen.push({ project: url.searchParams.get('project'), body: await r.json().catch(() => null) });
  });
  return { f, ids, page, seen };
}
const good = JSON.stringify({ ...configDefault, details: { fields: { 'Production plan format': 'sequences' } } });

test('the studio asks for the open project\u2019s plan only, and again when another project is opened', async t => {
  const { f, ids, page, seen } = await open(t, { First: good, Second: good });
  await page.goto(f.url() + '/#project=' + ids.First);
  await page.locator('.creative-studio').waitFor();
  assert.ok(seen.length && seen.every(x => x.project === ids.First), 'every state request names the open project');
  assert.ok(seen.at(-1).body.creative[ids.Second].summary);
  await page.evaluate(id => { location.hash = 'project=' + id; }, ids.Second);
  await until(() => seen.find(x => x.project === ids.Second && x.body && !x.body.creative[ids.Second].summary), 'the second plan was never loaded', 10000);
  await page.locator('.creative-studio').waitFor();
});

test('a project whose plan cannot be read says so instead of opening an empty editor', async t => {
  const { f, ids, page } = await open(t, { Broken: '{ nope', Fine: good });
  await page.goto(f.url() + '/#project=' + ids.Broken);
  await page.getByRole('alert').filter({ hasText: 'creative plan could not be read' }).waitFor({ timeout: 10000 });
  assert.equal(await page.locator('.creative-studio').count(), 0);
  await page.evaluate(id => { location.hash = 'project=' + id; }, ids.Fine);
  await page.locator('.creative-studio').waitFor();
});

test('the delete dialog says that the file\u2019s Asset Library item goes with it', async t => {
  const { f, page } = await open(t, {});
  const project = (await f.post('/projects', { title: 'A', format: '16:9', kind: kinds[0] })).body.id;
  const scene = (await f.post(`/projects/${project}/scenes`, { title: 's' })).body.id;
  const bytes = Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), Buffer.alloc(64, 1)]);
  const asset = (await (await fetch(`${f.url()}/api/scenes/${scene}/import`, { method: 'POST', headers: { 'x-wanderer': '1', 'content-type': 'image/png', 'x-file-name': 'hero.png' }, body: bytes })).json()).id;
  await f.post(`/assets/${asset}/library`, { title: 'Hero', role: 'Character', license: 'mine', tags: [] });
  await page.goto(f.url());
  await page.getByRole('button', { name: 'Assets', exact: true }).first().click();
  await page.getByRole('button', { name: 'Delete Hero' }).click();
  await page.getByText('This also removes “Hero” from the Asset Library.').waitFor({ timeout: 8000 });
});

test('a corrupt current-schema draft shows the recovery notice and lets another project open',async t=>{
  const {f,ids,page}=await open(t,{Broken:good,Fine:good});
  const damaged=JSON.stringify({schemaVersion:2,title:'Damaged',characters:[],environments:[],scenes:5});
  const db=new DatabaseSync(join(f.dir,'wanderer.sqlite'));
  db.prepare('UPDATE creative_plans SET draft=? WHERE project_id=?').run(damaged,ids.Broken);db.close();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url()+'/#project='+ids.Broken);
  await page.getByRole('alert').filter({hasText:'creative plan could not be read'}).waitFor();
  assert.equal(await page.locator('.creative-studio').count(),0);
  await page.evaluate(id=>{location.hash='project='+id;},ids.Fine);
  await page.locator('.creative-studio').waitFor();assert.deepEqual(errors,[]);
  const verify=new DatabaseSync(join(f.dir,'wanderer.sqlite'));
  try{assert.equal(verify.prepare('SELECT draft FROM creative_plans WHERE project_id=?').get(ids.Broken).draft,damaged);}finally{verify.close();}
});

for(const brokenField of ['dialogue','sourceIds','incomplete-shot'])test(`missing ${brokenField} cannot crash the plan workspace`,async t=>{
  const {newScene}=await import('../app/shared/creative-v2.ts');
  const {f,ids,page}=await open(t,{Broken:good,Fine:good});
  const scene={title:'Scene',seconds:5,beat:'',narration:'',dialogue:[],characters:[],environment:'',shot:'',art:'',motion:'',transition:'Cut',audio:'',sourceIds:[],production:newScene(5)};
  if(brokenField==='incomplete-shot')scene.production.shots=[{id:'shot',title:'Shot',seconds:5}];else delete scene[brokenField];
  const damaged=JSON.stringify({schemaVersion:2,title:'Damaged',logline:'',storyArc:'',characters:[],environments:[],scenes:[scene]});
  const db=new DatabaseSync(join(f.dir,'wanderer.sqlite'));db.prepare('UPDATE creative_plans SET draft=? WHERE project_id=?').run(damaged,ids.Broken);db.close();
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto(f.url()+'/#project='+ids.Broken);
  await page.getByRole('alert').filter({hasText:'creative plan could not be read'}).waitFor();
  await page.evaluate(id=>{location.hash='project='+id;},ids.Fine);
  await page.locator('.creative-studio').waitFor();assert.deepEqual(errors,[]);
  const verify=new DatabaseSync(join(f.dir,'wanderer.sqlite'));try{assert.equal(verify.prepare('SELECT draft FROM creative_plans WHERE project_id=?').get(ids.Broken).draft,damaged);}finally{verify.close();}
});

for(const damagedField of ['sources','production-format'])test(`malformed saved ${damagedField} configuration shows recovery and permits healthy navigation`,async t=>{
  const {f,ids,page}=await open(t,{Broken:good,Fine:good});
  const config=JSON.parse(good);if(damagedField==='sources')config.sources=5;else config.details.fields['Production plan format']=5;
  const bytes=JSON.stringify(config),db=new DatabaseSync(join(f.dir,'wanderer.sqlite'));db.prepare('UPDATE creative_plans SET config=? WHERE project_id=?').run(bytes,ids.Broken);db.close();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url()+'/#project='+ids.Broken);
  await page.getByRole('alert').filter({hasText:'creative plan could not be read'}).waitFor();assert.equal(await page.locator('.creative-studio').count(),0);
  await page.evaluate(id=>{location.hash='project='+id;},ids.Fine);
  await page.locator('.creative-studio').waitFor();assert.deepEqual(errors,[]);
  const verify=new DatabaseSync(join(f.dir,'wanderer.sqlite'));try{assert.equal(verify.prepare('SELECT config FROM creative_plans WHERE project_id=?').get(ids.Broken).config,bytes);}finally{verify.close();}
});
