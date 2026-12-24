// Runs the app's own page in a hidden browser, so shots can be checked and drawn on this computer while nobody has the app open.
import {existsSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import puppeteer from 'puppeteer-core';
import {CreativeError} from './creative/providers.mjs';
import {operation} from './export/native.mjs';

const cli=join(resolve(dirname(fileURLToPath(import.meta.url)),'../..'),'node_modules','hyperframes','dist','cli.js');
let known='';
/** The same browser exports are rendered with. */
async function browserPath(){
  const chosen=process.env.HYPERFRAMES_BROWSER_PATH;if(chosen&&existsSync(chosen))return chosen;
  if(!known||!existsSync(known))known=(await operation(process.execPath,[cli,'browser','path'],{timeout:120_000})).split(/\r?\n/).map(l=>l.trim()).findLast(l=>l&&existsSync(l))??'';
  if(!known)throw new CreativeError(422,'The browser used for exports was not found on this computer.','render');
  return known;
}
export function createPageChecker({address}){
  /** Calls `work(ask)` with the page open; `ask(name,argument)` runs one of its jobs. */
  return async function withPage(signal,work){
    const browser=await puppeteer.launch({executablePath:await browserPath(),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--mute-audio'],defaultViewport:{width:800,height:800}});
    const stop=()=>void browser.close().catch(()=>{});signal.addEventListener('abort',stop,{once:true});
    try{
      signal.throwIfAborted();const page=await browser.newPage();page.setDefaultTimeout(60_000);
      await page.goto(address()+'/#autocheck',{waitUntil:'domcontentloaded'});await page.waitForFunction('!!window.wanderCheck');
      return await work((name,argument)=>{signal.throwIfAborted();return page.evaluate((job,value)=>window.wanderCheck[job](value),name,argument);});
    }finally{signal.removeEventListener('abort',stop);await browser.close().catch(()=>{});}
  };
}
