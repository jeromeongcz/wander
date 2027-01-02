/** Where people and vehicles can go in a world: never through walls, furniture or water; through doors, up steps, over bridges. */
import {furnitureIn} from './furniture.mjs';
import {curve,footprints} from './footprints.mjs';
import {BEDROOM,LIVING,hasRooms,roomSize,DINING_X} from './room-layout.mjs';

const CELL=.3;
function localPosition(it,x,z){const a=it.turn??0;return [it.x+x*Math.cos(a)+z*Math.sin(a),it.z-x*Math.sin(a)+z*Math.cos(a)];}
/** A rectangle given by its middle and size in a thing's own frame, as a box in the world. */
function box(it,x,z,w,d){
  const c=Math.cos(it.turn??0),s=Math.sin(it.turn??0),cx=it.x+x*c+z*s,cz=it.z-x*s+z*c,hw=(Math.abs(c)*w+Math.abs(s)*d)/2,hd=(Math.abs(s)*w+Math.abs(c)*d)/2;
  const bounds=[cx-hw,cz-hd,cx+hw,cz+hd];
  bounds.volume={x:cx,z:cz,turn:it.turn??0,w,d};
  if(it.turn)bounds.contains=(px,pz,r)=>{const dx=px-cx,dz=pz-cz;return Math.abs(dx*c-dz*s)<=w/2+r&&Math.abs(dx*s+dz*c)<=d/2+r;};
  return bounds;
}
/** The story house: walls with their doorways, and the furniture in its four rooms. */
function storyHouse(it,options={}){
  const {w,d}=roomSize(it),x1=-w/2-LIVING,x0=x1-BEDROOM,out=[],add=(x,z,a,b,top=3.2)=>{
    const shape=box(it,x,z,a,b);shape.volume.top=top;out.push(shape);
  };
  const wall=(from,to,z)=>add((from+to)/2,z,to-from,.14);
  wall(x0,w/2,-d/2);
  // The front, open at the kitchen door and the living room door.
  const sala=(x1-w/2)/2+.85;wall(x0,sala-.55,d/2);wall(sala+.55,.9,d/2);wall(2,w/2,d/2);
  for(const x of [x0,w/2])add(x,0,.14,d);
  for(const x of [-w/2,x1])for(const [a,b] of [[-d/2,.82],[1.98,d/2]])add(x,(a+b)/2,.16,b-a);
  // Table, counter and fridge; sofa, low table, television and shelf; bed, cabinet and desk.
  add(DINING_X,.17,1.9,.9,.864);add(0,-d/2+.42,5.2,.68,.90);add(2.22,-d/2+.45,.76,.64,1.66);
  const s=(x1-w/2)/2,b=(x0+x1)/2;
  for(const f of furnitureIn({items:[{...it,id:it.id??'__house'}]})){
    if(f.id===options.ignoreFurniture)continue;
    const p=options.furniturePositions?.[f.id]??f;
    addBox(f,p);
  }
  function addBox(f,p){
    const [cx,cz]=localPosition(it,p.x,p.z),shape=box({x:cx,z:cz,turn:(it.turn??0)+f.turn},0,0,f.w,f.d);
    shape.volume.top=f.grip+.35;shape.volume.id=f.id;shape.volume.label=f.label;out.push(shape);}
  add(-w/2-.34,-.55,.52,1.1,1.35);
  add(b-.35,-d/2+1.3,1.8,2.3,1.05);add(x1-.38,-.35,.66,1.22,2.4);add(x0+.42,.7,.6,.95,1.0);
  // The porch rail, open before both doors.
  wall(x0,x1,d/2+1.4);wall(x1,sala-.6,d/2+1.4);wall(sala+.6,.6,d/2+1.4);
  return out;
}
/** What stands solid for one thing in the world. */
function solidsOf(it,options={}){
  const all=(...rows)=>rows.map(r=>box(it,...r));
  if(hasRooms(it))return storyHouse(it,options);
  if(it.type==='house'||it.type==='store')return all([0,0,it.w??4,it.d??3.4]);
  if(it.type==='place')return all([0,0,it.w??8,it.d??6]);
  if(it.type==='stall')return all([0,0,2,1.2]);
  if(['tree','palm','banana','lamp','pole','drum','rock'].includes(it.type))return all([0,0,.4,.4]);
  if(it.type==='fence')return all([0,0,it.w??5,.12]);
  if(it.type!=='civic')return [];
  const w=it.w,d=it.d;
  switch(it.kind){
    case 'church':return all([0,0,8,12],[5.7,4.4,3,3]);
    case 'market':return all([0,-4.6,13,.2],...[-8.2,8.2].flatMap(x=>[-1.5,2.5].map(z=>[x,z,1.4,1.6])),...[0,1,2,3,4].map(i=>[-5+i*2.5,3.4,1.9,1]));
    case 'hall':return all([0,0,w??12,d??8]);
    case 'school':return all([0,-8,18,5],[-8,4,5,16]);
    case 'clinic':return all([0,0,8,6]);
    case 'police':return all([0,0,5.4,4.4]);
    case 'fire':return all([0,0,8,7]);
    case 'chapel':return all([0,0,4.8,6.2]);
    case 'gazebo':return [];
    case 'gas':return all([0,-5,4,2.6],[-2.4,0,.6,.4],[0,0,.6,.4],[2.4,0,.6,.4]);
    case 'terminal':return all([-8,-4,3,2],...[0,1,2,3,4].flatMap(i=>[[-9+i*4.5,-5,.3,.3],[-9+i*4.5,0,.3,.3]]),...[0,1,2,3,4].map(i=>[-7+i*3.5,-4.6,1.6,.45]));
    case 'busstop':return all([0,-.45,3.4,.5]);
    case 'cemetery':{const W=w??18,D=d??12;return all([-W/2,0,.3,D],[W/2,0,.3,D],[0,-D/2,W,.3],[-(W/4+.7),D/2,W/2-1.4,.3],[W/4+.7,D/2,W/2-1.4,.3],[0,-.3,W-2.6,D-2.8]);}
    case 'barn':return all([0,-2,6,.3],[-3,0,.3,4]);
    case 'bridge':return all([-(it.w??5)/2,0,.25,it.d??19],[(it.w??5)/2,0,.25,it.d??19]);
    // The lookout hill is climbed only by its steps, on the side that faces the town.
    case 'lookout':return all([-5,0,8,17],[5,0,8,17],[0,-5.2,2.2,7],[0,9.3,0,0]);
    case 'hut':return all([0,-.1,3.6,2.8]);
    default:{const [a,b]=footprints[it.kind]??[1,1];return ['crossing','folk','farmer','chickens','playground','footbridge','goal','shed','busstop','flag'].includes(it.kind)?[]:all([0,0,Math.min(a,2),Math.min(b,2)]);}
  }
}
const SIZES={bus:[6.6,2.1],firetruck:[4.6,1.9],jeepney:[5.4,1.9],van:[3.8,1.7],tricycle:[1.8,1.6],motorcycle:[1.6,.5],bicycle:[1.5,.4]};
export const rideSize=kind=>SIZES[kind]??[2,1];

