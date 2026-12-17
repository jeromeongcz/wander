import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdir,writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {app} from './helpers/app-fixtures.mjs';

test('Settings lists a safety copy and deletes it only after confirming, at phone width',async t=>{
 const f=await app(t),id='11111111-1111-4111-8111-111111111111',path=join(f.dir,'transfers','safety-'+id);
 await mkdir(join(path,'media'),{recursive:true});await writeFile(join(path,'media','one'),Buffer.alloc(2_000_000));
 const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:900}});await page.goto(f.url());
 await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Settings',exact:true}).click();await page.getByRole('button',{name:'Import & Export',exact:true}).click();
 const list=page.locator('.ie-safety');await list.locator('summary').filter({hasText:'Safety copies · 2 MB'}).click();
 await list.getByRole('button',{name:'Delete',exact:true}).click();
 assert.equal(existsSync(path),true);
 await list.getByRole('button',{name:'Delete for good',exact:true}).click();
 await list.waitFor({state:'detached'});
 assert.equal(existsSync(path),false);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
});

test('a workspace locked for recovery says so as soon as the app opens',async t=>{
 const f=await app(t),id='22222222-2222-4222-8222-222222222222';
 await f.stop();await mkdir(join(f.dir,'transfers'),{recursive:true});
 await writeFile(join(f.dir,'transfers','journal-'+id+'.json'),JSON.stringify({jobId:id,created:[],replaced:['media/keep-me']}));
 await f.restart();
 const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:900}});await page.goto(f.url());
 const banner=page.getByRole('alert').filter({hasText:'Your workspace is locked.'});await banner.waitFor();
 assert.match(await banner.innerText(),/Free up some disk space .* then restart WanderHub/);
});
