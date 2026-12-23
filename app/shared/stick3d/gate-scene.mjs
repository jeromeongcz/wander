// TEMPORARY (Task 1 gate): a small complete 3D scene, ported from the look sample, to prove cut-out characters survive preview and export.
// Task 4 replaces it with the real sets built from validated data, and Task 6 removes the __gate3d hook that uses it.
import * as THREE from 'three';
import {buildStage} from '../stick/build.mjs';
import {renderWorld3d} from './render.ts';
const INK='#3a2922';
const grad=(()=>{const d=new Uint8Array([105,105,105,255,185,185,185,255,255,255,255,255]);const t=new THREE.DataTexture(d,3,1,THREE.RGBAFormat);t.minFilter=t.magFilter=THREE.NearestFilter;t.needsUpdate=true;return t;})();
const toon=(c,o={})=>new THREE.MeshToonMaterial({color:c,gradientMap:grad,...o});
const hullMat=new THREE.MeshBasicMaterial({color:INK,side:THREE.BackSide});
const V=(...a)=>new THREE.Vector3(...a);
function part(geo,color,{p=[0,0,0],r=[0,0,0],s=[1,1,1],edge=.03,shadow=true,mat}={}){
  const g=new THREE.Group();g.position.set(...p);g.rotation.set(...r);g.scale.set(...s);
  const m=new THREE.Mesh(geo,mat??toon(color));m.castShadow=shadow;m.receiveShadow=true;g.add(m);
  if(edge){const h=new THREE.Mesh(geo,hullMat);h.scale.setScalar(1+edge);g.add(h);}
  return g;
}
const sph=(r=1)=>new THREE.SphereGeometry(r,44,30);
const cap=(r,l)=>new THREE.CapsuleGeometry(r,l,12,28);
const box=(w,h,d)=>new THREE.BoxGeometry(w,h,d);
const cyl=(a,b,h,n=20)=>new THREE.CylinderGeometry(a,b,h,n);
function limb(a,b,r,color,edge=.07){
  const A=V(...a),B=V(...b),len=A.distanceTo(B);
  const g=part(cap(r,Math.max(.001,len-2*r)),color,{edge});
  g.position.copy(A.clone().add(B).multiplyScalar(.5));
  g.quaternion.setFromUnitVectors(V(0,1,0),B.clone().sub(A).normalize());return g;
}
const flat=(w,h,color,opacity=1,p=[0,0,0],r=[0,0,0])=>{const m=new THREE.Mesh(new THREE.CircleGeometry(.5,40),new THREE.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false}));m.scale.set(w,h,1);m.position.set(...p);m.rotation.set(...r);m.renderOrder=2;return m;};