/** Named collision volumes use the same footprints as walking. Heights are
 * conservative for buildings and furnishings. The floor itself is walkable. */
export function solidVolumes(world,options={}){
  return (world?.items??[]).flatMap((it,index)=>solidsOf(it,options).flatMap((shape,n)=>{
    if(!shape.volume||shape.volume.w<=0||shape.volume.d<=0)return [];
    const v=shape.volume,top=hasRooms(it)?3.2:
      ['tree','palm','banana','lamp','pole'].includes(it.type)?4.5:
      it.kind==='bridge'?2.2:it.type==='fence'?1.3:it.type==='stall'?2.5:4;
    const seat=it.type==='civic'?(it.kind==='terminal'&&n>=11?n-11:it.kind==='busstop'&&n===0?0:null):null;
    return [{...v,id:seat!==null?'outdoor-'+index+'/bench/'+seat:v.id??(it.id??'item-'+index)+'/solid/'+n,
      label:seat!==null?(it.kind==='terminal'?'Terminal bench ':'Bus stop bench ')+(seat+1):v.label??it.address??it.label??it.kind??it.type,
      bottom:0,top:seat!==null?.6:v.top??top}];
  }));
}


const floors=new WeakMap();
/** The same surface height used by walking, including the porch and steps. */
export function worldFloor(world,x,z){
  let floor=floors.get(world);
  if(!floor){
    const houses=world.items.filter(hasRooms),lookout=world.items.find(i=>i.kind==='lookout'),
      decks=world.items.filter(i=>i.kind==='bridge'||i.kind==='footbridge').map(i=>i.kind==='bridge'
        ?{box:box(i,0,0,(i.w??5)-.3,(i.d??19)+5),y:.74}:{box:box(i,0,0,4.6,1.5),y:.5});
    floor=(x,z)=>{
      for(const deck of decks){const [a,b,c,d]=deck.box;if(x>a&&x<c&&z>b&&z<d){
        const end=(c-a>d-b)?Math.min(x-a,c-x):Math.min(z-b,d-z);
        return deck.y*Math.max(0,Math.min(1,end/(deck.y>.6?2.5:.6)));
      }}
      for(const home of houses){
        const a=home.turn??0,c=Math.cos(a),s=Math.sin(a),xx=x-home.x,zz=z-home.z,
          dx=xx*c-zz*s,dz=xx*s+zz*c,{w,d}=roomSize(home);
        if(dx<=-w/2-LIVING-BEDROOM||dx>=w/2)continue;
        if(Math.abs(dz)<d/2)return .2;
        if(dz>=d/2&&dz<d/2+1.435)return .25;
        if(dz>=d/2+1.435&&dz<d/2+2.07&&Math.abs(dx-1.45)<.7)return dz<d/2+1.77?.155:.06;
      }
      if(lookout&&Math.abs(x-lookout.x)<1.9){const dz=z-lookout.z;if(dz>-1.9&&dz<9)return dz<2.2?5.2:Math.max(0,5.4*Math.sqrt(Math.max(0,1-(dz/9)**2))-.1);}
      return 0;
    };
    floors.set(world,floor);
  }
  return floor(x,z);
}

