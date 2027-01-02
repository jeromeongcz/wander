/** Orient the drawn figure along its actual world path, including depth. */
import {alongRoute,routedActors} from './navigation.mjs';
import {townStand} from './stage-frame.mjs';
import {WORLD_SCALE} from '../stick3d/layout.mjs';
import {rootFraction} from '../stick/motion.mjs';

const clamp=x=>Math.max(0,Math.min(1,x));
const length=p=>p.slice(1).reduce((n,q,i)=>n+Math.hypot(q[0]-p[i][0],q[1]-p[i][1]),0);
/** A short look ahead and behind blends the direction around a path corner. */
export function pathHeading(points,progress){
  if(!points||length(points)<1e-5)return null;
  const d=Math.min(.16/length(points),.25),p=clamp(progress),
    a=alongRoute(points,clamp(p-d)),b=alongRoute(points,clamp(p+d)),
    dx=b[0]-a[0],dz=b[1]-a[1],n=Math.hypot(dx,dz);
  return n>1e-6?{at:alongRoute(points,p),direction:[dx/n,dz/n]}:null;
}
export function facingFor(heading,camera){
  const {at,direction:[dx,dz]}=heading,px=camera.position[0]-at[0],pz=camera.position[2]-at[1],
    dist=Math.hypot(px,pz)||1,toward=(dx*px+dz*pz)/dist,
    rx=camera.position[2]-camera.target[2],rz=-(camera.position[0]-camera.target[0]),
    side=dx*rx+dz*rz;
  const depth=Math.max(0,Math.min(1,(Math.abs(toward)-.4)/.55));
  return {view:toward<-.45?'back':toward>.65?'front':'side',face:Math.abs(side)>.01?Math.sign(side):1,depth,toward};
}
/** The route closest in time controls orientation until another route or turn. */
export function walkingViews(town,layout,stage,nav,interactions,camera,time){
  const toFrame=([x,z])=>{
    const s=town.at,a=s.turn??0,c=Math.cos(a),sn=Math.sin(a),dx=x-s.x,dz=z-s.z;
    return [dx*c-dz*sn,layout.streetZ+dx*sn+dz*c];
  };
  const routes=[];
  for(const [i,r] of Object.entries(nav?.routes??{}))if(r.points)
    routes.push({id:stage.actions[Number(i)]?.subject,start:r.start,end:r.start+r.duration,points:r.points,faceAt:r.faceAt});
  for(const [id,parts] of Object.entries(interactions?.segments??{}))for(const p of parts)
    routes.push({id,start:p.start,end:p.end,points:p.points.map(toFrame)});
  const views={};
  for(const r of routes.sort((a,b)=>a.start-b.start)){
    if(!r.id||time<r.start-.25)continue;
    if(stage.actions?.some(a=>a.subject===r.id&&a.kind==='turn'&&a.start>=r.end&&a.start<=time)){
      delete views[r.id];continue;
    }
    const heading=r.faceAt&&time>=r.end
      ?{at:r.points.at(-1),direction:r.faceAt.map((v,i)=>v-r.points.at(-1)[i])}
      :pathHeading(r.points,rootFraction((time-r.start)/(r.end-r.start||1)));
    if(heading)views[r.id]=facingFor(heading,camera);
  }
  const positions=new Map(routedActors(layout.actors??[],stage,nav??{routes:{}},time).map(a=>{
    const [x,,z]=townStand(town,[a.x*WORLD_SCALE,0,layout.streetZ-a.depth],layout.streetZ,a.id);
    return [a.id,a.worldPosition??[x,z]];
  }));
  const postures=Object.entries(nav?.routes??{}).map(([i,r])=>({r,a:stage.actions[Number(i)]}))
    .sort((p,q)=>p.a.start-q.a.start);
  for(const {r,a} of postures){
    if(!['sit','stand'].includes(r.kind)||time<a.start)continue;
    if(stage.actions.some(q=>q.subject===a.subject&&q.start>a.start&&q.start<=time&&['walk','run','sit','stand'].includes(q.kind)))continue;
    const at=positions.get(a.subject),direction=r.kind==='sit'
      ?r.from.map((v,i)=>v-r.end[i]):r.end.map((v,i)=>v-r.from[i]);
    if(at&&Math.hypot(...direction)>1e-5)views[a.subject]=facingFor({at,direction},camera);
  }
  for(const a of stage.actions??[]){
    if(!['give','hug','holdhands','push'].includes(a.kind)||time<a.start||time>a.start+a.duration)continue;
    const one=positions.get(a.subject),other=positions.get(a.with);
    if(!one||!other)continue;
    const direction=other.map((v,i)=>v-one[i]);
    if(Math.hypot(...direction)<1e-5)continue;
    views[a.subject]=facingFor({at:one,direction},camera);
    views[a.with]=facingFor({at:other,direction:direction.map(v=>-v)},camera);
  }
  return views;
}
