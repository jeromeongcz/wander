/** The story's world as solid shapes. An inside is built only for a building a scene uses. */
import * as THREE from 'three';

let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
function mottled(color,repeat=1){
  const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');
  x.fillStyle=color;x.fillRect(0,0,256,256);
  for(let i=0;i<900;i++){x.fillStyle=rnd()<.5?'rgba(255,255,255,.07)':'rgba(0,0,0,.07)';x.beginPath();x.ellipse(rnd()*256,rnd()*256,2+rnd()*14,1+rnd()*8,rnd()*3,0,7);x.fill();}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(repeat,repeat);return t;
}
const cache=new Map();
const paint=(color,repeat)=>{const k=color+repeat;if(!cache.has(k))cache.set(k,new THREE.MeshLambertMaterial({map:mottled(color,repeat)}));return cache.get(k);};
const lit=color=>new THREE.MeshBasicMaterial({color});
function add(to,geometry,material,x,y,z){const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;to.add(m);return m;}
const box=(to,w,h,d,color,x,y,z,repeat=1)=>add(to,new THREE.BoxGeometry(w,h,d),typeof color==='string'?paint(color,repeat):color,x,y,z);
const tube=(to,r1,r2,h,color,x,y,z,n=10)=>add(to,new THREE.CylinderGeometry(r1,r2,h,n),paint(color,1),x,y,z);

