/** Atmosphere drawn over a shot. Each particle is placed from its index and the time alone. */
export const effectKinds=['rain','snow','fog','smoke','wind','water','fire','embers','clouds'];
// count at full density, base travel direction (0 right, 90 up).
const kinds={
  rain:{count:140,color:'#eff9fa',angle:258,opacity:.55},snow:{count:120,color:'#ffffff',angle:270,opacity:.85},
  fog:{count:16,color:'#d5dcd8',angle:0,opacity:.18},smoke:{count:22,color:'#8d9296',angle:90,opacity:.35},
  wind:{count:30,color:'#ffffff',angle:0,opacity:.4},water:{count:44,color:'#d0e4e3',angle:0,opacity:.5},
  fire:{count:36,color:'#f08a2a',angle:90,opacity:.85},embers:{count:70,color:'#ffb24a',angle:90,opacity:.9},
  clouds:{count:12,color:'#ffffff',angle:0,opacity:.6}
};
const limit=(value,lo,hi,fallback)=>Number.isFinite(value)?Math.min(hi,Math.max(lo,value)):fallback;
const make=(id,kind,input={})=>({id,name:typeof input.name==='string'&&input.name.trim()?input.name.trim().slice(0,80):kind,kind,
  color:/^#[0-9a-f]{6}$/i.test(input.color)?input.color:kinds[kind].color,density:limit(input.density,0,1,.5),size:limit(input.size,.25,3,1),
  speed:limit(input.speed,.25,2,1),angle:Number.isFinite(input.angle)?Math.min(359,((input.angle%360)+360)%360):kinds[kind].angle,opacity:limit(input.opacity,0,1,kinds[kind].opacity)});
export function cleanEffects(input){
  const seen=new Set();
  return (Array.isArray(input)?input:[]).slice(0,24).flatMap(e=>{
    if(!effectKinds.includes(e?.kind)||typeof e.id!=='string'||!/^[\w-]{1,80}$/.test(e.id)||seen.has(e.id))return [];
    seen.add(e.id);return [make(e.id,e.kind,e)];
  });
}
/** What a stage's effect word means in this project: its own design, the built-in one, or nothing to draw. */
export function effectFor(effect,designs){
  const own=cleanEffects(designs?.effects).find(e=>e.id===effect||e.kind===effect);
  return own??(effectKinds.includes(effect)?make('effect-'+effect,effect):null);
}
const frac=n=>n-Math.floor(n);
const noise=(i,salt)=>frac(Math.sin(i*127.1+salt*311.7)*43758.5453);
export function effectNodes(design,t,view){
  const {kind,color,size,speed,opacity}=design,{x,y,width,height}=view,unit=height/7;
  const count=Math.round(kinds[kind].count*design.density),radians=design.angle*Math.PI/180,dx=Math.cos(radians),dy=Math.sin(radians);
  const left=x-width/2,bottom=y-height/2,span=Math.hypot(width,height),nodes=[];
  // Every cycle is a whole fraction of 8s at speed 1, so the whole effect loops.
  const cycle=(i,turns)=>frac(noise(i,1)+t*speed*turns/8);
  const oval=(px,py,rx,ry,alpha,z=2.5)=>nodes.push({kind:'oval',x:px,y:py,rx,ry,color,z,opacity:alpha});
  const streak=(px,py,length,thick,alpha)=>{
    const sx=-dy*thick/2,sy=dx*thick/2,ex=dx*length,ey=dy*length;
    nodes.push({kind:'poly',points:[[px-sx,py-sy],[px+sx,py+sy],[px+ex+sx,py+ey+sy],[px+ex-sx,py+ey-sy]],color,z:2.5,opacity:alpha});
  };
  // Travels along the chosen direction through a square that covers the frame.
  const along=(i,turns)=>{const u=(cycle(i,turns)-.5)*span,v=(noise(i,2)-.5)*span;return [x+dx*u-dy*v,y+dy*u+dx*v]};
  const sideways=(i,turns)=>left+frac(noise(i,2)+(dx<0?-1:1)*t*speed*turns/8)*width*1.4-width*.2;
  for(let i=0;i<count;i++){
    const vary=.6+noise(i,3)*.8;
    if(kind==='rain')streak(...along(i,8+i%3*2),.42*unit*size*vary,.022*unit*size,opacity);
    else if(kind==='wind')streak(...along(i,4+i%3),1.1*unit*size*vary,.02*unit*size,opacity*vary/1.4);
    else if(kind==='snow'){const [px,py]=along(i,1+i%3);oval(px+Math.sin((cycle(i,2)+noise(i,4))*Math.PI*2)*.15*unit,py,.035*unit*size*vary,.035*unit*size*vary,opacity)}
    else if(kind==='fog')oval(sideways(i,1),bottom+height*(.05+noise(i,4)*.3),1.7*unit*size*vary,.45*unit*size*vary,opacity);
    else if(kind==='clouds'){
      const px=sideways(i,1),py=bottom+height*(.7+noise(i,4)*.22),r=.45*unit*size*vary;
      oval(px,py,r*1.6,r*.6,opacity,.06);oval(px-r*.7,py+r*.25,r*.8,r*.6,opacity,.06);oval(px+r*.5,py+r*.35,r,r*.75,opacity,.06);
    }else if(kind==='water')oval(sideways(i,1+i%2),bottom+height*noise(i,4)*.23+Math.sin((cycle(i,3))*Math.PI*2)*.04*unit,.28*unit*size*vary,.025*unit*size,opacity);
    else if(kind==='smoke'){const u=cycle(i,2),r=(.15+u*.6)*unit*size*vary;oval(x+(noise(i,2)-.5)*width*.35+dx*u*height*.7,bottom+height*.12+dy*u*height*.75,r,r,opacity*(1-u))}
    else if(kind==='embers'){const u=cycle(i,2+i%3),r=.025*unit*size*vary;oval(left+noise(i,2)*width+dx*u*height*.6+Math.sin((u*3+noise(i,4))*Math.PI*2)*.12*unit,bottom+dy*u*height*.8,r,r,opacity*(1-u))}
    else{
      const px=x+(noise(i,2)-.5)*width*.5,tall=(.35+noise(i,4)*.75)*unit*size*(.75+.25*Math.sin(cycle(i,16)*Math.PI*2)),half=.13*unit*size*vary;
      nodes.push({kind:'poly',points:[[px-half,bottom],[px+half,bottom],[px+Math.sin(cycle(i,9)*Math.PI*2)*half,bottom+tall]],color:i%3?color:'#ffd45c',z:2.5,opacity});
    }
  }
  return nodes;
}
