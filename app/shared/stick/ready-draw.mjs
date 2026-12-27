/** What the vehicles the app has drawn itself are made with: smooth outlines, rods, lamps and springs, as the same shape data an AI returns. */
export const ink='#1f1412',r=v=>Math.round(v*1000)/1000;
const coil='#b9afa8';
const unit=(a,b)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [(b[0]-a[0])/l,(b[1]-a[1])/l,l];};
/** The way a line passes b on its way from a to c, never faster than its shorter side, so a long edge beside a small round corner stays straight. */
const along=(a,b,c)=>{const p=unit(a,b),q=unit(b,c),way=unit([0,0],[p[0]+q[0],p[1]+q[1]]),k=Math.min(p[2],q[2]);return [way[0]*k,way[1]*k];};
/** Points on a smooth line through the corners. A corner with a third value stays sharp. */
export function bent(corners,closed=true,grain=14,steady=false){
  const from=closed?Math.max(0,corners.findIndex(c=>c[2])):0,all=[...corners.slice(from),...corners.slice(0,from)],sharp=closed&&all[0][2];if(closed)all.push(all[0]);
  const last=all.length-1,at=(k,edge)=>{if(k<0||k>last)return closed&&!sharp?all[(k+last)%last]:all[edge];return all[k];},out=[];
  for(let k=0;k<last;k++){
    const b=all[k],c=all[k+1],a=b[2]?b:at(k-1,k),d=c[2]?c:at(k+2,k+1),n=Math.max(2,Math.min(7,Math.round(Math.hypot(c[0]-b[0],c[1]-b[1])/grain)));
    if(steady){const u=a===b?[c[0]-b[0],c[1]-b[1]]:along(a,b,c),v=d===c?[c[0]-b[0],c[1]-b[1]]:along(b,c,d);for(let i=0;i<n;i++){const t=i/n,q=t*t,w=q*t;out.push([0,1].map(x=>(2*w-3*q+1)*b[x]+(w-2*q+t)*u[x]+(3*q-2*w)*c[x]+(w-q)*v[x]));}continue;}
    for(let i=0;i<n;i++){const t=i/n;out.push([0,1].map(x=>.5*(2*b[x]+(c[x]-a[x])*t+(2*a[x]-5*b[x]+4*c[x]-d[x])*t*t+(3*b[x]-a[x]-3*c[x]+d[x])*t**3)));}
  }
  if(!closed)out.push(all[last]);return out;
}
/** Drawing tools for one view: `x` and `y` turn its steps into units, of which one holds `STEP`; `steady` is for long shapes with small round corners. */
export const tools=(x,y,STEP,steady)=>{
  const u=STEP/314,bend=(corners,closed)=>bent(corners,closed,14*u,steady);
  const flat=points=>points.flatMap(([a,b])=>[r(x(a)),r(y(b))]),line=(color,width,...points)=>({type:'line',color,points:flat(points),width:Math.max(.02,r(width/STEP)),glow:false});
  const area=(color,...corners)=>({type:'polygon',color,points:flat(bend(corners)),width:.02,glow:false}),tint=(color,...corners)=>({...area(color,...corners),plain:true});
  return {line,area,tint,curve:(color,width,...corners)=>line(color,width,...bend(corners,false)),rod:(color,width,...points)=>[line(ink,width+9*u,...points),line(color,width,...points)],
    lamp:(outer,inner,...corners)=>{const [mx,my]=[0,1].map(i=>corners.reduce((n,c)=>n+c[i],0)/corners.length),small=k=>corners.map(([a,b,c])=>[mx+(a-mx)*k,my+(b-my)*k,c]);return [area(outer,...corners),tint(inner,...small(.76))];},
    disc:(color,a,b,rx,ry=rx,plain=false)=>({type:'ellipse',color,points:[r(x(a)),r(y(b)),r(rx/STEP),r(ry/STEP)],width:.02,glow:false,...(plain?{plain:true}:{})}),
    /** An oval that leans, by `lean` radians. */
    oval:(color,a,b,rx,ry,lean,plain)=>(plain?tint:area)(color,...Array.from({length:12},(_,i)=>{const u=i*Math.PI/6,c=rx*Math.cos(u),s=ry*Math.sin(u);return [a+c*Math.cos(lean)-s*Math.sin(lean),b+c*Math.sin(lean)+s*Math.cos(lean)];})),
    spring:(from,to,width=44*u,turns=7)=>{const l=Math.hypot(to[0]-from[0],to[1]-from[1]),d=[(to[0]-from[0])/l,(to[1]-from[1])/l],out=[line(ink,width*.7,from,to)];for(let i=0;i<turns;i++){const k=l*(i+.5)/turns,m=[from[0]+d[0]*k,from[1]+d[1]*k],a=[m[0]-d[1]*width/2-d[0]*4*u,m[1]+d[0]*width/2-d[1]*4*u],b=[m[0]+d[1]*width/2+d[0]*4*u,m[1]-d[0]*width/2+d[1]*4*u];out.push(line(ink,21*u,a,b),line(coil,12*u,a,b));}return out;}};
};
/** Draws the right half of a picture as the mirror of its left half, around `axis`: `draw` gets what turns a corner around. */
export const mirrored=(axis,draw)=>[1,-1].flatMap(s=>draw((a,b,...c)=>[s<0?axis*2-a:a,b,...c]));
