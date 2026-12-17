import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {app} from './helpers/app-fixtures.mjs';

async function finished(f,id){for(let i=0;i<300;i++){const j=(await f.get('/transfers/history')).body.find(x=>x.job_id===id);if(j&&j.state!=='running'){assert.equal(j.state,'completed',j.detail);return j;}await new Promise(r=>setTimeout(r,100));}throw Error('timeout');}
async function exported(f,body){const made=await f.post('/transfers/export',{browser:{},...body});await finished(f,made.body.jobId);return {id:made.body.jobId,file:join(f.dir,'transfers',made.body.jobId+'.wanderhub')};}
async function open(t,f){
 const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:900}});await page.goto(f.url());return page;
}
async function settings(page){
 await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Settings',exact:true}).click();
 await page.getByRole('button',{name:'Import & Export',exact:true}).click();
}

test('an import keeps waiting through dropped connections and reports that it worked',async t=>{
 const a=await app(t),b=await app(t);
 await a.post('/projects',{title:'Mountain village',kind:'Folklore',format:'16:9'});
 const {file}=await exported(a,{kind:'projects',selection:'all'});
 const page=await open(t,b);await settings(page);
 await page.getByRole('button',{name:'Import Projects',exact:true}).click();
 await page.locator('.ie-file input').setInputFiles(file);
 await page.getByRole('checkbox',{name:'Mountain village'}).check();
 await page.getByRole('button',{name:'Review Import',exact:true}).click();
 const confirm=page.getByRole('button',{name:'Confirm Import',exact:true});await confirm.waitFor();
 let dropped=0;
 await page.route('**/api/transfers/history',route=>dropped<2?(dropped++,route.abort('internetdisconnected')):route.continue());
 await confirm.click();
 await page.locator('.ie-status').filter({hasText:'Content imported.'}).waitFor({timeout:30000});
 assert.equal(dropped,2);
 assert.equal(await page.locator('.ie-error').count(),0);
 assert.deepEqual((await b.state()).projects.map(p=>p.title),['Mountain village']);
});

test('an open app says it needs a restart as soon as a restore finishes',async t=>{
 const a=await app(t),b=await app(t);
 const {file}=await exported(a,{kind:'workspace',selection:'all'});
 const page=await open(t,b);
 const banner=page.getByRole('alert').filter({hasText:'Restart WanderHub to finish the restore.'});
 assert.equal(await banner.count(),0);
 const up=await fetch(b.url()+'/api/transfers/upload',{method:'POST',headers:{'x-wanderer':'1'},body:await readFile(file)}),{jobId}=await up.json();
 assert.equal(up.status,202);
 await b.post('/transfers/import',{kind:'workspace',selection:'all',confirmReplace:true,uploadId:jobId});
 await banner.waitFor({timeout:20000});
});

test('Settings lists saved backups and deletes one only after confirming, at phone width',async t=>{
 const f=await app(t);
 await f.post('/projects',{title:'Mountain village',kind:'Folklore',format:'16:9'});
 const {file}=await exported(f,{kind:'workspace',selection:'all'});
 const page=await open(t,f);await settings(page);
 const list=page.locator('.ie-saved');await list.locator('summary').filter({hasText:'Saved backups and exports'}).click();
 const row=list.locator('article');
 assert.match(await row.innerText(),/Complete backup/);
 assert.equal(await row.getByRole('link',{name:'Download'}).count(),1);
 await row.getByRole('button',{name:'Delete',exact:true}).click();
 assert.equal(existsSync(file),true);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await row.getByRole('button',{name:'Delete for good',exact:true}).click();
 await list.waitFor({state:'detached'});
 assert.equal(existsSync(file),false);
});
