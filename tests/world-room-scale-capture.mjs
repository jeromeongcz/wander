import {chromium} from 'playwright-core';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
const dir=resolve(process.argv[2]??'room-scale-output');await mkdir(dir,{recursive:true});
const mapsOnly=process.argv[3]==='baseline-maps';
const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage({viewport:{width:1000,height:600}});
  await page.goto((process.env.WANDERER_VITE_URL??'http://127.0.0.1:4387')+'/tests/world-movement-stills.html',{waitUntil:'domcontentloaded'});
  const figures=await page.evaluate(async()=>{
    const m=await import('/tests/world-room-scale-browser.mjs');
    const canvas=document.createElement('canvas');canvas.width=960;canvas.height=540;document.body.append(canvas);
    window.drawRoomView=view=>m.drawRoom(canvas,view);
    return m.measureFigures();
  });
  if(!mapsOnly)await writeFile(join(dir,'figures.json'),JSON.stringify(figures,null,2));
  if(!mapsOnly)for(const view of ['door','table']){
    await page.evaluate(v=>window.drawRoomView(v),view);
    await page.locator('canvas').screenshot({path:join(dir,view+'.png')});
  }
  await page.evaluate(async before=>{
    const m=await import('/tests/world-room-scale-browser.mjs');
    window.drawMapView=view=>{const c=document.querySelector('canvas');c.width=960;c.height=480;m.drawMap(c,view,before);};
  },mapsOnly);
  for(const view of ['door','table']){
    await page.evaluate(v=>window.drawMapView(v),view);
    await page.locator('canvas').screenshot({path:join(dir,view+'-map.png')});
  }
}finally{await browser.close();}