export function walkMap(world,options={}){
  const items=world.items,xs=items.map(i=>i.x),zs=items.map(i=>i.z),X=Math.min(-20,...xs)-8,Z=Math.min(-30,...zs)-8,cols=Math.ceil((Math.max(20,...xs)+8-X)/CELL),rows=Math.ceil((Math.max(12,...zs)+8-Z)/CELL);
  const water=items.filter(i=>i.type==='water'&&i.points).map(i=>({w:i.w,line:curve(i.points,.5)}));
  const decks=items.filter(i=>i.kind==='bridge'||i.kind==='footbridge').map(i=>i.kind==='bridge'?{box:box(i,0,0,(i.w??5)-.3,(i.d??19)+5),y:.74}:{box:box(i,0,0,4.6,1.5),y:.5});
  const inside=([a,b,c,d],x,z,r=0)=>x>a-r&&x<c+r&&z>b-r&&z<d+r;
  /** A grid of where a body `r` wide cannot be. */
  const grid=r=>{
    const g=new Uint8Array(cols*rows),each=([a,b,c,d],fn)=>{for(let j=Math.max(0,Math.ceil((b-Z)/CELL));j<rows&&Z+j*CELL<=d;j++)for(let i=Math.max(0,Math.ceil((a-X)/CELL));i<cols&&X+i*CELL<=c;i++)fn(j*cols+i,X+i*CELL,Z+j*CELL);};
    for(const river of water)for(const [x,z] of river.line){const h=river.w/2+r;each([x-h,z-h,x+h,z+h],(k,px,pz)=>{if(Math.hypot(px-x,pz-z)<h)g[k]=1;});}
    for(const deck of decks)each(deck.box,(k,x,z)=>{if(inside(deck.box,x,z,-r*.5))g[k]=0;});
    for(const it of items)for(const shape of solidsOf(it,options)){const [a,b,c,d]=shape;if(c>a||d>b)each([a-r,b-r,c+r,d+r],(k,px,pz)=>{if(!shape.contains||shape.contains(px,pz,r))g[k]=1;});}
    return g;
  };
  const feet=grid(.22),wheels=grid(.85);
  // Sidewalks and roads are the pleasant way to go, so routes keep to them.
  const paved=new Uint8Array(cols*rows);
  for(const i of items)if(i.type==='road'&&!i.points){const [a,b,c,d]=box({x:i.x,z:i.z},0,0,i.w??3,i.d??10);for(let j=Math.max(0,Math.ceil((b-Z)/CELL));j<rows&&Z+j*CELL<=d;j++)for(let k=Math.max(0,Math.ceil((a-X)/CELL));k<cols&&X+k*CELL<=c;k++)paved[j*cols+k]=1;}
  const cell=(x,z)=>{const i=Math.round((x-X)/CELL),j=Math.round((z-Z)/CELL);return i<0||j<0||i>=cols||j>=rows?-1:j*cols+i;};
  const at=k=>[X+(k%cols)*CELL,Z+Math.floor(k/cols)*CELL];
  const blocked=(x,z,vehicle=false)=>{const k=cell(x,z);return k<0||!!(vehicle?wheels:feet)[k];};
  /** How high the floor, porch, bridge or step is here. */
  const height=(x,z)=>worldFloor(world,x,z);
  /** The open place closest to a spot. */
  function nearest(x,z,vehicle=false){
    if(!blocked(x,z,vehicle))return [x,z];
    for(let r=CELL;r<8;r+=CELL)for(let a=0;a<24;a++){const px=x+Math.cos(a*Math.PI/12)*r,pz=z+Math.sin(a*Math.PI/12)*r;if(!blocked(px,pz,vehicle))return [px,pz];}
    return null;
  }
  const clear=(p,q)=>{const n=Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/(CELL/8));for(let i=1;i<=n;i++)if(blocked(p[0]+(q[0]-p[0])*i/n,p[1]+(q[1]-p[1])*i/n))return false;return true;};
  /** The way on foot from one spot to another, as corners to walk between; null when there is none. */
  function path(from,to){
    const a=nearest(...from),b=nearest(...to);if(!a||!b)return null;
    const start=cell(...a),goal=cell(...b),cost=new Float32Array(cols*rows).fill(Infinity),back=new Int32Array(cols*rows),done=new Uint8Array(cols*rows),heap=[[0,start]];cost[start]=0;
    const [gx,gz]=at(goal),push=e=>{let i=heap.push(e)-1;while(i){const p=(i-1)>>1;if(heap[p][0]<=e[0])break;heap[i]=heap[p];i=p;}heap[i]=e;};
    const pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){let i=0;for(;;){let c=2*i+1;if(c>=heap.length)break;if(c+1<heap.length&&heap[c+1][0]<heap[c][0])c++;if(heap[c][0]>=last[0])break;heap[i]=heap[c];i=c;}heap[i]=last;}return top;};
    while(heap.length){
      const [,k]=pop();if(k===goal)break;
      if(done[k])continue;done[k]=1;
      const i=k%cols,j=Math.floor(k/cols);
      for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){
        if(!di&&!dj||i+di<0||i+di>=cols||j+dj<0||j+dj>=rows)continue;
        const n=k+dj*cols+di;if(done[n]||feet[n]||di&&dj&&(feet[k+di]||feet[k+dj*cols]))continue;
        const total=cost[k]+(di&&dj?1.414:1)*(paved[n]?.75:1);
        if(total<cost[n]){cost[n]=total;back[n]=k;const [x,z]=at(n);push([total+Math.hypot(x-gx,z-gz)/CELL*.8,n]);}
      }
    }
    if(start!==goal&&cost[goal]===Infinity)return null;
    const cells=[];for(let k=goal;k!==start;k=back[k])cells.push(at(k));cells.push(a);cells.reverse();
    // Straighten: skip corners that can be walked past in one line, but keep the choice of pavement.
    const out=[cells[0]];for(let i=0;i<cells.length-1;){let j=Math.min(cells.length-1,i+12);while(j>i+1&&!clear(cells[i],cells[j]))j--;out.push(cells[j]);i=j;}
    // Grid cells guide the search, but the actor must finish at the exact
    // requested point. Otherwise the next route starts with a visible hop.
    const tail=out.at(-1);
    if(Math.hypot(tail[0]-b[0],tail[1]-b[1])>1e-6){
      if(out.length>1&&clearSegment(out.at(-2),b))out[out.length-1]=b;
      else if(clearSegment(tail,b))out.push(b);
    }
    return out;
  }
  // Continuous clearance is used to check the ends of paths and the
  // space between grid cells. The grid remains the route-search accelerator.
  const obstacles=items.flatMap(it=>solidsOf(it,options)).filter(([a,b,c,d])=>c>a||d>b);
  function blockedAt(x,z,r=.22){
    const inDeck=decks.some(deck=>inside(deck.box,x,z,-r*.5));
    if(!inDeck)for(const river of water)for(let i=0;i<river.line.length-1;i++){
      const [ax,az]=river.line[i],[bx,bz]=river.line[i+1],dx=bx-ax,dz=bz-az,
        t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
      if(Math.hypot(x-ax-t*dx,z-az-t*dz)<river.w/2+r)return true;
    }
    for(const shape of obstacles){
      if(!inside(shape,x,z,r))continue;
      if(shape.contains?shape.contains(x,z,r):true)return true;
    }
    return false;
  }
  function clearSegment(a,b,r=.22){
    const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.06));
    for(let i=0;i<=n;i++)if(blockedAt(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n,r))return false;
    return true;
  }
  return {blocked,blockedAt,clearSegment,height,nearest,path};
}
