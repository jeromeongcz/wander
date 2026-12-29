/** Paints a stage onto a 2D canvas with soft shading, patterns and wood grain. The same nodes as the flat renderer, back to front, plus `art`: drawings written as paths. */
import {defocus,finishPerson,sheet,smooth} from './cinema-look.mjs';
const INK='#2a1424';
const channel=(c,i)=>parseInt(c.slice(1+i*2,3+i*2),16);
export const blend=(c,d,k)=>'#'+[0,1,2].map(i=>Math.round(channel(c,i)*(1-k)+channel(d,i)*k).toString(16).padStart(2,'0')).join('');
export const light=(c,k)=>blend(c,'#fff6e2',k),dark=(c,k)=>blend(c,'#1a0a1c',k);
export const luma=c=>.3*channel(c,0)+.59*channel(c,1)+.11*channel(c,2);
export const wooden=c=>{const [r,g,b]=[0,1,2].map(i=>channel(c,i));return r>70&&r<215&&r>g*1.18&&g>b*1.08&&g<r*.85;};
/** Tiles are never brown boards: a floor given in wood takes a pale tone of the wall. */
export const tileColor=(floor,wall)=>wooden(floor)?blend(wall??floor,'#eef0ea',.55):floor;
const alpha=(c,a)=>a===undefined||a>=1?c:`rgba(${channel(c,0)},${channel(c,1)},${channel(c,2)},${a})`;

