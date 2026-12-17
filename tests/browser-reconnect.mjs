import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app} from './helpers/app-fixtures.mjs';

// A phone's connection drops all the time. WanderHub has to come back by itself, without the page being refreshed.
async function open(t){
  const f=await app(t),port=new URL(f.url()).port,live=new Set(),net={down:false,stateFails:false};
  const proxy=http.createServer((req,res)=>{
    if(net.down||net.stateFails&&req.url.split('?')[0]==='/api/state'){res.writeHead(502);return res.end('bad gateway');}
    const headers={...req.headers,host:'127.0.0.1:'+port};delete headers.origin;
    const up=http.request({host:'127.0.0.1',port,path:req.url,method:req.method,headers},r=>{res.writeHead(r.statusCode,r.headers);r.pipe(res);});
    up.on('error',()=>res.destroy());live.add(res);
    res.on('close',()=>{live.delete(res);up.destroy();});req.pipe(up);
  });
  await new Promise(resolve=>proxy.listen(0,'127.0.0.1',resolve));
  t.after(()=>{proxy.closeAllConnections();proxy.close();});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
  t.after(()=>browser.close());
  const page=await browser.newPage();
  const message=page.getByText('Local server unavailable. Reconnecting…');
  await page.goto('http://127.0.0.1:'+proxy.address().port);
  await page.getByText(/workspace connected/i).first().waitFor({state:'attached'});
  await message.waitFor({state:'hidden'});
  return {page,message,net,cut:()=>{for(const res of live)res.destroy();}};
}

test('WanderHub reconnects by itself after the connection was answered with an error',async t=>{
  const {page,message,net,cut}=await open(t);
  net.down=true;cut();
  await message.waitFor({timeout:15000});
  await page.waitForTimeout(6000);
  assert.ok(await message.isVisible(),'it says so for as long as the server cannot be reached');
  net.down=false;
  await message.waitFor({state:'hidden',timeout:15000});
});

test('a workspace that failed to load is asked for again, with the live connection still open',async t=>{
  const {page,message,net}=await open(t);
  net.stateFails=true;
  await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  await message.waitFor({timeout:15000});
  net.stateFails=false;
  await message.waitFor({state:'hidden',timeout:15000});
});