function gableHouse(w,h,d,wall,roof,trim){
  const g=new THREE.Group();
  g.add(part(box(w+.14,.28,d+.14),'#a49a8c',{p:[0,.14,0],edge:.012}));
  g.add(part(box(w,h,d),wall,{p:[0,h/2+.2,0],edge:.012}));
  // roof: two slabs and gable ends
  const rise=h*.45,half=d/2+.35,ang=Math.atan2(rise,d/2);const len=Math.hypot(rise,half)*1.0;
  for(const s of [-1,1])g.add(part(box(w+.7,.12,len),roof,{p:[0,h+.2+rise/2+.05,s*half/2],r:[s*-ang,0,0],edge:.02}));
  const tri=new THREE.Shape([new THREE.Vector2(-d/2,0),new THREE.Vector2(d/2,0),new THREE.Vector2(0,rise)]);
  for(const sx of [-1,1]){const m=part(new THREE.ExtrudeGeometry(tri,{depth:.06,bevelEnabled:false}),wall,{p:[sx*w/2,h+.2,0],r:[0,Math.PI/2,0],edge:.02});g.add(m);}
  g.add(part(box(.4,.9,.4),'#9a6a58',{p:[w*.28,h+.2+rise*.85,-d*.12],edge:.03}));
  // door with step
  g.add(part(box(.95,1.7,.1),'#e0a84a',{p:[-w*.22,1.05,d/2+.03],edge:.04}));
  g.add(part(sph(.05),'#fff2c4',{p:[-w*.22+.3,1.02,d/2+.1],edge:.08}));
  g.add(part(box(1.3,.12,.5),'#bfb5a6',{p:[-w*.22,.3,d/2+.28],edge:.03}));
  // windows with frames, muntins, shutters
  for(const x of [w*.2,w*.4]){const wy=h*.62+.2;
    g.add(part(box(.84,.84,.07),trim,{p:[x,wy,d/2+.03],edge:.03}));
    g.add(part(box(.68,.68,.08),'#f8e3a0',{p:[x,wy,d/2+.05],edge:.02}));
    g.add(part(box(.05,.68,.09),trim,{p:[x,wy,d/2+.07],edge:0}),part(box(.68,.05,.09),trim,{p:[x,wy,d/2+.07],edge:0}));
    for(const sx of [-1,1])g.add(part(box(.26,.84,.06),'#d9604f',{p:[x+sx*.55,wy,d/2+.04],edge:.04}));
    g.add(part(box(.95,.1,.2),'#8a5a3a',{p:[x,wy-.5,d/2+.12],edge:.04}));
    for(const fx of [-.28,0,.28]){g.add(part(sph(.09),['#e8567a','#f2c14e','#e8567a'][Math.round(fx*3.5)+1]||'#e8567a',{p:[x+fx,wy-.38,d/2+.16],edge:.06}));}
  }
  return g;
}
function storeFront(){ // a small store with awning and sign
  const g=gableHouse(4.2,2.5,3.2,'#6fb0a6','#b9604d','#fff4d6');
  g.add(part(box(2.6,.14,1.1),'#e0524c',{p:[.5,2.35,1.9],r:[.28,0,0],edge:.03}));
  for(let i=0;i<7;i++)g.add(part(box(.186,.145,1.12),'#fff3dc',{p:[-.7+i*.37,2.355,1.9],r:[.28,0,0],edge:0,shadow:false}));
  g.add(part(box(2.2,.5,.1),'#f2d28b',{p:[.5,2.95,1.72],edge:.04}));
  return g;
}
function tree(h=3,c='#5f9a5a'){const g=new THREE.Group();g.add(part(cyl(.14,.22,h*.55,16),'#7d5b3e',{p:[0,h*.27,0],edge:.05}));
  for(const [x,y,z,r,cc] of [[0,h*.82,0,.95,c],[-.6,h*.62,.1,.72,'#6aa763'],[.58,h*.66,-.1,.78,'#58914f'],[.05,h*1.02,.1,.62,'#72b06b'],[-.1,h*.7,.55,.55,'#6aa763']])g.add(part(sph(r),cc,{p:[x,y,z],edge:.02}));return g;}
function bush(s=1,c='#6aa763'){const g=new THREE.Group();for(const [x,y,z,r] of [[0,.35,0,.5],[.45,.28,.1,.38],[-.42,.3,0,.4]])g.add(part(sph(r*s),c,{p:[x*s,y*s,z*s],edge:.03}));return g;}
function lamp(){const g=new THREE.Group();g.add(part(cyl(.06,.09,3.2,14),'#4b4a55',{p:[0,1.6,0],edge:.05}));
  g.add(part(cyl(.2,.14,.12,14),'#4b4a55',{p:[0,3.2,0],edge:.05}));
  g.add(part(box(.36,.46,.36),'#ffe8a3',{p:[0,3.5,0],edge:.05,mat:new THREE.MeshBasicMaterial({color:'#ffe9a8'})}));
  g.add(part(new THREE.ConeGeometry(.3,.2,4),'#4b4a55',{p:[0,3.82,0],r:[0,Math.PI/4,0],edge:.05}));
  const pl=new THREE.PointLight('#ffd98a',6,6,2);pl.position.set(0,3.4,0);g.add(pl);return g;}
function flowerBed(n=6,w=2.2){const g=new THREE.Group();g.add(part(box(w,.18,.6),'#8a5e3e',{p:[0,.09,0],edge:.04}));
  for(let i=0;i<n;i++){const x=-w/2+.2+i*(w-.4)/(n-1);g.add(part(cyl(.012,.012,.3,6),'#4f8a4a',{p:[x,.3,0],edge:0}),part(sph(.09),['#e8567a','#f5c84c','#fff','#ff8a5b'][i%4],{p:[x,.5,0],edge:.06}));}return g;}