const paths=new Map();
function pathOf(d){let p=paths.get(d);if(!p){if(paths.size>900)paths.clear();p=new Path2D(d);paths.set(d,p);}return p;}
/** Cloth: small tiles drawn once for each pair of colours. */
const tiles=new Map(),TILE=128;
function tile(kind,a,b){
  const key=[kind,a,b].join();if(tiles.has(key))return tiles.get(key);
  const c=document.createElement('canvas');c.width=c.height=TILE;const x=c.getContext('2d'),dot=(u,v,r,f)=>{x.fillStyle=f;x.beginPath();x.arc(u,v,r,0,7);x.fill();};
  if(kind==='stripe'){x.fillStyle=a;x.fillRect(0,TILE*.34,TILE,TILE*.34);}
  if(kind==='dots')for(const [u,v] of [[32,32],[96,96]])dot(u,v,13,a);
  if(kind==='check'){x.globalAlpha=.5;x.fillStyle=a;x.fillRect(0,0,TILE/2,TILE);x.fillRect(0,0,TILE,TILE/2);}
  if(kind==='plaid'){x.globalAlpha=.45;x.fillStyle=a;x.fillRect(0,44,TILE,34);x.fillRect(44,0,34,TILE);x.globalAlpha=.8;x.fillStyle=b;x.fillRect(0,100,TILE,6);x.fillRect(100,0,6,TILE);}
  if(kind==='flower')for(const [u,v,f] of [[32,34,a],[96,98,b]]){for(let i=0;i<5;i++)dot(u+13*Math.cos(i*1.2566),v+13*Math.sin(i*1.2566),9.5,f);dot(u,v,7,'#f2b134');}
  // Split bamboo, woven over and under.
  if(kind==='weave')for(let i=0;i<4;i++)for(let j=0;j<4;j++){const flat=(i+j)&1,u=i*32,v=j*32;x.globalAlpha=1;x.fillStyle=b;x.fillRect(u,v,32,32);for(let k=0;k<3;k++){x.globalAlpha=k===1?1:.82;x.fillStyle=a;if(flat)x.fillRect(u+1,v+2+k*10,30,8);else x.fillRect(u+2+k*10,v+1,8,30);}}
  // Amakan: strips of split bamboo laid in a herringbone; turned by an eighth it runs in the zigzag of a real wall.
  if(kind==='amakan'){x.fillStyle=b;x.fillRect(0,0,TILE,TILE);const strip=(u,v,w,h,i)=>{for(const du of [0,-TILE])for(const dv of [0,-TILE]){x.globalAlpha=.7+(i*5%4)*.1;x.fillStyle=a;x.fillRect(u+du+1,v+dv+1,w-2,h-2);x.globalAlpha=.3;x.fillStyle='#ffffff';x.fillRect(u+du+2,v+dv+2,w>h?w-4:3,w>h?3:h-4);}};for(let i=0;i<8;i++){strip(i*16,i*16,64,16,i);strip(i*16,(i+1)%8*16,16,64,i+3);}}
  // Rough cloth: short threads one way and the other, the same every time.
  if(kind==='fiber'){let seed=7;const next=()=>(seed=(seed*16807)%2147483647)/2147483647;x.lineWidth=1.2;for(let i=0;i<430;i++){const u=next()*TILE,v=next()*TILE,l=3+next()*7,t=(i%2?.55:-.7)+next()*.5,du=Math.cos(t)*l,dv=Math.sin(t)*l;x.strokeStyle=i%3?a:b;x.globalAlpha=.08+next()*.14;for(const p of [0,-TILE])for(const q of [0,-TILE]){x.beginPath();x.moveTo(u+p,v+q);x.lineTo(u+p+du,v+q+dv);x.stroke();}}}
  if(tiles.size>60)tiles.clear();
  tiles.set(key,c);return c;
}
/** A fill is a colour, a gradient `{l:[x1,y1,x2,y2]|q:[x,y,r],c:[[at,colour,alpha]]}`, or cloth `{p:kind,a,b,size,at,turn}`. */
function fillOf(ctx,f){
  if(typeof f==='string')return f;
  if(f.p){const p=ctx.createPattern(tile(f.p,f.a,f.b),'repeat'),k=(f.size??1)/TILE,c=k*Math.cos(f.turn??0),s=k*Math.sin(f.turn??0);p.setTransform(new DOMMatrix([c,s,-s,c,...(f.at??[0,0])]));return p;}
  const g=f.l?ctx.createLinearGradient(...f.l):ctx.createRadialGradient(f.q[0],f.q[1],0,f.q[3]??f.q[0],f.q[4]??f.q[1],f.q[2]);
  for(const [at,c,a] of f.c)g.addColorStop(at,alpha(c,a));
  return g;
}
export function drawItems(ctx,items){
  for(const i of items){
    if(!i)continue;
    if(Array.isArray(i)){drawItems(ctx,i);continue;}
    ctx.save();
    if(i.o!==undefined)ctx.globalAlpha*=i.o;
    if(i.m)ctx.transform(...i.m);
    if(i.clip)ctx.clip(pathOf(i.clip));
    if(i.g)drawItems(ctx,i.g);
    else if(i.t!==undefined){
      ctx.font=`${i.bold?'bold ':''}${i.size}px ${i.font??'Arial, sans-serif'}`;ctx.textAlign=i.align??'left';ctx.textBaseline=i.base??'alphabetic';
      if(i.s){ctx.lineJoin='round';ctx.lineWidth=i.w;ctx.strokeStyle=i.s;ctx.strokeText(i.t,i.x,i.y,i.max);}
      ctx.fillStyle=i.f;ctx.fillText(i.t,i.x,i.y,i.max);
    }else{
      const p=i.d?pathOf(i.d):new Path2D();
      if(i.e)p.ellipse(i.e[0],i.e[1],Math.max(0,i.e[2]),Math.max(0,i.e[3]),i.e[4]??0,0,Math.PI*2);
      if(i.r)p.roundRect(i.r[0],i.r[1],i.r[2],i.r[3],i.r[4]??0);
      if(i.f){ctx.fillStyle=fillOf(ctx,i.f);ctx.fill(p);}
      if(i.s){ctx.strokeStyle=fillOf(ctx,i.s);ctx.lineWidth=i.w;ctx.lineJoin=ctx.lineCap='round';ctx.stroke(p);}
    }
    ctx.restore();
  }
}

