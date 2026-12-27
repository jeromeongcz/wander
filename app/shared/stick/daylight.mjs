/** Time of day: a tint over the style's scenery colours. Lit windows and lamps stay bright. */
import {jsx,Oval} from './art/runtime.mjs';

const tints={morning:[1.04,.97,.92],midday:[1.05,1.04,1.01],afternoon:[1.04,.9,.77],sunset:[1.02,.74,.6],night:[.36,.41,.62]};
/** `gentle` is for painted pictures: true indoors, 'open' outdoors. They keep their colours: the light laid over the picture does the rest. */
const painted={morning:[1.03,.99,.95],midday:[1.04,1.03,1.01],afternoon:[1.03,.95,.86],sunset:[1.02,.88,.77],night:[.78,.7,.76]},open={morning:[1.03,.99,.95],midday:[1.04,1.03,1.01],afternoon:[1.03,.93,.84],sunset:[1.02,.84,.74],night:[.52,.55,.76]};
const lit=new Set(['#ffdc87','#efbd67','#f6d39b','#f1d38e','#ebc17c','#fff1c4','#fff1d3','#fff3ce','#f6dfab']);

export function daylight(time,treatment,gentle=false){
  if(!tints[time])return treatment;
  const tint=(gentle==='open'?open:gentle?painted:tints)[time];
  return {...treatment,color:c=>{
    const out=treatment.color(c);
    if(!/^#[a-f\d]{6}$/i.test(out??'')||(['sunset','night'].includes(time)&&lit.has(c.toLowerCase())))return out;
    return '#'+[1,3,5].map((i,n)=>Math.min(255,Math.round(parseInt(out.slice(i,i+2),16)*tint[n])).toString(16).padStart(2,'0')).join('');
  }};
}
export function nightSky(){
  return [jsx(Oval,{x:4.6,y:6.3,rx:.42,c:'#f4efd8',z:-1.97}),
    Array.from({length:40},(_,i)=>jsx(Oval,{key:i,x:-11+(i*7.31)%22,y:4.6+(i*3.77)%4.4,rx:.025+(i%3)*.012,c:'#ffffff',z:-1.975}))];
}