function environment(){
  const root=new THREE.Group();
  const gm=(c)=>c;
  root.add(part(box(80,.2,60),'#a4d48a',{p:[0,-.1,-14],edge:0,shadow:false}));
  for(const [x,z,w,d,c] of [[-6,-3.6,5,2,'#98c97d'],[4,-5.5,6,2.5,'#b1dc96'],[9,1,4,2,'#98c97d'],[-11,1.6,5,2,'#b1dc96']])root.add(flat(w,d,c,.9,[x,.012,z],[-Math.PI/2,0,0]));
  root.add(part(box(80,.24,4.6),'#c9bba5',{p:[0,-.08,1.8],edge:0,shadow:false}));
  for(let i=-12;i<14;i++)root.add(part(box(1.2,.01,.12),'#f4ead2',{p:[i*2.2,.05,1.8],edge:0,shadow:false}));
  root.add(part(box(80,.3,.25),'#8f8576',{p:[0,.05,-.6],edge:.0,shadow:false}));
  const h1=storeFront();h1.position.set(-4.6,0,-3.2);root.add(h1);
  const h2=gableHouse(3.6,2.3,3.1,'#ecc17c','#a8554b','#fff4d6');h2.position.set(2.2,0,-4.2);h2.rotation.y=-.18;root.add(h2);
  const h3=gableHouse(3.2,2.1,3,'#d7ddb4','#9b6a53','#fff4d6');h3.position.set(7.6,0,-2.6);h3.rotation.y=-.4;root.add(h3);
  for(const [x,z,s,c] of [[-9,-1.8,1.1,'#5f9a5a'],[.1,-2,.8,'#6aa763'],[5.4,.0,.9,'#58914f'],[-2.4,-8,1.4,'#5f9a5a'],[11,-7,1.3,'#6aa763'],[-12.5,-6,1.5,'#58914f']]){const t=tree(3.2*s,c);t.position.set(x,0,z);root.add(t);}
  for(const [x,z,s] of [[-7.2,-1.2,1],[-1.2,-1.8,.9],[5.2,-1.6,1.1],[9.5,-.4,.8]]){const b=bush(s);b.position.set(x,0,z);root.add(b);}
  const l=lamp();l.position.set(-1.9,0,.35);root.add(l);
  for(let i=0;i<8;i++)root.add(part(box(.13,.8,.08),'#f1e8d6',{p:[-10.6+i*.55,.4,-.45],edge:.06}),part(new THREE.ConeGeometry(.09,.16,4),'#f1e8d6',{p:[-10.6+i*.55,.88,-.45],r:[0,Math.PI/4,0],edge:.06}));
  root.add(part(box(4.3,.1,.1),'#f1e8d6',{p:[-8.45,.55,-.45],edge:.05}));
  const fb=flowerBed();fb.position.set(-2.6,0,-1.3);root.add(fb);
  for(const [x,z,r] of [[1.2,-.9,.3],[2.1,-1.7,.3],[3.0,-2.3,.28]])root.add(part(cyl(r,r,.05,20),'#b9ae9d',{p:[x,.03,z],edge:.05,shadow:false}));
  // layered hills with haze
  for(const [x,z,r,c] of [[-18,-34,16,'#a9cdb0'],[10,-38,20,'#9fc6a8'],[30,-30,14,'#afd2b4'],[-4,-26,11,'#8fbd9a'],[18,-22,9,'#86b794'],[-22,-20,8,'#86b794']])root.add(part(sph(r),c,{p:[x,-r*.55,z],edge:0,shadow:false,mat:new THREE.MeshBasicMaterial({color:c})}));
  return root;
}
function sky(){
  const geo=new THREE.SphereGeometry(90,32,16),col=[];const top=new THREE.Color('#7fc3e8'),mid=new THREE.Color('#bfe3ef'),bot=new THREE.Color('#f9efd6');
  const p=geo.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i)/90;const c=y>0?mid.clone().lerp(top,Math.min(1,y*1.6)):bot.clone().lerp(mid,Math.min(1,(y+.35)*3));col.push(c.r,c.g,c.b);}
  geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide,fog:false}));return m;
}
function clouds(){const g=new THREE.Group();
  for(const [x,y,z,s] of [[-14,16,-40,1.2],[10,19,-44,1.5],[26,14,-36,1],[-30,13,-38,.9]]){const c=new THREE.Group();
    for(const [dx,dy,r] of [[0,0,3],[3.2,-.4,2.4],[-3.1,-.5,2.3],[1.4,1.4,2.2],[-1.2,1,1.9]])c.add(part(sph(r),'#ffffff',{p:[dx,dy,0],s:[1,.72,.8],edge:0,shadow:false,mat:new THREE.MeshBasicMaterial({color:'#ffffff'})}));
    c.position.set(x,y,z);c.scale.setScalar(s);g.add(c);}return g;}