/** A designed shape gets light from the upper left, and brown boards their grain. */
function shaded(ctx,color,[x1,y1,x2,y2]){
  if(luma(color)<44||Math.min(x2-x1,y2-y1)<.07)return color;
  const g=ctx.createLinearGradient(x1,y2,mixed(x1,x2,.55),y1);
  g.addColorStop(0,light(color,.2));g.addColorStop(.45,color);g.addColorStop(1,dark(color,.24));return g;
}
const mixed=(a,b,k)=>a+(b-a)*k;
function grain(ctx,color,[x1,y1,x2,y2]){
  const w=x2-x1,h=y2-y1,along=w>=h,long=along?w:h,across=along?h:w,n=Math.min(7,Math.max(1,Math.floor(across/.2)));
  ctx.strokeStyle=dark(color,.5);ctx.globalAlpha*=.34;ctx.lineWidth=.022;ctx.lineCap='round';
  for(let i=0;i<n;i++){
    const v=(i+.5)/n*across,s=.045*(i%2?1:-1),q=(u,k)=>along?[x1+u*long,y1+v+k*s]:[x1+v+k*s,y1+u*long];
    ctx.beginPath();ctx.moveTo(...q(.04+.05*(i%3),0));ctx.bezierCurveTo(...q(.3,1),...q(.45,-1),...q(.62,.4));ctx.moveTo(...q(.7,-.3));ctx.lineTo(...q(.94-.06*(i%2),.2));ctx.stroke();
  }
}
const boxOf=points=>{const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];};
function one(ctx,n,rich){
  ctx.globalAlpha*=n.opacity??1;
  // A picture inside the picture: `view` is the middle and the height of what it shows, and how far it leans.
  if(n.kind==='window'){
    const [x1,y1,x2,y2]=n.box,k=(y2-y1)/n.view.h;ctx.beginPath();ctx.rect(x1,y1,x2-x1,y2-y1);ctx.clip();ctx.translate((x1+x2)/2,(y1+y2)/2);ctx.rotate(n.view.turn??0);ctx.scale(k,k);ctx.translate(-n.view.x,-n.view.y);
    rowsOnto(ctx,flatten(n.nodes).sort((a,b)=>a.z-b.z||a.i-b.i),rich);
    return;
  }
  if(n.kind==='art'){ctx.translate(n.x??0,n.y??0);if(n.rot)ctx.rotate(n.rot);ctx.scale(n.scale??1,-(n.scale??1));drawItems(ctx,n.items);return;}
  if(n.kind==='text'){
    ctx.translate(n.x,n.y);ctx.scale(1,-1);
    if(n.background){ctx.fillStyle=n.background;ctx.fillRect(-n.w/2,-n.h/2,n.w,n.h);}
    const size=n.h*(n.background?.39:.82);ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=n.color;ctx.font=`bold ${size*100}px Arial, sans-serif`;ctx.scale(.01,.01);ctx.fillText(n.text,0,0,n.w*97);return;
  }
  ctx.beginPath();
  if(n.kind==='oval'){
    if(n.rx<=0||n.ry<=0)return;
    ctx.ellipse(n.x,n.y,n.rx,n.ry,n.rot??0,0,Math.PI*2);
    if(rich&&luma(n.color)>=44&&Math.min(n.rx,n.ry)>.05&&(n.opacity??1)===1){const r=Math.max(n.rx,n.ry),g=ctx.createRadialGradient(n.x-n.rx*.3,n.y+n.ry*.35,0,n.x,n.y,r*1.05);g.addColorStop(0,light(n.color,.26));g.addColorStop(.55,n.color);g.addColorStop(1,dark(n.color,.26));ctx.fillStyle=g;}
    else ctx.fillStyle=n.color;
    ctx.fill();return;
  }
  if(n.kind==='capsule'){ctx.moveTo(...n.a);ctx.lineTo(...n.b);ctx.lineCap='round';ctx.lineWidth=n.width;ctx.strokeStyle=n.color;ctx.stroke();return;}
  n.points.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();
  if(!rich||(n.opacity??1)<1){ctx.fillStyle=n.color;ctx.fill();return;}
  const box=boxOf(n.points);ctx.fillStyle=shaded(ctx,n.color,box);ctx.fill();
  if(wooden(n.color)&&Math.min(box[2]-box[0],box[3]-box[1])>.16&&box[2]-box[0]<14){ctx.clip();grain(ctx,n.color,box);}
}
/** Only the drawings of one part of somebody, such as the arms, in the groups they are in. */
export const partOf=(nodes,part)=>nodes.flatMap(node=>{if(node.kind==='group'){const children=partOf(node.children,part);return children.length?[{...node,children}]:[];}return (node.part??'body')===part?[node]:[];});
/** Everything with its place and depth worked out, nearest last. Shapes at the same depth keep the order they were made in. */
export function flatten(nodes,m=[1,0,0,1,0,0],z=0,out=[],f,soft,alive){
  for(const n of nodes){
    const at=z+(n.z??0);
    if(n.kind!=='group'){out.push({n,m,z:at,i:out.length,...(f?{f}:{}),...(soft?{soft}:{}),...(alive?{alive}:{})});continue;}
    const c=Math.cos(n.rot??0),s=Math.sin(n.rot??0),sx=n.scale??1,sy=n.sy??sx,[a,b,p,q,e,dy]=m,x=n.x??0,y=n.y??0;
    const to=[(a*c+p*s)*sx,(b*c+q*s)*sx,(-a*s+p*c)*sy,(-b*s+q*c)*sy,a*x+p*y+e,b*x+q*y+dy];
    flatten(n.children,to,at,out,n.finish?{finish:n.finish,m:to}:f,n.soft??soft,n.alive??alive);
  }
  return out;
}
/** Paints rows from back to front. Parts of somebody who has a finish are painted together, so that it goes around the whole person. */
function rowsOnto(ctx,row,rich,cast,seen){
  const plain=(c,list)=>{for(const {n,m,f} of list){c.save();c.transform(...m);one(c,f&&n.kind==='art'?{...n,items:smooth(n.items)}:n,rich);c.restore();}};
  for(let i=0;i<row.length;){
    let j=i+1;while(j<row.length&&row[j].f===row[i].f)j++;
    if(row[i].f)finishPerson(ctx,row[i].f,row.slice(i,j),plain,cast,seen);else plain(ctx,row.slice(i,j));
    i=j;
  }
}
/** What was painted last, for pictures that are not handed an object of their own. */
const spare={};
/** `behind` lights the place by itself, before the people: `light(ctx)`, `apart` when they are among its things, `key` for the light it is in. `rich` lights every shape; without it only the drawings are painted that way. A picture that plays hands in the same `kept` object
 * for every frame: long rows of shapes that stay as they are, such as a house, are then painted once and laid down again. What is in a group with `soft` (0 to 1) is out of focus. */
