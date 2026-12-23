/** A dark city street for Neon Silhouette: wet road, building fronts with lit windows and neon signs, a lamp. */
import {THREE,part,box,cyl,flat}from '../kit.mjs';
const glow=c=>new THREE.MeshBasicMaterial({color:c});
export function street(){
  const g=new THREE.Group();
  g.add(part(box(90,.2,60),'#20222e',{p:[0,-.1,-14],edge:0,shadow:false}));
  g.add(part(box(80,.24,5),'#2a2d3c',{p:[0,-.08,1.8],edge:0,shadow:false}));
  for(let i=0;i<9;i++){const w=3.4+(i%3)*.8,h=6+(i*7%5)*1.5,x=-17+i*4.4;
    g.add(part(box(w,h,3),['#2b2f45','#262a3d','#322d44'][i%3],{p:[x,h/2,-5-(i%2)*1.2],edge:0}));
    for(let r=0;r<Math.floor(h/1.6);r++)for(let c=0;c<2;c++)if((r*3+c*5+i)%3)g.add(part(box(.6,.7,.05),(r+i)%4===0?'#ff6ec7':'#ffd77a',{p:[x-.7+c*1.4,1.3+r*1.5,-5-(i%2)*1.2+1.53],edge:0,shadow:false,mat:glow((r+i)%4===0?'#ff6ec7':'#ffd77a')}));}
  g.add(part(box(3,.9,.12),'#ff2d95',{p:[-5,4.4,-3.4],edge:0,shadow:false,mat:glow('#ff2d95')}),part(box(2.4,.7,.12),'#22d3ee',{p:[6,3.6,-3.4],edge:0,shadow:false,mat:glow('#22d3ee')}));
  g.add(part(cyl(.06,.09,3.6,12),'#14151d',{p:[2,1.8,-.4],edge:0}),part(box(.5,.3,.5),'#bfeaff',{p:[2,3.7,-.4],edge:0,shadow:false,mat:glow('#bfeaff')}));
  g.add(flat(8,3,'#ff2d95',.12,[-5,.02,1.8],[-Math.PI/2,0,0]),flat(8,3,'#22d3ee',.12,[6,.02,1.8],[-Math.PI/2,0,0]));
  return g;
}
