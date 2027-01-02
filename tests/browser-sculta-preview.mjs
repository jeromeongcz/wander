import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {chromium} from 'playwright-core';

test('static preview serves the real bundled Sculta objects and 3D viewer',{timeout:60000},async t=>{
  const socket=createServer();await new Promise(r=>socket.listen(0,'127.0.0.1',r));
  const port=socket.address().port;await new Promise(r=>socket.close(r));
  const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--config','vite.preview.config.ts','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
  t.after(()=>server.kill());
  const url='http://127.0.0.1:'+port;
  for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:850}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Assets'}).click();
  await page.getByRole('tablist',{name:'Artwork and media'}).getByRole('tab',{name:'Objects',exact:true}).click();
  const region=page.getByRole('region',{name:'Saved 3D objects'});
  await region.getByText('Lunch box · Sculta',{exact:true}).waitFor();
  const mug=region.getByRole('article').filter({hasText:'Mug · Sculta'});
  const href=await mug.getByRole('link',{name:'Download GLB'}).getAttribute('href');
  const magic=await page.evaluate(async href=>Array.from(new Uint8Array(await (await fetch(href)).arrayBuffer()).slice(0,4)),href);
  assert.deepEqual(magic,[103,108,84,70]);
  const loaded=page.waitForResponse(r=>r.url().includes('mug-')&&r.url().endsWith('.glb'));
  await mug.getByRole('button',{name:'View 3D'}).click();
  assert.equal((await loaded).status(),200);
  await mug.locator('canvas').waitFor();
  assert.deepEqual(errors,[]);
});