function kariton(){
  const g=new THREE.Group(),wood='#b9824a',woodL='#cf9a5e',dark='#7a512f',iron='#4b4a55';
  g.add(part(box(2.4,.14,1.3),wood,{p:[0,.9,0],edge:.02}));
  for(const sz of [-.62,.62]){g.add(part(box(2.4,.5,.07),wood,{p:[0,1.15,sz],edge:.025}));for(let i=-2;i<=2;i++)g.add(part(box(.02,.5,.075),dark,{p:[i*.48,1.15,sz],edge:0,shadow:false}));g.add(part(box(2.42,.06,.1),dark,{p:[0,1.42,sz],edge:.04}));}
  for(const sx of [-1.2,1.2])g.add(part(box(.07,.5,1.3),wood,{p:[sx,1.15,0],edge:.025}),part(box(.1,.06,1.3),dark,{p:[sx,1.42,0],edge:.04}));
  for(const sx of [-.9,.9])g.add(part(box(.08,.04,1.34),iron,{p:[sx,.97,0],edge:.05,shadow:false}));
  for(const sz of [-.75,.75]){g.add(part(new THREE.TorusGeometry(.52,.06,14,40),dark,{p:[0,.54,sz],edge:.04}));g.add(part(new THREE.TorusGeometry(.46,.018,8,40),iron,{p:[0,.54,sz+.0],edge:0}));
    g.add(part(cyl(.09,.09,.14,16),iron,{p:[0,.54,sz],r:[Math.PI/2,0,0],edge:.05}));
    for(let i=0;i<8;i++)g.add(part(box(.045,.98,.045),dark,{p:[0,.54,sz],r:[0,0,i*Math.PI/8],edge:.06}));}
  g.add(part(cyl(.04,.04,2.2,12),iron,{p:[0,.54,0],r:[Math.PI/2,0,0],edge:.06}));
  g.add(part(cap(.05,1.7),dark,{p:[1.95,.98,0],r:[0,0,Math.PI/2-.1],edge:.05}));
  for(const sx of [-1.12,1.12])for(const sz of [-.58,.58])g.add(part(cyl(.035,.035,2.0,10),dark,{p:[sx,2.4,sz],edge:.06}));
  // scalloped awning
  g.add(part(box(2.7,.07,1.7),'#df534c',{p:[0,3.4,0],r:[0,0,.04],edge:.03}));
  for(let i=0;i<5;i++)g.add(part(box(.27,.075,1.72),'#fff3dc',{p:[-1.08+i*.54,3.405,0],r:[0,0,.04],edge:0,shadow:false}));
  for(let i=0;i<9;i++)g.add(part(new THREE.CylinderGeometry(.15,.15,.07,16,1,false,0,Math.PI),i%2?'#fff3dc':'#df534c',{p:[-1.2+i*.3,3.27,.85],r:[Math.PI/2,0,Math.PI/2],edge:.04}));
  // goods: fruit, bananas, crate
  const fruit=[['#f0a53e',-.85,.25],['#f0a53e',-.5,.3],['#e04b47',-.15,.28],['#7dbb5e',.2,.3],['#f0a53e',-.7,-.15],['#e04b47',-.3,-.2],['#7dbb5e',.05,-.2],['#e04b47',.4,-.1]];
  for(const [c,x,z] of fruit){g.add(part(sph(.19),c,{p:[x,1.12,z],edge:.05}),part(cyl(.012,.012,.07,6),'#5a3c24',{p:[x,1.3,z],edge:0}),part(sph(.05),'#5fa04e',{p:[x+.05,1.3,z],s:[1.4,.4,.8],edge:.06}));}
  const bc=new THREE.CatmullRomCurve3([V(0,0,0),V(.12,-.2,.03),V(.2,-.45,.02),V(.18,-.7,0)]);
  for(let i=0;i<5;i++){const b=part(new THREE.TubeGeometry(bc,16,.045,10),'#f1d24b',{p:[.8+i*.035,1.55,.05+i*.05],r:[0,.2*i,.05*i],edge:.08});g.add(b);}
  g.add(part(box(.55,.38,.5),woodL,{p:[.9,1.16,-.28],r:[0,.3,0],edge:.04}));
  // hanging lantern bulb and scale
  g.add(part(cyl(.006,.006,.4,6),iron,{p:[0,3.2,.4],edge:0}),part(sph(.09),'#fff0b8',{p:[0,2.98,.4],edge:.06,mat:new THREE.MeshBasicMaterial({color:'#fff0b8'})}));
  g.add(part(cyl(.006,.006,.5,6),iron,{p:[-.7,3.1,.45],edge:0}),part(new THREE.TorusGeometry(.18,.02,8,24),iron,{p:[-.7,2.78,.45],r:[Math.PI/2,0,0],edge:.05}));
  g.add(flat(3.2,1.7,'#2a2118',.3,[.2,.012,0],[-Math.PI/2,0,0]));
  return g;
}

