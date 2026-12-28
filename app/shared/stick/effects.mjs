/** Atmosphere drawn over a shot. Each particle is placed from its index and the time alone. */
export const effectKinds=['rain','snow','fog','smoke','wind','water','fire','embers','clouds','storm','leaves','petals','fireflies','sunrays','dust','rainbow','stars','fireworks','confetti'];
// count at full density, base travel direction (0 right, 90 up).
const kinds={
  rain:{count:140,color:'#eff9fa',angle:258,opacity:.55},snow:{count:120,color:'#ffffff',angle:270,opacity:.85},
  fog:{count:16,color:'#d5dcd8',angle:0,opacity:.18},smoke:{count:22,color:'#8d9296',angle:90,opacity:.35},
  wind:{count:30,color:'#ffffff',angle:0,opacity:.4},water:{count:44,color:'#d0e4e3',angle:0,opacity:.5},
  fire:{count:36,color:'#f08a2a',angle:90,opacity:.85},embers:{count:70,color:'#ffb24a',angle:90,opacity:.9},
  clouds:{count:12,color:'#ffffff',angle:0,opacity:.6},storm:{count:220,color:'#eff9fa',angle:248,opacity:.6},
  leaves:{count:80,color:'#d98a34',angle:232,opacity:1},petals:{count:130,color:'#f6a6c0',angle:236,opacity:.95},
  fireflies:{count:76,color:'#e4f58a',angle:90,opacity:.9},sunrays:{count:12,color:'#ffe9a8',angle:292,opacity:.2},
  dust:{count:200,color:'#ffe6b0',angle:70,opacity:.8},rainbow:{count:14,color:'#ffffff',angle:0,opacity:.5},
  stars:{count:130,color:'#fff8dc',angle:215,opacity:.95},fireworks:{count:12,color:'#ffd45c',angle:90,opacity:1},
  confetti:{count:240,color:'#f2b134',angle:268,opacity:1}
};
// The other colours of an effect that has several.
const mixed={leaves:['#c9602e','#8aae4a'],petals:['#ffd3df','#fff3f5'],fireworks:['#ff7a8a','#8ad0ff','#a8f0a0'],confetti:['#e8505a','#4aa0e0','#5fc07a','#b07ad8','#fff6dc']},bands=['#e8505a','#f2903a','#f7d34a','#5fbf6a','#4aa0e0','#5a6ad0','#9a6ad0'];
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
/** Two soft flashes in eight seconds, far fewer than can harm a viewer, each with its bolt. */
function lightning({x,y,width,height},u,color,sky){
  return [[.2,-.28],[.68,.3]].flatMap(([at,side],k)=>{
    const v=(u-at)/.06;if(v<0||v>1)return [];
    const top=y+height/2,unit=height/7,line=Array.from({length:8},(_,i)=>[x+side*width+(noise(i,k+5)-.5)*.9*unit+(k?-1:1)*i*.12*unit,top-i*.5*unit]);
    return [{kind:'poly',points:[[x-width,y-height],[x+width,y-height],[x+width,y+height],[x-width,y+height]],color,z:sky,opacity:.3*(1-v)},
      {kind:'poly',points:[...line.map(([a,b],i)=>[a-(8-i)*.011*unit,b]),...line.toReversed().map(([a,b],i)=>[a+(i+1)*.011*unit,b])],color:'#ffffff',z:sky,opacity:1-v*v}];
  });
}
export function effectNodes(design,t,view){
  // `sky` is how far back the sky effects stand, so buildings cover them.
  // `from`: the pots, pans or stove that smoke, with how large somebody beside them is.
  const {kind,color,size,speed,opacity}=design,{x,y,width,height,sky=.06,from}=view,unit=['leaves','petals','confetti','fireflies','dust','stars','fireworks'].includes(kind)?(width+height)/14:height/7;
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
  const tint=i=>!mixed[kind]?color:[color,...mixed[kind]][i%(mixed[kind].length+1)],turn=Math.PI*2;
  const shape=(px,py,points,angle,fill,alpha,z=2.5)=>{const c=Math.cos(angle),s=Math.sin(angle);nodes.push({kind:'poly',points:points.map(([a,b])=>[px+a*c-b*s,py+a*s+b*c]),color:fill,z,opacity:alpha});};
  if(kind==='storm')nodes.push(...lightning(view,frac(t*speed/8),'#f4f0ff',sky));
  for(let i=0;i<count;i++){
    const vary=.6+noise(i,3)*.8;
    if(kind==='rain'||kind==='storm')streak(...along(i,8+i%3*2),.42*unit*size*vary,.022*unit*size,opacity);
    else if(kind==='wind')streak(...along(i,4+i%3),1.1*unit*size*vary,.02*unit*size,opacity*vary/1.4);
    else if(kind==='snow'){const [px,py]=along(i,1+i%3);oval(px+Math.sin((cycle(i,2)+noise(i,4))*Math.PI*2)*.15*unit,py,.035*unit*size*vary,.035*unit*size*vary,opacity)}
    else if(kind==='fog')oval(sideways(i,1),bottom+height*(.05+noise(i,4)*.3),1.7*unit*size*vary,.45*unit*size*vary,opacity);
    else if(kind==='clouds'){
      const px=sideways(i,1),py=bottom+height*(.7+noise(i,4)*.22),r=.45*unit*size*vary;
      oval(px,py,r*1.6,r*.6,opacity,.06);oval(px-r*.7,py+r*.25,r*.8,r*.6,opacity,.06);oval(px+r*.5,py+r*.35,r,r*.75,opacity,.06);
    }else if(kind==='leaves'||kind==='petals'){
      // They tumble as they fall: the short side opens and closes.
      const [px,py]=along(i,1+i%2),r=(kind==='leaves'?.13:.085)*unit*size*vary,flat=.25+.3*Math.abs(Math.cos(cycle(i,3)*turn));
      shape(px+Math.sin(cycle(i,2)*turn)*.3*unit,py,[[-r,0],[-r*.35,r*flat],[r*.45,r*flat*.9],[r*1.15,0],[r*.45,-r*flat*.9],[-r*.35,-r*flat]],cycle(i,2+i%3)*turn,tint(i),opacity);
    }else if(kind==='confetti'){
      const [px,py]=along(i,2+i%3),r=.075*unit*size*vary,flip=.2+.8*Math.abs(Math.cos(cycle(i,5+i%4)*turn));
      shape(px+Math.sin(cycle(i,3)*turn)*.18*unit,py,[[-r,-r*.6*flip],[r,-r*.6*flip],[r,r*.6*flip],[-r,r*.6*flip]],cycle(i,3+i%3)*turn,tint(i),opacity);
    }else if(kind==='fireflies'){
      const px=left+noise(i,2)*width+Math.sin(cycle(i,1)*turn)*.5*unit,py=bottom+height*(.08+noise(i,4)*.6)+Math.sin(cycle(i,2)*turn)*.3*unit,lit=Math.max(0,Math.sin(cycle(i,3+i%3)*turn)),r=.035*unit*size;
      oval(px,py,r*4,r*4,opacity*lit*.22);oval(px,py,r,r,opacity*lit);
    }else if(kind==='dust'){
      const [px,py]=along(i,1),r=.022*unit*size*vary;oval(px+Math.sin(cycle(i,2)*turn)*.2*unit,py,r,r,opacity*(.45+.55*Math.sin(cycle(i,3)*turn)**2));
    }else if(kind==='sunrays'){
      // They fan out from beyond the corner the light comes from, wider the further they reach.
      const from=[x-dx*span*.75,y-dy*span*.75],a=radians+(i+.5)/count*1-.5+Math.sin(cycle(i,1)*turn)*.02,half=.018*size*vary,far=span*1.6;
      nodes.push({kind:'poly',points:[[from[0]+Math.cos(a-half*.4)*span*.1,from[1]+Math.sin(a-half*.4)*span*.1],[from[0]+Math.cos(a+half*.4)*span*.1,from[1]+Math.sin(a+half*.4)*span*.1],[from[0]+Math.cos(a+half)*far,from[1]+Math.sin(a+half)*far],[from[0]+Math.cos(a-half)*far,from[1]+Math.sin(a-half)*far]],color,z:2.5,opacity:opacity*(.55+.45*Math.sin(cycle(i,1)*turn))});
    }else if(kind==='rainbow'){
      if(i>=bands.length)break;
      const r=Math.min(width,height*1.3)*.62-i*.17*unit*size,wide=.175*unit*size,top=bottom+height*.95-Math.min(width,height*1.3)*.62,ring=(q,back)=>Array.from({length:35},(_,k)=>{const j=back?34-k:k,a=Math.PI*Math.min(32,Math.max(0,j-1))/32;return [x+q*Math.cos(a),top+q*Math.sin(a)-(sky<0&&(j===0||j===34)?height:0)];});
      nodes.push({kind:'poly',points:[...ring(r,false),...ring(r-wide,true)],color:bands[i],z:sky,opacity:opacity*(.85+.15*Math.sin(frac(t*speed/8)*turn))});
    }else if(kind==='stars'){
      // Now and then one falls.
      if(i<3){const u=(cycle(i,1)-.5)*9;if(u>0&&u<1)streak(left+width*(.35+noise(i,2)*.6)+dx*u*2.6*unit,bottom+height*(.82+noise(i,4)*.14)+dy*u*2.6*unit,-.9*unit*size*(1-u*.4),.035*unit*size,opacity*Math.sin(u*Math.PI));nodes.forEach(o=>{o.z=sky;});}
      else{const r=.05*unit*size*vary*(i%7?1:1.9),q=r*.26;shape(left+noise(i,2)*width,bottom+height*(.46+noise(i,4)*.54),[[0,r],[q,q],[r,0],[q,-q],[0,-r],[-q,-q],[-r,0],[-q,q]],0,color,opacity*(.35+.65*Math.sin(cycle(i,2+i%4)*turn)**2),sky);}
    }else if(kind==='fireworks'){
      const u=cycle(i,2),px=left+width*(.1+.8*noise(i,2)),py=bottom+height*(.68+.26*noise(i,4)),r=.028*unit*size;
      if(u<.22){const v=u/.22;shape(px,bottom+height*.3+(py-bottom-height*.3)*v,[[-r*.5,-r*9],[r*.5,-r*9],[r,0],[-r,0]],0,tint(i),opacity*.8,sky);}
      else if(u<.8){const v=(u-.22)/.58,out=(1-(1-v)**3)*1.05*unit*size*vary;
        for(let k=0;k<22;k++){const a=k/22*turn+i,q=out*(k%2?1:.62),long=.2*unit*size*(1-v)+r;shape(px+Math.cos(a)*q,py+Math.sin(a)*q-v*v*.35*unit,[[-long,-r*.35],[0,-r],[r*1.4,0],[0,r],[-long,r*.35]],a,k%2?tint(i):tint(i+1),opacity*(1-v)**.7,sky);}}
    }else if(kind==='water')oval(sideways(i,1+i%2),bottom+height*noise(i,4)*.23+Math.sin((cycle(i,3))*Math.PI*2)*.04*unit,.28*unit*size*vary,.025*unit*size,opacity);
    else if(kind==='smoke'&&from?.length){const u=cycle(i,2),{x:px,y:py,k}=from[i%from.length];oval(px+((noise(i,2)-.5)*(.5+u)+u*u*1.1)*k,py+dy*u*4*k,(.12+u*.55)*k*size*vary,(.12+u*.55)*k*size*vary,opacity*Math.min(1,u*8)*(1-u)*.7);}
    else if(kind==='smoke'){const u=cycle(i,2),r=(.15+u*.6)*unit*size*vary;oval(x+(noise(i,2)-.5)*width*.35+dx*u*height*.7,bottom+height*.12+dy*u*height*.75,r,r,opacity*(1-u))}
    else if(kind==='embers'){const u=cycle(i,2+i%3),r=.025*unit*size*vary;oval(left+noise(i,2)*width+dx*u*height*.6+Math.sin((u*3+noise(i,4))*Math.PI*2)*.12*unit,bottom+dy*u*height*.8,r,r,opacity*(1-u))}
    else{
      const px=x+(noise(i,2)-.5)*width*.5,tall=(.35+noise(i,4)*.75)*unit*size*(.75+.25*Math.sin(cycle(i,16)*Math.PI*2)),half=.13*unit*size*vary;
      nodes.push({kind:'poly',points:[[px-half,bottom],[px+half,bottom],[px+Math.sin(cycle(i,9)*Math.PI*2)*half,bottom+tall]],color:i%3?color:'#ffd45c',z:2.5,opacity});
    }
  }
  return nodes;
}
