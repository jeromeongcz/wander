import {chromium} from 'playwright-core';
import {mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
const dir=resolve(process.argv[2]??'world-camera-stills');await mkdir(dir,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage({viewport:{width:1000,height:600}});
  await page.goto((process.env.WANDERER_VITE_URL??'http://127.0.0.1:4387')+'/tests/world-movement-stills.html');
  await page.evaluate(async()=>{
    const {world,at,designs}=await import('/tests/world-room-scale-fixture.mjs');
    const {placesIn}=await import('/app/shared/worlds/spots.mjs');
    const living=placesIn(world).find(p=>p.houseId==='opal-1'&&p.room==='living');
    const {drawWorld}=await import('/app/shared/stick3d/draw3d.mjs');
    const canvas=document.createElement('canvas');canvas.width=960;canvas.height=540;
    document.body.replaceChildren(canvas);document.body.style='margin:0;padding:0;display:block';
    window.drawCamera=(kind,time)=>{
      const door=kind==='doorPeek',follow=kind==='sideFollow';
      const stage={environment:'room',effect:'none',camera:'static',shot:'wide',intent:'hold',focus:'Adult',
        actors:[{id:'Adult',x:0,face:1,scale:1,color:'#d5a64e',worldStart:follow?'opal-1/spot/living':door?'opal-1/door/kitchen':'opal-1/spot/kitchen'},
          {id:'Child',x:-2,face:-1,scale:1,color:'#5fa9d9',worldStart:'opal-1/seat/kitchen-chair'}],
        actions:follow?[{subject:'Adult',kind:'walk',start:0,duration:5,worldTarget:'opal-1/seat/living-sofa',targetX:0}]:[],
        props:[],objects:[],comic:[]};
      if(kind!=='before')stage.worldCamera={kind,...(kind==='pov'?{target:'Child'}:door?{target:'opal-1/door/kitchen'}:{})};
      drawWorld(canvas.getContext('2d'),960,540,{style:'Cinematic Cartoon 3D',world3d:'Sculpted Line 3D',
        town:{id:'fixture',revision:'camera',world,at:follow?living:at},stage,designs},5,time);
    };
  });
  for(const [name,kind,t] of [['before','before',2],['low','low',2],['high','high',2],['pov','pov',2],
    ['follow-start','sideFollow',.1],['follow-end','sideFollow',.75],['orbit-start','orbit',0],['orbit-end','orbit',5],['door-peek','doorPeek',2]]){
    await page.evaluate(([k,t])=>window.drawCamera(k,t),[kind,t]);
    await page.locator('canvas').screenshot({path:join(dir,name+'.png')});
  }
}finally{await browser.close();}