function setup(scene){
  scene.background=new THREE.Color('#bfe0ea');scene.fog=new THREE.Fog('#d9ecee',34,95);
  scene.add(sky(),clouds(),environment());
  const o=kariton();o.position.set(4.4,0,2.2);o.rotation.y=-.45;o.scale.setScalar(.9);scene.add(o);
  scene.add(new THREE.HemisphereLight('#fff1d6','#86a8a0',.95));
  const key=new THREE.DirectionalLight('#fff0cf',2.2);key.position.set(7,11,9);key.castShadow=true;key.shadow.mapSize.set(2048,2048);
  Object.assign(key.shadow.camera,{left:-16,right:16,top:16,bottom:-16,near:1,far:50});key.shadow.radius=5;key.shadow.bias=-.0003;key.shadow.normalBias=.03;scene.add(key);
  const rim=new THREE.DirectionalLight('#bfe0ff',1.2);rim.position.set(-7,6,-9);scene.add(rim);
}
export const gateWorld={key:'gate',setup,camera:{position:[1.3,2.0,10.4],target:[.9,1.7,0],fov:40}};

// The cut-out picture: a fixed window around one figure standing at x=0, 3.6 by 5.2 flat-stage units, feet 0.4 above the bottom; `scale` sets how big that is in the 3D world.
export const CUT={w:288,h:416,zoom:80,width:3.6,height:5.2,foot:.4,centerY:2.2,scale:.55};
/** Draws one frame of the gate shot: the world plus each character, in the project's chosen character style, standing in it. */
export function drawGate(ctx,w,h,stick,seconds,time){
  const {figures}=buildStage(stick.stage,stick.designs,stick.style,time,seconds,stick.speech??[],w,h,true);
  // Option under test: redraw each figure's pose only this many times a second, staggered so each frame redraws about the same number of figures. A figure's place still moves every frame.
  const rate=stick.stage.gateFigureFps,at=new Map(),n=figures.length;
  const posed=figures.map((f,i)=>{
    if(!rate)return f;
    const tf=Math.max(0,Math.floor(time*rate-i/n))/rate;
    if(!at.has(tf))at.set(tf,buildStage(stick.stage,stick.designs,stick.style,tf,seconds,stick.speech??[],w,h,true).figures);
    return at.get(tf)[i];
  });
  // A figure picture only needs about as many pixels as it covers on screen, so a small preview draws small pictures.
  const q=Math.min(1,Math.max(.4,h/720)),pw=Math.round(CUT.w*q),ph=Math.round(CUT.h*q);
  const cutouts=figures.map((f,i)=>({
    id:f.id,position:[f.x,0,f.actor.gateZ??3.4-(i%3)*1.2],width:CUT.width*CUT.scale,height:CUT.height*CUT.scale,foot:CUT.foot*CUT.scale,
    key:stick.style+'|'+pw+'|'+f.id+'|'+posed[i].key,
    picture:{w:pw,h:ph,zoom:CUT.zoom*q,centerY:CUT.centerY,nodes:posed[i].nodes},
  }));
  renderWorld3d(ctx,w,h,{...gateWorld,shadows:stick.stage.gateShadows!==false,cutouts});
}
