/** A location designed for the story, built as real scenery: its flat shapes are sorted into furniture, things on the wall and lamps, and given depth. */
import * as THREE from 'three';
import {part,box,limb} from './kit.mjs';
import {WORLD_SCALE} from './layout.mjs';
import {gradeColor} from './look-apply.mjs';
import {tileColor} from '../stick/paint.mjs';
import {boxOf,dressPlace,shellOf} from '../stick/dressing.mjs';

/** World units per unit of the drawing: furniture in proportion to the people beside it. */
const S=WORLD_SCALE*1.12,INDOOR=['room','school'];
/** The wall stands behind the deepest person or thing. */
export function backdropFor(place,stage,streetZ){
  const depths=[3,...(stage.crowd?[4]:[]),...['actors','props','objects'].flatMap(k=>(stage[k]??[]).map(x=>x.depth)),...(stage.actions??[]).map(a=>a.targetDepth)].filter(Number.isFinite);
  const z=streetZ-Math.max(...depths)-2.4;
  return {key:place.key+'|'+z,z};
}
const width=b=>b[2]-b[0],height=b=>b[3]-b[1],join=(a,b)=>[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])];
const holds=(a,b,by=.4)=>b[0]>=a[0]-by&&b[2]<=a[2]+by&&b[1]>=a[1]-by&&b[3]<=a[3]+by;
// Shapes that touch belong together, unless one is simply drawn across the other, as a chair in front of a table is.
const near=(a,b,by=.06)=>a[0]<=b[2]+by&&b[0]<=a[2]+by&&a[1]<=b[3]+by&&b[1]<=a[3]+by&&(holds(a,b)||holds(b,a)||Math.min(a[3],b[3])-Math.max(a[1],b[1])<=.36||Math.min(a[2],b[2])-Math.max(a[0],b[0])<=.06);
/** Sorts a place's shapes: the wall and floor colours, marks painted on the wall, and groups of shapes that touch, each one thing. */
export function sortPlace(shapes){
  const wide=shapes.filter(s=>s.type==='rect'&&width(boxOf(s))>=20),shell=shellOf(shapes),wall=shell.wall?.color??'#d9d2c4',floor=shell.floor?.color??'#9a9184',painted=[],groups=[];
  shapes.forEach((shape,order)=>{
    const b=boxOf(shape);
    if(wide.includes(shape)||(shape.type==='line'&&(width(b)>=16||b[3]<=.3&&b[1]<-.5)))return;
    // Patterns, beams of light and other marks as large as the wall belong to it.
    if(shape.type==='line'&&(height(b)>6&&width(b)<.2&&b[1]<=.1||width(b)>9)||shape.type!=='line'&&width(b)>9&&height(b)>6){painted.push({shape,box:b,order});return;}
    const item={shape,box:b,order},touching=groups.filter(g=>g.some(i=>near(i.box,b)));
    if(!touching.length)groups.push([item]);
    else{touching[0].push(item,...touching.slice(1).flat());for(const g of touching.slice(1))groups.splice(groups.indexOf(g),1);}
  });
  return {wall,floor,painted,things:groups.map(items=>{
    items.sort((a,b)=>a.order-b.order);
    const at=items.map(i=>i.box).reduce(join),lamp=items.some(i=>i.shape.glow)&&at[1]>2&&items.some(i=>height(i.box)>1.2&&width(i.box)<.25);
    return {items,box:at,low:at[1]<-.3&&at[3]<1.3,kind:lamp?'lamp':at[1]<=.35?'standing':'hanging'};
  })};
}
const outline=({type,points:p})=>{
  if(type==='ellipse')return Array.from({length:24},(_,i)=>{const a=i/24*Math.PI*2;return [p[0]+Math.abs(p[2])*Math.cos(a),p[1]+Math.abs(p[3])*Math.sin(a)];});
  return Array.from({length:p.length/2},(_,i)=>[p[i*2],p[i*2+1]]);
};
/** Painted letters on a sign. White on clear, so the look can still colour them. */
function letters(text,color,w,h,at){
  const c=document.createElement('canvas');c.width=512;c.height=Math.max(16,Math.round(512*h/w));
  const ctx=c.getContext('2d'),size=c.height*.82;ctx.font=`bold ${size}px Arial, sans-serif`;
  ctx.font=`bold ${Math.max(1,Math.floor(size*Math.min(1,c.width*.97/Math.max(1,ctx.measureText(text).width))))}px Arial, sans-serif`;
  ctx.fillStyle='#ffffff';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,c.width/2,c.height/2);
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color,map,transparent:true,depthWrite:false}));m.material.userData.keep=true;m.position.set(...at);m.renderOrder=.1;return m;
}
function solid(shape,[x0,y0],depth,front,{edge=.03,shadow=true}={}){
  const {type,color}=shape,b=boxOf(shape),w=Math.max(.02,width(b)*S),h=Math.max(.02,height(b)*S),x=((b[0]+b[2])/2-x0)*S,y=((b[1]+b[3])/2-y0)*S,mat=shape.glow?new THREE.MeshBasicMaterial({color}):undefined;
  // The dark edge is a slightly larger copy, so it is measured against the size of the thing.
  const rim=edge&&Math.min(w,h)>.07?Math.min(.12,edge/Math.min(w,h)):0;
  if(type==='text'||type==='line'){
    if(type==='text')return [letters(shape.text,color,w,h,[x,y,front+.02])];
    const p=outline(shape).map(([u,v])=>[(u-x0)*S,(v-y0)*S,front+.012]),r=Math.max(.008,(shape.width??.05)*S*.5);
    return p.slice(1).map((q,i)=>limb(p[i],q,r,color,0));
  }
  if(type==='rect')return [part(box(w,h,depth),color,{p:[x,y,front-depth/2],edge:rim,shadow,mat})];
  const form=new THREE.Shape(outline(shape).map(([u,v])=>new THREE.Vector2((u-(b[0]+b[2])/2)*S,(v-(b[1]+b[3])/2)*S))),geo=new THREE.ExtrudeGeometry(form,{depth,bevelEnabled:false,curveSegments:1});geo.translate(0,0,-depth/2);
  return [part(geo,color,{p:[x,y,front-depth/2],edge:rim,shadow,mat})];
}
/** One thing from its shapes, each a hair in front of the one before; in a drawing of hundreds they come closer together, so the last never reaches the people. Bodies get its full depth, what is drawn on a body becomes a thin piece on its front, and a table leg becomes a leg at the front and one at the back. */
function build(thing,depth){
  const g=new THREE.Group(),{items,box:at}=thing,lift=.0048*Math.min(1,100/items.length),origin=[(at[0]+at[2])/2,thing.kind==='standing'?Math.min(thing.low?at[1]:Math.max(0,at[1]),.35):at[1]],bodies=[];
  items.forEach(({shape:drawn,box:full},i)=>{
    // Nothing goes through the floor.
    if(thing.kind==='standing'&&!thing.low&&full[3]<=.05&&full[1]<-.05)return;
    const cut=thing.kind==='standing'&&!thing.low&&full[1]<0&&drawn.type==='rect',b=cut?[full[0],0,full[2],full[3]]:full,shape=cut?{...drawn,points:b}:drawn;
    const on=bodies.find(o=>b[0]>=o.box[0]-.08&&b[2]<=o.box[2]+.08&&b[1]>=o.box[1]-.08&&b[3]<=o.box[3]+.08),step=lift*(i+1);
    if(on||shape.type==='line'){g.add(...solid(shape,origin,Math.min(.06,depth),(on?.front??depth/2)+.03+step,{edge:.018,shadow:false}));return;}
    const thin=width(b)*S,tall=height(b);
    if(thing.kind==='standing'&&shape.type==='rect'&&thin<.36&&tall>.8&&depth>.5&&width(at)>1){
      const t=Math.min(.16,Math.max(.09,thin));
      for(const z of [depth/2-t/2-.02,-depth/2+t/2+.02])g.add(...solid(shape,origin,t,z+t/2));
      return;
    }
    // Small things on top of furniture stand in the middle of it.
    const small=thing.kind==='standing'&&b[1]>.5&&width(b)<1.3&&height(b)<1.6&&bodies.length,d=small?Math.min(depth*.6,Math.max(.08,thin*.8)):depth;
    g.add(...solid(shape,origin,d,d/2+step*(small?0:1)));bodies.push({box:b,front:d/2+step});
  });
  return g;
}
/** What a place drawn from a picture has lying on its ground or floor: a path, puddles, grass, a mat. What is drawn on a thing that stands across the floor line belongs to that thing. */
export function floorArt(shapes){
  const across=shapes.map(boxOf).filter(b=>b[3]>.05&&b[1]<-.3&&width(b)<20);
  return shapes.filter(s=>{const b=boxOf(s);return s.type!=='text'&&b[3]<=.05&&b[1]<-.3&&!(s.type==='rect'&&width(b)>=20)&&!across.some(o=>holds(o,b,.05));});
}
/** The drawing shows the ground in perspective; this turns a drawn point back into its spot on the ground, and how much smaller things are there than drawn. */
const onGround=(x,y)=>{const k=1/(1+Math.max(0,-y)*.6);return {x:x*S*k,z:14*(1-k),k};};
/** Lays them on the ground in the order they were drawn, without thickness. Plants that sway stand up where they grow. */
function groundSet(shapes,z){
  const g=new THREE.Group();
  shapes.forEach((shape,i)=>{
    const b=boxOf(shape),w=(shape.width||.05)/2;
    if(shape.type==='polygon'&&shape.ambient==='sway'){
      const at=onGround((b[0]+b[2])/2,b[1]),tuft=new THREE.Group();tuft.add(...solid(shape,[(b[0]+b[2])/2,b[1]],.03,.015,{edge:0}));
      tuft.scale.setScalar(at.k);tuft.position.set(at.x,0,z+at.z+i*.0004);g.add(tuft);return;
    }
    const p=outline(shape),pieces=shape.type==='rect'?[[[b[0],b[1]],[b[2],b[1]],[b[2],b[3]],[b[0],b[3]]]]:shape.type!=='line'?[p]:p.slice(1).map((q,j)=>{
      const [a,c]=[p[j],q],n=Math.hypot(c[0]-a[0],c[1]-a[1])||1,u=(c[0]-a[0])/n*w,v=(c[1]-a[1])/n*w;
      return [[a[0]-u-v,a[1]-v+u],[c[0]+u-v,c[1]+v+u],[c[0]+u+v,c[1]+v-u],[a[0]-u+v,a[1]-v-u]];
    });
    for(const piece of pieces){
      const m=part(new THREE.ShapeGeometry(new THREE.Shape(piece.map(([x,y])=>{const at=onGround(x,y);return new THREE.Vector2(at.x,-at.z);}))),shape.color,{p:[0,.012,z],r:[-Math.PI/2,0,0],edge:0,shadow:false}),top=m.children[0];
      top.material.depthWrite=false;top.renderOrder=.01+i*1e-5;g.add(m);
    }
  });
  return g;
}
/** Boards or tiles in the floor's own colour, so the ground shows the depth of the room. */
function floorPattern(color,indoor,grade,tiles){
  const c=gradeColor(new THREE.Color(color),grade??{}),px=(k)=>{const q=c.clone().multiplyScalar(k);return [q.r,q.g,q.b].map(v=>Math.round(Math.min(1,v)**(1/2.2)*255));},n=128,data=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const row=Math.floor(y/32),shift=row%2*32,seam=y%32<1||(x+shift)%64<1,board=((row*7+Math.floor((x+shift)/64)*3)%5-2)*.018,k=!indoor?1:tiles?(x%32<1||y%32<1?.82:(Math.floor(x/32)+row)%2?1.04:.93):seam?.8:1+board;
    data.set([...px(k),255],(y*n+x)*4);
  }
  const t=new THREE.DataTexture(data,n,n,THREE.RGBAFormat);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.repeat.set(16,10);t.needsUpdate=true;return t;
}
/** A look that makes colours stronger would turn the greens of a picture neon, so a place drawn from one goes in calmer and comes out near its own colours. In a room only greens and blues do: wood stays warm. */
const CALM={sat:.58,mul:.88};
const calmed=({photo,shapes},look,indoor)=>!photo||!(look.grade?.sat>1)?shapes:shapes.map(s=>{
  const c=new THREE.Color(s.color);return s.glow||indoor&&c.r>=Math.max(c.g,c.b)?s:{...s,color:'#'+gradeColor(c,CALM).getHexString()};
});
export function placeSet(place,at,{environment='room',time='day',look={}}={}){
  const {tiles}=place,all=calmed(place,look,INDOOR.includes(environment)),lying=place.photo?floorArt(all):[];
  const g=new THREE.Group(),{z}=at,indoor=INDOOR.includes(environment),{wall,floor,painted,things}=sortPlace(dressPlace(lying.length?all.filter(s=>!lying.includes(s)):all,environment)),dark=time==='night'||time==='sunset';
  const ground=part(box(80,.2,40),'#ffffff',{p:[0,-.1,z+20],edge:0,shadow:false});ground.children[0].material.map=floorPattern(tiles?tileColor(floor,wall):floor,indoor,look.grade,tiles);ground.children[0].material.userData.keep=true;
  g.add(ground,part(box(90,40,.1),wall,{p:[0,20,z-.05],edge:0,shadow:false,...(indoor?{}:{mat:new THREE.MeshBasicMaterial({color:wall})})}));
  g.add(groundSet(lying,z));
  if(indoor){
    g.add(part(box(80,.32,.09),tint(wall,.72),{p:[0,.16,z+.05],edge:0,shadow:false}));
    for(const s of [-1,1])g.add(part(box(.2,40,30),tint(wall,.93),{p:[s*20*S,20,z+15],edge:0,shadow:false}));
  }
  painted.forEach(({shape},i)=>{for(const o of solid({...shape,glow:false,color:shape.glow?tint(wall,1.04):shape.color},[0,0],.004,.012+i/painted.length*.006,{edge:0,shadow:false})){o.position.z+=z;g.add(o);}});
  let lights=0;
  things.forEach((thing,i)=>{
    const {box:b,kind}=thing,w=width(b)*S,cx=(b[0]+b[2])/2*S;
    // What was drawn below the floor line was meant nearer to us.
    const below=thing.low?-b[1]*S:0,depth=kind==='standing'?Math.min(1.5,Math.max(.3,Math.min(w*.45,.35+w*.3))):kind==='lamp'?.5:indoor?.1:.05,made=build(thing,depth);
    if(kind==='standing')made.position.set(cx,below?0:Math.max(0,Math.min(b[1],.35))*S,z+depth/2+.06+(i%3)*.01+(below?1.5+below*.5:0));
    else if(kind==='lamp')made.position.set(cx,b[1]*S,z+1.7);
    else made.position.set(cx,b[1]*S,z+depth/2+.02+(i%4)*.004);
    g.add(made);
    const glow=thing.items.find(o=>o.shape.glow);
    if(glow&&dark&&width(glow.box)<4&&lights<3){
      lights++;const p=new THREE.PointLight('#ffcf8a',time==='night'?5:2,9,1.5);p.position.set((glow.box[0]+glow.box[2])/2*S,(glow.box[1]+glow.box[3])/2*S-.15,made.position.z+(kind==='lamp'?.3:.9));g.add(p);
    }
  });
  return g;
}
const tint=(c,by)=>'#'+new THREE.Color(c).multiplyScalar(by).getHexString();
