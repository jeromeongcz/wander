import * as THREE from 'three';
import {figureScene,disposeFigureScene,inOrder} from '../app/shared/stick/render.ts';
import {needsPaint,paintNodes} from '../app/shared/stick/paint.mjs';
import {cutoutsFor} from '../app/shared/stick3d/world.mjs';
import {WORLD_SCALE} from '../app/shared/stick3d/layout.mjs';
import {drawWorld} from '../app/shared/stick3d/draw3d.mjs';
import {townStick,townCamera} from '../app/shared/stick3d/town.mjs';
import {stageCamera} from '../app/shared/stick3d/stage-camera.mjs';
import {layout3d} from '../app/shared/stick3d/layout.mjs';
import {worldRoutes,routedActors} from '../app/shared/worlds/navigation.mjs';
import {townStand} from '../app/shared/worlds/stage-frame.mjs';
import {localPoint} from '../app/shared/worlds/room-layout.mjs';
import {solidVolumes} from '../app/shared/worlds/walk.mjs';
import {world,at,designs,roomScene} from './world-room-scale-fixture.mjs';

const stickFor=view=>({style:'Cinematic Cartoon 3D',world3d:'Sculpted Line 3D',
  town:{id:'fixture',revision:'fixture',world,at},stage:roomScene(view),designs});
export function drawRoom(canvas,view){
  drawWorld(canvas.getContext('2d'),canvas.width,canvas.height,stickFor(view),4,0);
}
/** Measure the nontransparent pixels of the same figure pictures used in the world. */
export function measureFigures(){
  const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
  renderer.setClearColor(0,0);renderer.setOpaqueSort(inOrder);
  try{
    const figures=cutoutsFor(townStick(stickFor('door')),4,0,720,{figureFps:0}).cutouts;
    return figures.map(f=>{
      const p=f.picture,nodes=p.nodes();
      let pixels;
      if(needsPaint(nodes)){
        const canvas=document.createElement('canvas');canvas.width=p.w;canvas.height=p.h;
        const ctx=canvas.getContext('2d');
        paintNodes(ctx,p.w,p.h,{x:0,y:p.centerY,zoom:p.zoom},nodes);
        const top=ctx.getImageData(0,0,p.w,p.h).data;pixels=new Uint8Array(top.length);
        for(let y=0;y<p.h;y++)pixels.set(top.subarray(y*p.w*4,(y+1)*p.w*4),(p.h-1-y)*p.w*4);
      }else{
        const scene=figureScene(nodes),camera=new THREE.OrthographicCamera(
          -p.w/2/p.zoom,p.w/2/p.zoom,p.h/2/p.zoom,-p.h/2/p.zoom,.1,200);
        camera.position.set(0,p.centerY,100);
        renderer.setSize(p.w,p.h,false);renderer.clear();renderer.render(scene,camera);
        const gl=renderer.getContext();pixels=new Uint8Array(p.w*p.h*4);
        gl.readPixels(0,0,p.w,p.h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);disposeFigureScene(scene);
      }
      let minX=p.w,maxX=-1,minY=p.h,maxY=-1;
      for(let y=0;y<p.h;y++)for(let x=0;x<p.w;x++)if(pixels[(y*p.w+x)*4+3]>32){
        minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
      }
      return {id:f.id,height:(maxY-minY+1)/p.zoom*WORLD_SCALE,
        width:(maxX-minX+1)/p.zoom*WORLD_SCALE,
        top:(p.centerY+(maxY+1-p.h/2)/p.zoom)*WORLD_SCALE};
    });
  }finally{renderer.dispose();}
}

