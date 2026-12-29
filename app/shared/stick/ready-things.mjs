import {paperBag,schoolShoes} from './ready-carried.mjs';
import {woodenChair,woodenTable} from './ready-furniture.mjs';
import {jeepney} from './ready-jeepney.mjs';
import {cellphone} from './ready-phone.mjs';
import {motorcycle} from './ready-motorcycle.mjs';
import {tricycle} from './ready-tricycle.mjs';
/** Things the app has drawn itself, as the same shape data an AI returns: to choose without an AI, and for an AI to name instead of drawing the thing again. */
const r=v=>Math.round(v*100)/100;
/** Points on a smooth line through the corners, each with the way it runs there. */
function smooth(corners,count,closed){
  const last=corners.length-(closed?0:1),at=k=>corners[closed?(k+corners.length)%corners.length:Math.max(0,Math.min(last,k))];
  return Array.from({length:closed?count:count+1},(_,i)=>{
    const u=i/count*last,k=Math.min(last-1,Math.floor(u)),t=u-k,[a,b,c,d]=[-1,0,1,2].map(n=>at(k+n));
    return [0,1].map(x=>.5*(2*b[x]+(c[x]-a[x])*t+(2*a[x]-5*b[x]+4*c[x]-d[x])*t*t+(3*b[x]-a[x]-3*c[x]+d[x])*t**3)).concat([0,1].map(x=>.5*(c[x]-a[x]+2*(2*a[x]-5*b[x]+4*c[x]-d[x])*t+3*(3*b[x]-a[x]-3*c[x]+d[x])*t*t)));
  });
}
/** A crisp edge: round bumps of different sizes along a closed outline. */
const crust=(corners,bumps,size)=>smooth(corners,bumps*5,true).flatMap(([x,y,dx,dy],i)=>{const bump=Math.floor(i/5),out=size*Math.sin(Math.PI*(i%5)/5)**.6*(.55+.45*Math.sin(bump*2.4)**2),l=Math.hypot(dx,dy)||1;return [r(x+dy/l*out),r(y-dx/l*out)];});
const line=(color,width,...points)=>({type:'line',color,points,width,glow:false}),stroke=(color,width,corners)=>line(color,width,...smooth(corners,12).flatMap(([x,y])=>[r(x),r(y)]));
const oval=(color,...points)=>({type:'ellipse',color,points,width:.02,glow:false}),area=(color,points)=>({type:'polygon',color,points,width:.02,glow:false});
const flakes=[[-1.7,1.2],[-1.25,1.62],[-.95,1.05],[-.55,1.55],[-.3,.98],[.05,1.45],[.4,1.02],[.75,1.24],[1.05,.86],[-1.45,.78],[-.7,.68],[.05,.66],[.62,.7],[-1.98,1.5],[1.3,1.08],[-.05,1.82]];
const chicken=[
  area('#fff3dc',[1.3,1.1,2.5,1.02,2.5,.7,1.3,.58]),oval('#fff3dc',2.62,1.04,.27,.23),oval('#fff3dc',2.7,.66,.25,.22),line('#fff3dc',.24,1.9,.86,2.56,.86),
  area('#d9862a',crust([[-2.35,1.35],[-2.1,.55],[-1.2,.12],[-.1,.14],[.9,.36],[1.62,.52],[1.74,.86],[1.55,1.2],[.85,1.6],[0,2.15],[-1,2.42],[-1.95,2.1]],30,.13)),
  stroke('#b3641c',.11,[[-2.1,.86],[-1.7,.46],[-1.05,.3],[-.1,.32],[.8,.5],[1.5,.68]]),stroke('#b3641c',.09,[[-1.5,.56],[-.7,.46],[.2,.5],[.9,.64]]),
  stroke('#f6bd5c',.11,[[-2,1.75],[-1.6,2.08],[-1,2.22],[-.35,2.08]]),stroke('#f6bd5c',.09,[[-1.7,1.76],[-1.25,1.98],[-.7,1.98]]),stroke('#f6bd5c',.1,[[.15,1.82],[.6,1.54],[1.05,1.32]]),
  // Crisp flakes: a dark crack with a light rim over it.
  ...flakes.flatMap(([x,y],i)=>{const s=.13+.05*(i%3),up=i%2?.07:-.06;return [stroke('#93480f',.05,[[x-s,y],[x-s*.3,y-.09],[x+s*.4,y-.02],[x+s,y-.08+up]]),stroke('#ffd384',.05,[[x-s*.8,y+.08],[x-s*.1,y+.01],[x+s*.6,y+.07]])];}),
];
/** `words` say for which story things it is offered first. */
export const readyThings=[{name:'Fried chicken',words:/chicken|manok/i,size:'table',category:'object',shapes:chicken},motorcycle,tricycle,jeepney,cellphone,woodenTable,woodenChair,schoolShoes,paperBag];
