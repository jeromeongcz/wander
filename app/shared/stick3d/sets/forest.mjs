/** A forest: ground, a path, many trees and bushes placed by a fixed formula, logs and hills. */
import {THREE,part,sph,cap,box,cyl,flat}from '../kit.mjs';
const pine=(h,c)=>{const g=new THREE.Group();g.add(part(cyl(.14,.2,h*.3,10),'#6a4c33',{p:[0,h*.15,0],edge:.05}));
  for(let i=0;i<3;i++)g.add(part(new THREE.ConeGeometry(1.1-i*.28,h*.42,12),c,{p:[0,h*.42+i*h*.22,0],edge:.025}));return g;};
const round=(h,c)=>{const g=new THREE.Group();g.add(part(cyl(.16,.24,h*.55,10),'#7d5b3e',{p:[0,h*.27,0],edge:.05}));
  for(const [x,y,z,r] of [[0,h*.85,0,.95],[-.6,h*.65,.1,.72],[.58,h*.68,-.1,.78]])g.add(part(sph(r),c,{p:[x,y,z],edge:.02}));return g;};
export function forest(){
  const g=new THREE.Group(),greens=['#4f8a56','#5f9a5a','#3f7a50','#6aa763'];
  g.add(part(box(90,.2,60),'#8cc07a',{p:[0,-.1,-14],edge:0,shadow:false}));
  g.add(flat(7,34,'#d9c79a',.95,[1.2,.014,-9],[-Math.PI/2,0,0]));
  for(let i=0;i<34;i++){
    const x=-22+((i*7.31)%44),z=-1.2-((i*5.17)%26),h=3+(i%5)*.9,t=(i%3===0?round:pine)(h,greens[i%4]);
    if(Math.abs(x-1.2)<2.2&&z>-12)continue;
    t.position.set(x,0,z);g.add(t);
  }
  for(let i=0;i<9;i++){const b=new THREE.Group();for(const [x,y,r] of [[0,.35,.5],[.45,.28,.38],[-.42,.3,.4]])b.add(part(sph(r),greens[(i+1)%4],{p:[x,y,0],edge:.03}));b.position.set(-9+i*2.4,0,-.4-(i%3)*.7);g.add(b);}
  g.add(part(cap(.28,2.4),'#7d5b3e',{p:[-3.4,.3,-1.4],r:[0,0,Math.PI/2],edge:.04}),part(cap(.24,1.8),'#6a4c33',{p:[5.6,.26,-2.2],r:[0,.5,Math.PI/2],edge:.04}));
  for(const [x,z,r,c] of [[-18,-34,16,'#8fbd9a'],[10,-38,20,'#86b794'],[30,-30,14,'#98c4a4']])g.add(part(sph(r),c,{p:[x,-r*.55,z],edge:0,shadow:false}));
  return g;
}