export function drawMap(canvas,view,before=false){
  const stick=stickFor(view),stage=stick.stage,layout=layout3d(stage);
  const nav=worldRoutes(world,stick.town,stage,layout,townStand);
  const house=world.items[0],turn=house.turn??0,c=Math.cos(turn),sn=Math.sin(turn);
  const local=(x,z)=>[(x-house.x)*c-(z-house.z)*sn,(x-house.x)*sn+(z-house.z)*c];
  const people=Object.entries(nav.starts).map(([id,p])=>{
    const [x,z]=localPoint(at,p[0],p[1]-layout.streetZ),q=local(x,z);
    if(before&&view==='table'&&id==='Adult')q[0]-=.45;
    return {id,p:q,frame:p};
  });
  const actors=people.map(({id,frame})=>({id,x:frame[0],z:frame[1]}));
  const framed=stageCamera(stick,actors,4,0,16/9);
  let camera;
  if(before){
    const xs=actors.map(a=>a.x),shift=Math.max(Math.min(...xs),Math.min(Math.max(...xs),framed.target[0]))-framed.target[0];
    const target=[framed.target[0]+shift,framed.target[1],framed.target[2]];
    let [x,y,z]=framed.position;x+=shift;
    const max=layout.streetZ+at.front+2.4,k=z>max&&target[2]<max?(max-target[2])/(z-target[2]):1;
    camera=[target[0]+(x-target[0])*k,Math.min(2.7,target[1]+(y-target[1])*k),target[2]+(z-target[2])*k];
  }else camera=townCamera(stick.town,framed,layout.streetZ,{stage,actors,seconds:4,time:0}).position;
  const [cx,cz]=local(...localPoint(at,camera[0],camera[2]-layout.streetZ));
  const ctx=canvas.getContext('2d'),s=34;
  const X=x=>60+(x+10)*s,Y=z=>48+(z+2.8)*s;
  ctx.fillStyle='#142033';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.font='15px system-ui';ctx.fillStyle='#e3ebf5';ctx.fillText((before?'Before · ':'After · ')+(view==='door'?'Door positions':'Table positions'),20,24);
  for(const v of solidVolumes(world)){
    const q=local(v.x,v.z);
    if(before&&['opal-1/solid/10','opal-1/kitchen/furniture/chair'].includes(v.id))q[0]-=.45;
    const angle=(v.turn??0)-turn;
    ctx.save();ctx.translate(X(q[0]),Y(q[1]));ctx.rotate(-angle);
    ctx.fillStyle=v.id.includes('/furniture/')?'#93754b':'#52667d';
    ctx.fillRect(-v.w*s/2,-v.d*s/2,v.w*s,v.d*s);ctx.restore();
  }
  ctx.strokeStyle='#b4a4ff';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(X(cx),Y(cz));
  ctx.lineTo(X(-.2),Y(-.45));ctx.stroke();
  ctx.fillStyle='#b4a4ff';ctx.fillRect(X(cx)-6,Y(cz)-6,12,12);ctx.fillText('Camera',X(cx)+10,Y(cz)+5);
  for(const {id,p:[x,z]} of people){
    ctx.fillStyle=id==='Adult'?'#69c6ff':'#ffbd69';
    ctx.beginPath();ctx.arc(X(x),Y(z),id==='Adult'?12:8,0,Math.PI*2);ctx.fill();
    ctx.fillText(id,X(x)+15,Y(z)-9);
  }
  ctx.fillStyle='#b9c9df';ctx.font='13px system-ui';
  ctx.fillText('Bedroom',X(-8.9),Y(-2.45));
  ctx.fillText('Living',X(-5.8),Y(-2.45));
  ctx.fillText('Kitchen / dining',X(-2.45),Y(-2.45));
  ctx.fillStyle='#e3ebf5';ctx.font='bold 16px system-ui';ctx.fillText('Room dimensions',640,74);
  ctx.font='14px system-ui';
  for(const [i,line] of ['Kitchen  5.4 × 4.4','Living  3.5 × 4.4','Bedroom  3.3 × 4.4',
    'Door  1.1 × 2.2','Ceiling  3.0','Units: world units'].entries())ctx.fillText(line,640,103+i*24);
  ctx.fillStyle='#e3ebf5';ctx.fillText('Gray · walls and fixed furniture    Brown · movable furniture    Purple · camera',20,canvas.height-20);
}
