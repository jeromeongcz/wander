import {chromium} from 'playwright-core';
import {mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
const dir=resolve(process.argv[2]??'smart-stills');await mkdir(dir,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage({viewport:{width:960,height:540}});
  await page.goto((process.env.WANDERER_VITE_URL??'http://127.0.0.1:4387')+'/tests/world-movement-stills.html');
  await page.evaluate(async()=>{
    const {world,at,designs}=await import('/tests/world-room-scale-fixture.mjs');
    const {smartObjects}=await import('/app/shared/worlds/smart-objects.mjs');
    const {drawWorld}=await import('/app/shared/stick3d/draw3d.mjs');
    const canvas=document.createElement('canvas');canvas.width=960;canvas.height=540;
    document.body.replaceChildren(canvas);document.body.style='margin:0';
    window.drawSmart=(key,time,before=false)=>{
      const targets=smartObjects(world,at),target=targets.find(t=>t.id.endsWith('/'+key));
      const actions=key==='door-outside'?
        [{subject:'Adult',kind:'knock',start:0,duration:.8},{subject:'Adult',kind:'waitDoor',start:.8,duration:.8},{subject:'Adult',kind:'openDoor',start:1.6,duration:1.6}]
        :[{subject:'Adult',kind:target.actions[0],start:0,duration:4}];
      actions.forEach(a=>a.worldTarget=target.id);
      const stage={environment:'room',effect:'none',camera:'static',shot:'wide',intent:'hold',
        actors:[{id:'Adult',x:0,face:1,scale:1,color:'#d5a64e',worldStart:target.id}],actions:before?[]:actions,props:[],objects:[],comic:[]};
      drawWorld(canvas.getContext('2d'),960,540,{style:'Cinematic Cartoon 3D',world3d:'Sculpted Line 3D',
        town:{id:'fixture',revision:'smart',world,at},stage,designs},4,time);
    };
  });
  for(const [name,key,time] of [['wash-scrub','sink',.9],['wash-rinse','sink',2.3],['wash-rack','sink',3.9],
    ['door-knock','door-outside',.4],['door-wait','door-outside',1.2],['door-open','door-outside',2.7],
    ['window-peek','window',2],['wipe','table',2],['sweep','floor',2]]){
    await page.evaluate(([k,t])=>window.drawSmart(k,t),[key,time]);
    await page.locator('canvas').screenshot({path:join(dir,name+'.png')});
  }
  for(const [name,key] of [['wash-before','sink'],['door-before','door-outside'],['peek-before','window'],['wipe-before','table'],['sweep-before','floor']]){
    await page.evaluate(k=>window.drawSmart(k,2,true),key);
    await page.locator('canvas').screenshot({path:join(dir,name+'.png')});
  }
}finally{await browser.close();}