function roof(to,w,d,y,color){
  const h=1.3,half=d/2+.4,slope=Math.hypot(half,h),angle=Math.atan2(h,half),parts=[];
  for(const side of [-1,1]){const m=box(to,w+.6,.12,slope,color,0,y+h/2,side*half/2,4);m.rotation.x=side*angle;parts.push(m);}
  const tri=new THREE.Shape([new THREE.Vector2(-d/2,0),new THREE.Vector2(d/2,0),new THREE.Vector2(0,h*d/2/half)]);
  for(const side of [-1,1]){const m=add(to,new THREE.ShapeGeometry(tri),new THREE.MeshLambertMaterial({color:'#c98a3c',side:THREE.DoubleSide}),side*w/2,y,0);m.rotation.y=Math.PI/2;parts.push(m);}
  return parts;
}
function window_(to,x,y,z,glow){
  box(to,1.1,1,.08,'#5a3418',x,y,z);box(to,.94,.84,.1,lit(glow),x,y,z);box(to,.06,.84,.12,'#5a3418',x,y,z);box(to,.94,.06,.12,'#5a3418',x,y,z);
}
/** `inside` false: one closed block, seen from any side and nothing in it. */
function house(scene,{x,z,w=4,d=3.4,wall,roofColor,turn=0,inside=false}){
  const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=turn;scene.add(g);
  const h=2.8;
  if(!inside){
    box(g,w,h,d,wall,0,h/2,0,2);box(g,.9,1.9,.1,'#6b3f1f',-w/4,.95,d/2+.02);window_(g,w/5,1.6,d/2+.03,'#ffd27a');window_(g,-w/5,1.6,-d/2-.03,'#33457a');
    roof(g,w,d,h,roofColor);return {group:g,hide:[]};
  }
  box(g,w,h,.14,wall,0,h/2,-d/2,2);box(g,.14,h,d,wall,-w/2,h/2,0,2);box(g,.14,h,d,wall,w/2,h/2,0,2);
  // The front wall and the roof step aside when the camera looks in.
  const front=new THREE.Group();g.add(front);
  box(front,w/2-1,h,.14,wall,-w/4-.5,h/2,d/2,2);box(front,w/2-.2,.9,.14,wall,w/4+.1,.45,d/2);box(front,w/2-.2,.8,.14,wall,w/4+.1,h-.4,d/2);
  box(front,.5,1.1,.14,wall,w/2-.25,1.45,d/2);window_(front,w/4-.1,1.45,d/2,'#ffe0a0');box(front,1.2,.7,.14,wall,-.4,h-.35,d/2);
  const hide=[front,...roof(g,w,d,h,roofColor)];
  box(g,w-.1,.06,d-.1,'#8a5a32',0,.03,0,3);
  return {group:g,hide,inside:true};
}
/** The kitchen of the story: a table with one plate repeated four times, two chairs, a stove and a sink. */
function kitchen(g,w,d){
  box(g,1.6,.1,.9,'#7a4a24',0,.82,.1);for(const [a,b] of [[-.7,-.3],[.7,-.3],[-.7,.5],[.7,.5]])box(g,.1,.8,.1,'#5a3418',a,.4,b);
  const plate=new THREE.CylinderGeometry(.16,.12,.035,20),white=new THREE.MeshLambertMaterial({color:'#f4f0e4'});
  for(let i=0;i<4;i++)add(g,plate,white,-.54+i*.36,.89,.15);
  for(const side of [-1,1]){box(g,.45,.08,.45,'#6b3f1f',side*1.15,.5,.1);box(g,.08,.9,.45,'#6b3f1f',side*1.38,.75,.1);for(const [a,b] of [[-.18,-.08],[.18,-.08],[-.18,.28],[.18,.28]])box(g,.06,.5,.06,'#5a3418',side*1.15+a,.25,b);}
  box(g,1.6,.9,.6,'#8c6a46',-w/2+1,.45,-d/2+.4);tube(g,.22,.2,.26,'#4a4f5a',-w/2+.8,1.03,-d/2+.4,16);
  box(g,1.6,.9,.6,'#8c6a46',w/2-1,.45,-d/2+.4);box(g,.6,.04,.4,'#aab4bd',w/2-1,.92,-d/2+.4);
  window_(g,0,1.8,-d/2+.1,'#2b3f86');
  const lamp=new THREE.PointLight('#ffc070',9,7,1.5);lamp.position.set(0,2.4,.3);g.add(lamp);add(g,new THREE.SphereGeometry(.1),lit('#fff0c0'),0,2.45,.3);
}
function stall(scene,x,z,cloth){
  const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);
  box(g,2.2,.9,1,'#8a5a32',0,.45,0);for(const a of [-1,1])for(const b of [-.45,.45])tube(g,.05,.05,2.3,'#5a3418',a*1.05,1.15,b);
  for(let i=0;i<7;i++){const m=box(g,.34,.06,1.4,i%2?'#f2ead8':cloth,-1.02+i*.34,2.35,0);m.rotation.x=.18;}
  const fruit=new THREE.SphereGeometry(.11,8,6);
  for(let i=0;i<34;i++)add(g,fruit,paint(['#d84a2b','#e9a62a','#5f9a38','#8a3f7a'][i%4],1),-.95+rnd()*1.9,.98,-.35+rnd()*.7);
  const bulb=add(g,new THREE.SphereGeometry(.08),lit('#ffe9a8'),0,2.05,.5);bulb.castShadow=false;
  const light=new THREE.PointLight('#ffc070',5,6,1.6);light.position.set(0,2,.6);g.add(light);
}
function palm(scene,x,z){
  const h=3.5+rnd()*1.8;tube(scene,.1,.18,h,'#8a7350',x,h/2,z,7);
  for(let i=0;i<7;i++){const leaf=add(scene,new THREE.ConeGeometry(.28,2,4),paint('#2f6e43',1),x,h,z);leaf.scale.z=.12;leaf.rotation.order='YXZ';leaf.rotation.set(0,i*.9,1.9);leaf.position.x+=Math.cos(i*.9)*.9;leaf.position.z-=Math.sin(i*.9)*.9;leaf.position.y-=.25;}
}
export function buildWorld(scene){
  const sky=document.createElement('canvas');sky.width=512;sky.height=512;const s=sky.getContext('2d'),grad=s.createLinearGradient(0,0,0,512);
  grad.addColorStop(0,'#0a1650');grad.addColorStop(.6,'#1f4ca8');grad.addColorStop(1,'#7fa6dc');s.fillStyle=grad;s.fillRect(0,0,512,512);
  for(let i=0;i<260;i++){s.fillStyle=`rgba(255,255,255,${.3+rnd()*.6})`;s.fillRect(rnd()*512,rnd()*320,1.5,1.5);}
  scene.background=new THREE.Color('#1b3a86');
  add(scene,new THREE.SphereGeometry(90,32,16),new THREE.MeshBasicMaterial({map:Object.assign(new THREE.CanvasTexture(sky),{colorSpace:THREE.SRGBColorSpace}),side:THREE.BackSide}),0,0,0).castShadow=false;
  add(scene,new THREE.CircleGeometry(70,48),paint('#8b7a5c',24),0,0,0).rotation.x=-Math.PI/2;
  const road=add(scene,new THREE.PlaneGeometry(3,34),paint('#a4947a',10),0,.01,-6);road.rotation.x=-Math.PI/2;
  const lane=add(scene,new THREE.PlaneGeometry(12,2.4),paint('#a4947a',6),-4,.012,6.8);lane.rotation.x=-Math.PI/2;
  for(let i=0;i<9;i++)add(scene,new THREE.ConeGeometry(9+rnd()*7,5+rnd()*5,7),lit('#14286a'),-55+i*14,1.5,-48-rnd()*8);

  const home=house(scene,{x:-5,z:2.6,w:5.4,d:4.4,wall:'#4f8a63',roofColor:'#7a62a8',inside:true});kitchen(home.group,5.4,4.4);
  house(scene,{x:5.2,z:3,wall:'#d9913a',roofColor:'#3d5a9e',turn:-.25});
  house(scene,{x:-6.5,z:-7,wall:'#4a7fc0',roofColor:'#8f4638',turn:.5});
  house(scene,{x:6,z:-7.5,wall:'#c8a86a',roofColor:'#6d8a45',turn:-.6});
  stall(scene,-3.2,-17,'#c0392b');stall(scene,0,-19.5,'#2e6fb0');stall(scene,3.4,-17,'#d98b1f');
  for(let i=0;i<9;i++)box(scene,.08,.9,.08,'#8c2f24',-7.9+i*.6,.45,8.4);box(scene,5,.08,.08,'#8c2f24',-5.5,.75,8.4);
  for(const [x,z] of [[-10,1],[-9.5,-4],[9,0],[8,-13],[-8,-14],[2.6,8],[10,7],[-3,-23],[6,-22]])palm(scene,x,z);
  for(const z of [4,-5,-13]){tube(scene,.07,.09,3.4,'#3b3228',2,1.7,z);add(scene,new THREE.SphereGeometry(.16),lit('#ffe2a0'),2,3.4,z);const l=new THREE.PointLight('#ffb860',10,8,1.6);l.position.set(2,3.3,z);scene.add(l);}

  scene.add(new THREE.HemisphereLight('#9db8ff','#5a4632',1.3));
  const moon=new THREE.DirectionalLight('#c8d6ff',1.6);moon.position.set(8,14,10);moon.castShadow=true;moon.shadow.mapSize.set(2048,2048);
  Object.assign(moon.shadow.camera,{left:-26,right:26,top:26,bottom:-26,far:60});scene.add(moon);
  return {home};
}
