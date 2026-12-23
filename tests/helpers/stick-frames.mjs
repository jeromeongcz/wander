// Draws frames of a shot through the real drawSequence in headless Chrome (software WebGL), the same code preview and export call.
import {build} from 'esbuild';
import {chromium} from 'playwright-core';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';

export const chromePath=process.env.WANDERER_BROWSER||process.env.HYPERFRAMES_BROWSER_PATH||[
  'C:/Program Files/Google/Chrome/Application/chrome.exe','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome',
].find(existsSync);

const entry=extra=>`
import {drawSequence} from './app/shared/sequence-frame.ts';
window.__frame=(shot,w,h,time)=>{
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d');drawSequence(ctx,w,h,shot,new Map(),time);
  return canvas.toDataURL('image/png');
};
${extra}`;

/** Returns {render(specs):Promise<Buffer[]>, close()}. A spec is {shot,w,h,time}. */
export async function openFrames({extra=''}={}){
  const bundle=await build({stdin:{contents:entry(extra),resolveDir:resolve('.'),loader:'js'},bundle:true,write:false,platform:'browser',format:'iife',target:'chrome120'});
  const browser=await chromium.launch({executablePath:chromePath,args:['--no-sandbox','--disable-dev-shm-usage',...(process.env.STICK_GPU==='1'?['--ignore-gpu-blocklist','--enable-gpu']:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])]});
  const page=await browser.newPage();
  await page.setContent('<!doctype html><body></body>');
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  return {
    async render(specs){
      const out=[];
      for(const {shot,w,h,time} of specs){
        const url=await page.evaluate(([s,a,b,t])=>window.__frame(s,a,b,t),[shot,w,h,time]);
        out.push(Buffer.from(url.split(',')[1],'base64'));
      }
      return out;
    },
    /** Runs a function in the page, where the `extra` code can reach the real drawing modules. */
    evaluate:(fn,arg)=>page.evaluate(fn,arg),
    close:()=>browser.close(),
  };
}
