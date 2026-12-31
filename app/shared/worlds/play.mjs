/** Moving about a world: a character who walks (through doors, never walls) or drives, and vehicles that drive themselves. */
import * as THREE from 'three';
import {BEDROOM,LIVING} from './story-house.mjs';
import {rideSize} from './walk.mjs';

/** Where the drawn rider stands on an open vehicle: how far ahead of its middle, and how high. Inside the others nobody shows. */
const SEAT={bicycle:[-.2,.3],motorcycle:[-.1,.3],tricycle:[-.05,.35]};
const SPEED={bus:9,firetruck:9,jeepney:8,van:9,tricycle:6,motorcycle:10,bicycle:4.5},WALK=2.6,LANE=1.45;
const turnToward=(a,b,most)=>a+Math.max(-most,Math.min(most,Math.atan2(Math.sin(b-a),Math.cos(b-a))));

/** Loops along the streets, keeping to the right. */
export function lanes(world){
  return world.items.filter(i=>i.type==='road'&&!i.points&&!i.dirt&&Math.max(i.w,i.d)>25).map(i=>{
    const across=i.w>i.d,half=Math.max(i.w,i.d)/2-4,off=Math.min(i.w,i.d)>4?LANE:.8,a=(across?i.x:i.z)-half,b=(across?i.x:i.z)+half;
    const points=across?[[a,i.z+off],[b,i.z+off],[b,i.z-off],[a,i.z-off]]:[[i.x-off,a],[i.x-off,b],[i.x+off,b],[i.x+off,a]];
    return points;
  });
}
/** Where `q` falls on a loop, as the distance driven from its first corner. */
function along(loop,q){
  let best=[Infinity,0],done=0;
  loop.forEach((a,i)=>{const b=loop[(i+1)%loop.length],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz),k=Math.max(0,Math.min(1,((q[0]-a[0])*dx+(q[1]-a[1])*dz)/(l*l))),far=Math.hypot(q[0]-a[0]-dx*k,q[1]-a[1]-dz*k);if(far<best[0])best=[far,done+k*l];done+=l;});
  return {far:best[0],at:best[1],length:done};
}
function place(loop,s){
  for(let i=0;i<loop.length;i++){const a=loop[i],b=loop[(i+1)%loop.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(s<=l)return [a[0]+(b[0]-a[0])*s/l,a[1]+(b[1]-a[1])*s/l,b[0]-a[0],b[1]-a[1]];s-=l;}
  return [...loop[0],1,0];
}

/** A walker that follows the world's routes: give it somewhere to go. */
export function stepAlong(person,way,dt,map,speed=WALK){
  let left=speed*dt;
  while(way.length&&left>0){
    const [x,z]=way[0],far=Math.hypot(x-person.x,z-person.z);
    if(far<=left){person.x=x;person.z=z;left-=far;way.shift();}else{person.x+=(x-person.x)*left/far;person.z+=(z-person.z)*left/far;person.heading=turnToward(person.heading,Math.atan2(x-person.x,z-person.z),dt*9);left=0;}
  }
  person.walking=way.length>0;person.y=map.height(person.x,person.z);
}

export function openPlay({view,world,map,player,host,onStart}){
  const rides=view.rides,loops=lanes(world);
  for(const r of rides){
    r.heading=r.turn;
    if(!r.go)continue;
    const best=loops.map(loop=>({loop,...along(loop,[r.x,r.z])})).sort((a,b)=>a.far-b.far)[0];
    if(best&&best.far<6){r.loop=best.loop;r.s=best.at;r.length=best.length;}
  }
  // A vehicle's front is its +x; `heading` is the turn that gives it.
  const set=r=>{r.group.position.set(r.x,map.height(r.x,r.z),r.z);r.group.rotation.y=r.heading;};
  const home=world.items.find(i=>i.story),under=new THREE.Vector3();
  const indoors=()=>!!home&&!riding&&Math.abs(player.z-home.z)<(home.d??4.4)/2&&player.x-home.x<(home.w??5.4)/2&&player.x-home.x>-(home.w??5.4)/2-LIVING-BEDROOM;
  const stick={x:0,y:0},keys=new Set();let on=false,riding=null,way=[],last=null;

  const bar=document.createElement('div');bar.className='play-bar';host.append(bar);
  const button=(name,run)=>{const b=document.createElement('button');b.type='button';b.textContent=name;b.onclick=run;bar.append(b);return b;};
  const start=button('🚶 Walk and drive',()=>on?stop():begin()),ride=button('Ride',()=>riding?getOff():getOn());ride.hidden=true;
  const pad=document.createElement('div');pad.className='play-pad';pad.hidden=true;pad.setAttribute('aria-label','Joystick: drag to move');const nub=document.createElement('i');pad.append(nub);host.append(pad);
  const drag=e=>{const r=pad.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*2-1,y=(e.clientY-r.top)/r.height*2-1,l=Math.max(1,Math.hypot(x,y));stick.x=x/l;stick.y=y/l;nub.style.transform=`translate(${stick.x*34}px,${stick.y*34}px)`;way=[];};
  const release=()=>{stick.x=stick.y=0;nub.style.transform='';};
  pad.addEventListener('pointerdown',e=>{pad.setPointerCapture(e.pointerId);drag(e);});pad.addEventListener('pointermove',e=>{if(pad.hasPointerCapture(e.pointerId))drag(e);});pad.addEventListener('pointerup',release);pad.addEventListener('pointercancel',release);
  const ARROWS={w:[0,-1],arrowup:[0,-1],s:[0,1],arrowdown:[0,1],a:[-1,0],arrowleft:[-1,0],d:[1,0],arrowright:[1,0]};
  const down=e=>{const k=e.key.toLowerCase();if(on&&ARROWS[k]){keys.add(k);way=[];e.preventDefault();}},up=e=>keys.delete(e.key.toLowerCase());
  addEventListener('keydown',down);addEventListener('keyup',up);
  // A tap on the ground: walk there, by the doors and paths.
  let press=null;const ray=new THREE.Raycaster(),floor=new THREE.Plane(new THREE.Vector3(0,1,0),-.15),hit=new THREE.Vector3();
  view.canvas.addEventListener('pointerdown',e=>{press={x:e.clientX,y:e.clientY,t:e.timeStamp};});
  view.canvas.addEventListener('pointerup',e=>{
    if(!on||riding||!press||Math.hypot(e.clientX-press.x,e.clientY-press.y)>8||e.timeStamp-press.t>400)return;
    const r=view.canvas.getBoundingClientRect();ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),view.camera);
    if(ray.ray.intersectPlane(floor,hit))goTo(hit.x,hit.z);
  });
  const goTo=(x,z)=>{const found=map.path([player.x,player.z],[x,z]);way=found?found.slice(1):[];};
  function begin(){
    on=true;pad.hidden=false;start.textContent='✕ Stop';host.classList.add('playing-walk');onStart?.();view.still();
    const at=map.nearest(player.x,player.z);if(at)[player.x,player.z]=at;
    view.controls.target.set(player.x,1.1,player.z);view.camera.position.set(player.x+1,5.5,player.z+8);
  }
  function stop(){if(!on)return;if(riding)getOff();on=false;way=[];pad.hidden=true;ride.hidden=true;start.textContent='🚶 Walk and drive';host.classList.remove('playing-walk');release();keys.clear();}
  const near=()=>rides.map(r=>[Math.hypot(r.x-player.x,r.z-player.z)-rideSize(r.kind)[0]/2,r]).filter(([d])=>d<1.8).sort((a,b)=>a[0]-b[0])[0]?.[1];
  function getOn(){const r=near();if(!r)return;riding=r;r.loop=null;way=[];player.hidden=!SEAT[r.kind];seat();view.camera.position.set(r.x-Math.cos(r.heading)*9,10,r.z+Math.sin(r.heading)*9);view.controls.target.set(r.x,1.3,r.z);}
  function getOff(){
    const r=riding;riding=null;player.hidden=false;
    const side=rideSize(r.kind)[1]/2+.9,at=map.nearest(r.x+Math.sin(r.heading)*side,r.z+Math.cos(r.heading)*side);if(at)[player.x,player.z]=at;player.y=map.height(player.x,player.z);
  }
  function seat(){const [ahead,high]=SEAT[riding.kind]??[0,0];player.x=riding.x+Math.cos(riding.heading)*ahead;player.z=riding.z-Math.sin(riding.heading)*ahead;player.y=map.height(riding.x,riding.z)+high;player.heading=riding.heading+Math.PI/2;player.walking=false;}
  /** Where the thumb or keys point, as a heading in the world seen from the camera, and how hard. */
  function push(){
    let x=stick.x,y=stick.y;for(const k of keys){x+=ARROWS[k][0];y+=ARROWS[k][1];}
    const hard=Math.min(1,Math.hypot(x,y));if(hard<.15)return null;
    const c=view.camera.position,t=view.controls.target,ahead=Math.atan2(t.x-c.x,t.z-c.z);return {heading:ahead-Math.atan2(x,-y),hard};
  }
  const hitRide=(x,z,except)=>rides.some(r=>{if(r===except)return false;const [l,w]=rideSize(r.kind),dx=x-r.x,dz=z-r.z,c=Math.cos(r.heading),s=Math.sin(r.heading);return Math.abs(dx*c-dz*s)<l/2+.15&&Math.abs(dx*s+dz*c)<w/2+.15;});

  function traffic(dt){
    for(const r of rides){
      if(!r.loop)continue;
      const [ax,az]=place(r.loop,(r.s+rideSize(r.kind)[0]/2+2.2)%r.length);
      // Wait for whoever is in the way.
      if(hitRide(ax,az,r)||!player.hidden&&Math.hypot(player.x-ax,player.z-az)<1.8)continue;
      r.s=(r.s+SPEED[r.kind]*.6*dt)%r.length;const [x,z,dx,dz]=place(r.loop,r.s);r.x=x;r.z=z;r.heading=turnToward(r.heading,Math.atan2(-dz,dx),dt*4);set(r);
    }
  }
  function drive(dt){
    const p=push();if(!p)return;
    const r=riding,want=p.heading-Math.PI/2;r.heading=turnToward(r.heading,want,dt*(r.kind==='bus'?1.4:2.4));
    const go=SPEED[r.kind]*p.hard*dt,x=r.x+Math.cos(r.heading)*go,z=r.z-Math.sin(r.heading)*go,nose=rideSize(r.kind)[0]/2,free=(x,z)=>!map.blocked(x+Math.cos(r.heading)*nose,z-Math.sin(r.heading)*nose,true)&&!map.blocked(x,z,true)&&!hitRide(x+Math.cos(r.heading)*nose,z-Math.sin(r.heading)*nose,r);
    if(free(x,z)||map.blocked(r.x,r.z,true)&&!map.blocked(x,z)){r.x=x;r.z=z;set(r);}
  }
  function walk(dt){
    const p=push();
    if(p){
      const x=player.x+Math.sin(p.heading)*WALK*p.hard*dt,z=player.z+Math.cos(p.heading)*WALK*p.hard*dt,free=(x,z)=>!map.blocked(x,z)&&!hitRide(x,z);
      player.heading=turnToward(player.heading,p.heading,dt*10);
      // Along a wall, slide rather than stick.
      if(free(x,z)){player.x=x;player.z=z;}else if(free(x,player.z))player.x=x;else if(free(player.x,z))player.z=z;
      player.walking=true;player.y=map.height(player.x,player.z);
    }else stepAlong(player,way,dt,map);
  }
  return {
    get on(){return on;},get riding(){return riding;},goTo,stop,begin,getOn,getOff,
    tick(t){
      const dt=last===null?0:Math.min(.05,t-last);last=t;traffic(dt);
      if(!on)return false;
      const before=riding??player,bx=before.x,bz=before.z;
      if(riding){drive(dt);seat();}else walk(dt);
      const now=riding??player,dx=now.x-bx,dz=now.z-bz,c=view.camera.position,target=view.controls.target;
      // The camera comes along, and can still be turned about them.
      c.x+=dx;c.z+=dz;target.set(now.x,(riding?0:player.y??0)+1.2,now.z);
      // The roof stays on, so indoors the camera comes down to look in under it, from the front.
      if(indoors())c.lerp(under.set(player.x,2.7,Math.min(player.z+2.8,home.z+1.95)),Math.min(1,dt*4));
      else if(c.y<3.5&&!riding)c.y+=(5.5-c.y)*Math.min(1,dt*2);
      const found=!riding&&near();ride.hidden=!riding&&!found;ride.textContent=riding?'Get off':found?`Ride the ${found.kind==='firetruck'?'fire truck':found.kind}`:'';
      return true;
    },
    dispose(){removeEventListener('keydown',down);removeEventListener('keyup',up);bar.remove();pad.remove();},
  };
}
