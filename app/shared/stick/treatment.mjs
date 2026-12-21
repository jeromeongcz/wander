// Pure, deterministic color and artwork treatments shared by player and renderer.
// Never fetch external assets; changing artwork never changes an actor's pose.
const mix=(a,b,n)=>a+(b-a)*n;
const hex=rgb=>'#'+rgb.map(x=>Math.round(Math.max(0,Math.min(255,x))).toString(16).padStart(2,'0')).join('');
const amber=new Set(['#ffdc87','#efbd67','#f6d39b','#f1d38e','#fff1c4','#fff1d3','#fff3ce','#f6dfab']);
export const variantStyleIds=['Minimal Line Stickman','Hand-Drawn Stickman','Graphic Novel Stickman','Monochrome Stickman'];
export function treatmentColor(style,color,region='environment'){
 if(!/^#[a-f\d]{6}$/i.test(color??''))return color;
 if(region==='environment'&&style==='Minimal Line Stickman'&&color==='#283c5b')return '#b8c9cd';
 if(region==='environment'&&style==='Hand-Drawn Stickman'&&color==='#283c5b')return '#c6c8ba';
 if(region==='environment'&&style==='Graphic Novel Stickman'&&color==='#283c5b')return '#23494d';
 const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)),l=.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
 switch(style){
  case 'Minimal Line Stickman':if(region==='environment'&&color==='#364d68')return '#dce4df';if(region==='environment'&&color==='#1e3047')return '#8da9a4';return hex(rgb.map(v=>l<60?mix(v,54,.45):mix(mix(v,l,.29),240,region==='environment'?.17:.06)));
  case 'Hand-Drawn Stickman':if(region==='environment'&&color==='#364d68')return '#e5dfc9';if(region==='environment'&&color==='#1e3047')return '#9fae92';return hex(rgb.map((v,i)=>l<65?mix(v,[65,51,40][i],.55):mix(mix(v,l,.22),[243,224,188][i],.22)));
  case 'Graphic Novel Stickman':return hex(rgb.map((v,i)=>l<62?mix(v,[18,29,35][i],.59):l<158?mix(v,[32,91,92][i],region==='environment'?.22:.08):mix(v,[255,230,179][i],.10)));
  case 'Monochrome Stickman':{
   if(region==='environment'&&amber.has(color.toLowerCase()))return hex([l*1.13,l*.89,l*.54]);
   const gray=region==='environment'?mix(l,92,.34):l<60?mix(l,20,.4):mix(l,211,.08);
   return hex([gray,gray,gray]);
  }
  default:return color;
 }
}
const base={id:'Bold Line Stickman',color:c=>c,outline:1,limbs:1,head:1,rough:false,dotEyes:false,shade:false};
export const defaultTreatment=Object.freeze(base);
const profiles={
 'Minimal Line Stickman':{outline:.52,limbs:.66,head:.91,dotEyes:true},
 'Hand-Drawn Stickman':{outline:.72,limbs:.82,head:.98,rough:true},
 'Graphic Novel Stickman':{outline:1,limbs:.9,head:.98,shade:true},
 'Monochrome Stickman':{outline:.96,limbs:.82,head:.96,shade:true}
};
const variants=Object.fromEntries(variantStyleIds.map(id=>[id,Object.fromEntries(['actor','environment'].map(region=>[region,Object.freeze({...base,...profiles[id],id,color:c=>treatmentColor(id,c,region)})]))]));
export function artTreatment(style,region='environment'){return variants[style]?.[region]??defaultTreatment}
const silhouette=Object.freeze({...base,color:()=>'#1a1723'});
export const silhouetteTreatment=()=>silhouette;
// Grey scenes keep glowing shapes in colour, because those are drawn with the default treatment.
export function greyTreatment(treatment){return {...treatment,color:c=>{const out=treatment.color(c);if(!/^#[a-f\d]{6}$/i.test(out??''))return out;const [r,g,b]=[1,3,5].map(i=>parseInt(out.slice(i,i+2),16)),l=.2126*r+.7152*g+.0722*b;return hex([l,l,l])}}}
// Repeated irregular contour, with no time-dependent jitter or random calls.
export function sketchRadius(index,count){const a=index/count*Math.PI*2;return 1+.018*Math.sin(a*7+.6)+.012*Math.cos(a*11-.4)}
