/** The village set: houses, a store, trees, a lamp, a fence, a road and hills, as the approved Sculpted Line sample. */
import {THREE,part,sph,cap,box,cyl,flat,V}from '../kit.mjs';
function gableHouse(w,h,d,wall,roof,trim){
  const g=new THREE.Group();
  g.add(part(box(w+.14,.28,d+.14),'#a49a8c',{p:[0,.14,0],edge:.012}));
  g.add(part(box(w,h,d),wall,{p:[0,h/2+.2,0],edge:.012}));
  // roof: two slabs and gable ends
  const rise=h*.45,half=d/2+.35,ang=Math.atan2(rise,d/2);const len=Math.hypot(rise,half)*1.0;
  for(const s of [-1,1])g.add(part(box(w+.7,.12,len),roof,{p:[0,h+.2+rise/2+.05,s*half/2],r:[s*ang,0,0],edge:.02}));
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
  const pl=new THREE.PointLight('#ffd98a',7,8,1.8);pl.position.set(0,3.4,0);g.add(pl);return g;}
function flowerBed(n=6,w=2.2){const g=new THREE.Group();g.add(part(box(w,.18,.6),'#8a5e3e',{p:[0,.09,0],edge:.04}));
  for(let i=0;i<n;i++){const x=-w/2+.2+i*(w-.4)/(n-1);g.add(part(cyl(.012,.012,.3,6),'#4f8a4a',{p:[x,.3,0],edge:0}),part(sph(.09),['#e8567a','#f5c84c','#fff','#ff8a5b'][i%4],{p:[x,.5,0],edge:.06}));}return g;}
/** Windows are lit from inside once it is dark. */
export function lightWindows(root,time){
  if(time!=='night'&&time!=='sunset')return root;
  root.traverse(o=>{if(o.isMesh&&o.material.isMeshToonMaterial&&['f8e3a0','bfe3f0'].includes(o.material.color.getHexString()))o.material=new THREE.MeshBasicMaterial({color:time==='night'?'#ffd98a':'#ffe6ae'});});
  return root;
}
export function village(time){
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
  for(const [x,z,s,c] of [[-9,-1.8,1.1,'#5f9a5a'],[.1,-2,.8,'#6aa763'],[5,-1.4,.9,'#58914f'],[-2.4,-8,1.4,'#5f9a5a'],[11,-7,1.3,'#6aa763'],[-12.5,-6,1.5,'#58914f']]){const t=tree(3.2*s,c);t.position.set(x,0,z);root.add(t);}
  for(const [x,z,s] of [[-7.2,-1.2,1],[-1.2,-1.8,.9],[5.2,-1.6,1.1],[9.5,-.4,.8]]){const b=bush(s);b.position.set(x,0,z);root.add(b);}
  const l=lamp();l.position.set(-1.9,0,-.85);root.add(l);
  for(let i=0;i<8;i++)root.add(part(box(.13,.8,.08),'#f1e8d6',{p:[-10.6+i*.55,.4,-.45],edge:.06}),part(new THREE.ConeGeometry(.09,.16,4),'#f1e8d6',{p:[-10.6+i*.55,.88,-.45],r:[0,Math.PI/4,0],edge:.06}));
  root.add(part(box(4.3,.1,.1),'#f1e8d6',{p:[-8.45,.55,-.45],edge:.05}));
  const fb=flowerBed();fb.position.set(-2.6,0,-1.3);root.add(fb);
  for(const [x,z,r] of [[1.2,-.9,.3],[2.1,-1.7,.3],[3.0,-2.3,.28]])root.add(part(cyl(r,r,.05,20),'#b9ae9d',{p:[x,.03,z],edge:.05,shadow:false}));
  // layered hills with haze
  for(const [x,z,r,c] of [[-18,-34,16,'#a9cdb0'],[10,-38,20,'#9fc6a8'],[30,-30,14,'#afd2b4'],[-4,-26,11,'#8fbd9a'],[18,-22,9,'#86b794'],[-22,-20,8,'#86b794']])root.add(part(sph(r),c,{p:[x,-r*.55,z],edge:0,shadow:false,mat:new THREE.MeshBasicMaterial({color:time==='night'?new THREE.Color(c).multiplyScalar(.22):time==='sunset'?new THREE.Color(c).multiply(new THREE.Color('#e0a58c')):c})}));
  return lightWindows(root,time);
}
/** The sky has colours of its own for every hour, instead of a blue one seen through a filter. */
const skies={morning:['#8fc8e6','#f6e2c4','#fff1d8'],day:['#7fc3e8','#bfe3ef','#f9efd6'],midday:['#5fb2e6','#a8daf0','#e8f4ec'],afternoon:['#8fbcd8','#e2dcc0','#ffe6ae'],sunset:['#b3a0d6','#ffc4a2','#ffe4bd'],night:['#2f3c76','#4d5a9c','#737fbb']};
function sky(time='day'){
  const [a,b,c0]=skies[time]??skies.day,geo=new THREE.SphereGeometry(90,32,16),col=[];const top=new THREE.Color(a),mid=new THREE.Color(b),bot=new THREE.Color(c0);
  const p=geo.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i)/90;const c=y>0?mid.clone().lerp(top,Math.min(1,y*1.6)):bot.clone().lerp(mid,Math.min(1,(y+.35)*3));col.push(c.r,c.g,c.b);}
  geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide,fog:false}));
  if(time!=='night'&&time!=='sunset')return m;
  const g=new THREE.Group(),flatly=color=>new THREE.MeshBasicMaterial({color,fog:false});g.add(m);
  const orb=new THREE.Mesh(new THREE.CircleGeometry(time==='night'?3:4.2,40),flatly(time==='night'?'#f6f0d6':'#ffe2a0'));orb.position.set(time==='night'?19:-22,time==='night'?24:9,-62);g.add(orb);
  // The same stars every night, so they never twinkle by accident between two frames.
  if(time==='night'){const star=new THREE.CircleGeometry(.16,6),light=flatly('#e8ecff');for(let i=0;i<70;i++){const s=new THREE.Mesh(star,light);s.position.set(-58+(i*37.7)%116,13+(i*13.3)%34,-64);s.scale.setScalar(.7+(i%4)*.3);g.add(s);}}
  return g;
}
function clouds(){const g=new THREE.Group();
  for(const [x,y,z,s] of [[-14,16,-40,1.2],[10,19,-44,1.5],[26,14,-36,1],[-30,13,-38,.9]]){const c=new THREE.Group();
    for(const [dx,dy,r] of [[0,0,3],[3.2,-.4,2.4],[-3.1,-.5,2.3],[1.4,1.4,2.2],[-1.2,1,1.9]])c.add(part(sph(r),'#ffffff',{p:[dx,dy,0],s:[1,.72,.8],edge:0,shadow:false,mat:new THREE.MeshBasicMaterial({color:'#ffffff'})}));
    c.position.set(x,y,z);c.scale.setScalar(s);g.add(c);}return g;}
export {sky,clouds};
