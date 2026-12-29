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
/** Chrome draws with the graphics chip where there is one, several times faster than the processor. */
const drawing=['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--mute-audio'],onProcessor='--use-angle=swiftshader';
export function createPageChecker({address,launch=async args=>puppeteer.launch({executablePath:await browserPath(),args,defaultViewport:{width:800,height:800}})}){
  /** Calls `work(ask)` with the page open; `ask(name,argument)` runs one of its jobs. */
  return async function withPage(signal,work){
    let browser,page;const close=async()=>{const old=browser;browser=null;await old?.close().catch(()=>{});};
    const stop=()=>void close();signal.addEventListener('abort',stop,{once:true});
    const open=async(...more)=>{
      const made=await launch([...drawing,...more]);browser=made;if(signal.aborted){await close();signal.throwIfAborted();}
      page=await made.newPage();page.setDefaultTimeout(60_000);
      await page.goto(address()+'/#autocheck',{waitUntil:'domcontentloaded'});await page.waitForFunction('!!window.wanderCheck');
    };
    // The page reports a chip that stopped working as a fault of the shot.
    const run=async(name,argument)=>{const answer=await page.evaluate((job,value)=>window.wanderCheck[job](value),name,argument);if(JSON.stringify(answer)?.includes('WebGL is unavailable'))throw new Error('The graphics chip stopped working.');return answer;};
    let chip=true;
    /** Does it on the processor when the graphics chip fails, and stays there for the rest of this visit. */
    const orProcessor=async job=>{
      try{return await job();}
      catch(e){
        signal.throwIfAborted();if(!chip)throw e;
        chip=false;console.error('[WanderHub] The graphics chip could not be used for a check, so the processor draws it:',e.message);
        await close();await open(onProcessor);return job();
      }
    };
    try{
      signal.throwIfAborted();await orProcessor(async()=>{if(chip)await open();});
      return await work((name,argument)=>{signal.throwIfAborted();return orProcessor(()=>run(name,argument));});
    }finally{signal.removeEventListener('abort',stop);await close();}
  };
}
