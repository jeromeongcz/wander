import {chromium} from 'playwright-core';
import {mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
const dir=resolve(process.argv[2]??'world-stills');await mkdir(dir,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage({viewport:{width:1000,height:600}});
  await page.goto((process.env.WANDERER_VITE_URL??'http://127.0.0.1:4387')+'/tests/world-movement-stills.html',{waitUntil:'domcontentloaded'});
  await page.evaluate(async()=>{
    document.body.innerHTML='';document.body.style='margin:0;padding:0;display:block';
    const canvas=document.createElement('canvas');canvas.width=960;canvas.height=540;document.body.append(canvas);
    const {drawWorld}=await import('/app/shared/stick3d/draw3d.mjs');
    const {world,at,stage}=await import('/tests/world-movement-still-fixture.mjs');
    const stick={style:'Cinematic Cartoon 3D',world3d:'Sculpted Line 3D',
      town:{id:'fixture',revision:'fixture',world,at},stage,
      designs:{cast:['A','B'],characters:[],models:[],movements:[],effects:[]}};
    window.drawDiagnostic=t=>drawWorld(canvas.getContext('2d'),960,540,stick,21,t);
  });
  for(const [name,t] of [['start',0],['seated',6],['handoff',13],['exit',20]]){
    await page.evaluate(t=>window.drawDiagnostic(t),t);
    await page.locator('canvas').screenshot({path:join(dir,name+'.png')});
  }
}finally{await browser.close();}