export function paintNodes(ctx,w,h,view,nodes,rich=true,kept,behind){
  // Somebody who sits among the things of a room is painted in pieces; `seen` keeps those that are there already.
  const seen=behind?.apart?new Map():undefined,all=flatten(nodes).sort((a,b)=>a.z-b.z||a.i-b.i),onto=(c,row,from=view)=>{
    c.save();c.transform(from.zoom,0,0,-from.zoom,w/2-from.x*from.zoom,h/2+from.y*from.zoom);
    rowsOnto(c,row,rich,!!behind,seen);
    c.restore();
  },
  // While the camera leans in, what stands still is painted once as wide as it gets and laid down larger; whoever moves is painted anew, so people stay sharp.
  still=view.steady??view,frame=[w,h,still.x,still.y,still.zoom].join(),
  lay=(c,picture)=>{const k=view.zoom/still.zoom;c.drawImage(picture,w/2*(1-k)+(still.x-view.x)*view.zoom,h/2*(1-k)-(still.y-view.y)*view.zoom,w*k,h*k);},rows=(c,items,kept,frame,from=view)=>{
    for(const row of rowsOf(items,kept,frame)){
      if(!row.still){onto(c,row.items,from);continue;}
      if(!row.still.canvas){row.still.canvas=Object.assign(document.createElement('canvas'),{width:w,height:h});onto(row.still.canvas.getContext('2d'),row.items,still);}
      if(from===still)c.drawImage(row.still.canvas,0,0);else lay(c,row.still.canvas);
    }
  };
  const paint=(ctx,list,kept,store,background)=>{
    ctx.save();
    if(background){ctx.fillStyle=background;ctx.fillRect(0,0,w,h);}
    if(behind){
      // The place gets its own light before the people are put in: all that is far away at once, or, in a room they sit between the things of, every piece of it.
      const k=list.findIndex(o=>o.z>-.5),runs=[];
      if(behind.apart)for(const o of list){if(!runs.length||runs.at(-1).f!==o.f)runs.push({f:o.f,items:[]});runs.at(-1).items.push(o);}
      else runs.push({items:k<0?list:list.slice(0,k)},{f:true,items:k<0?[]:list.slice(k)});
      const lit=[frame,behind.key].join(),laid=store.laid??=[];
      runs.filter(r=>!r.f).forEach((run,i)=>{
        const old=laid[i],same=old?.frame===lit&&old.items.length===run.items.length&&run.items.every((o,j)=>alike(o,old.items[j]));run.canvas=old?.canvas??document.createElement('canvas');if(same)return;
        Object.assign(run.canvas,{width:w,height:h});const c=run.canvas.getContext('2d');if(!i&&background){c.fillStyle=background;c.fillRect(0,0,w,h);}
        // One thing that moves in a room must not cost the whole room: the rest of it is laid down again.
        const parts=old?.parts??{};rows(c,run.items,parts,lit,still);behind.light(c);laid[i]={frame:lit,items:run.items,canvas:run.canvas,parts};
      });
      for(const run of runs)if(run.canvas)lay(ctx,run.canvas);else onto(ctx,run.items);
    }
    else if(kept)rows(ctx,list,kept,frame);
    else onto(ctx,list);
    ctx.restore();
  };
  const bands=[];for(const o of all){const soft=o.soft??0;if(bands.at(-1)?.soft!==soft)bands.push({soft,items:[]});bands.at(-1).items.push(o);}
  if(!bands.some(b=>b.soft)){paint(ctx,all,kept,kept??spare,view.background);return;}
  const stores=(kept??spare).bands??=[];
  bands.forEach(({soft,items},i)=>{
    const own=stores[i]??={},ground=i?undefined:view.background;
    if(!soft){paint(ctx,items,kept&&own,own,ground);return;}
    const c=sheet('band',w,h);paint(c,items,kept&&own,own,ground);defocus(ctx,c.canvas,w,h,soft);
  });
}
/** The same shape at the same place, and not somebody, who is always painted anew. A shadow is made anew for every picture, so plain shapes are the same when their numbers are. */
const twin=(a,b)=>{const keys=Object.keys(a);return a.kind===b.kind&&keys.length===Object.keys(b).length&&keys.every(k=>a[k]===b[k]);};
const alike=(a,b)=>!a.alive&&(a.n===b.n||twin(a.n,b.n))&&a.m.every((v,i)=>v===b.m[i]);
/** The shapes from back to front, in rows that either stand still since the last frame or have to be painted. `kept.still` holds the rows already painted, by their first shape. */
export function rowsOf(list,kept,frame){
  if(kept.frame!==frame)Object.assign(kept,{frame,last:new Map(),still:new Map()});
  const rows=[],used=new Map(),{last,still}=kept;let loose=[];
  for(let i=0;i<list.length;){
    const known=still.get(list[i].n);
    if(known&&known.items.every((o,k)=>list[i+k]&&alike(o,list[i+k]))){rows.push(loose,known);used.set(list[i].n,known);i+=known.items.length;loose=[];}
    else loose.push(list[i++]);
  }
  rows.push(loose);kept.last=new Map(list.map(o=>[o.n,o]));kept.still=used;
  return rows.flatMap(row=>{
    if(!Array.isArray(row))return [{items:row.items,still:row}];
    const out=[];
    for(const o of row){const same=last.has(o.n)&&alike(last.get(o.n),o);if(out.at(-1)?.same!==same)out.push({same,items:[]});out.at(-1).items.push(o);}
    // A short row is painted faster than a whole picture is laid down.
    return out.map(({same,items})=>{if(!same||items.length<40)return {items};const made={items};used.set(items[0].n,made);return {items,still:made};});
  });
}
/** True when a picture needs this painter: it holds drawings the flat renderer does not know. */
export const needsPaint=nodes=>nodes.some(n=>n.kind==='art'||n.kind==='window'||n.children&&needsPaint(n.children));
export {INK};
