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
  // Line art on near-white paper: scenery keeps only a hint of its colour.
  case 'Minimal Line Stickman':return hex(rgb.map((v,i)=>l<60?mix(v,region==='environment'?120:54,.6):region==='environment'?mix(mix(v,l,.6),[249,247,242][i],.8):mix(mix(v,l,.45),240,.12)));
  // Sepia pencil on cream paper.
  case 'Hand-Drawn Stickman':return hex(rgb.map((v,i)=>l<65?mix(v,[96,70,48][i],.75):mix(mix(v,l,.55),[244,230,196][i],region==='environment'?.45:.25)));
  // Comic ink: hard contrast, strong colour, deep blue shadows.
  case 'Graphic Novel Stickman':return hex(rgb.map((v,i)=>{const punchy=(l+(v-l)*1.45-128)*1.35+120;return l<62?mix(v,[10,14,24][i],.7):l<158&&region==='environment'?mix(punchy,[24,44,82][i],.4):punchy}));
  case 'Monochrome Stickman':{
   if(region==='environment'&&amber.has(color.toLowerCase()))return hex([l*1.13,l*.89,l*.54]);
   const gray=region==='environment'?(l-135)*1.55+128:l<60?mix(l,0,.6):mix(l,245,.35);
   return hex([gray,gray,gray]);
  }
  default:return color;
 }
}
const base={id:'Bold Line Stickman',color:c=>c,outline:1,limbs:1,head:1,rough:false,dotEyes:false,shade:false};
export const defaultTreatment=Object.freeze(base);
/** Soft art draws its edges thinner and in warm brown, so shapes shared with the bold styles are softened too. */
const soft=Object.freeze({...base,id:'Soft Illustrated Stickman',outline:.7,color:c=>c==='#1a1723'?'#453630':c});
const profiles={
 'Minimal Line Stickman':{outline:.3,limbs:.55,head:.86,dotEyes:true},
 'Hand-Drawn Stickman':{outline:.72,limbs:.82,head:.98,rough:true},
 'Graphic Novel Stickman':{outline:1.8,limbs:1.3,head:.98,shade:true},
 'Monochrome Stickman':{outline:.96,limbs:.82,head:.96,shade:true}
};
const variants=Object.fromEntries(variantStyleIds.map(id=>[id,Object.fromEntries(['actor','environment'].map(region=>[region,Object.freeze({...base,...profiles[id],id,color:c=>treatmentColor(id,c,region)})]))]));
export function artTreatment(style,region='environment'){return style===soft.id?soft:paintedStyles.includes(style)&&region==='environment'?(style==='Cinematic Cartoon'?cinematic:storytime):variants[style]?.[region]??defaultTreatment}
/** The styles whose rooms are painted: a table in front, a drifting camera and lamp light. They differ in how people are drawn. */
export const paintedStyles=['Storytime Stickman','Cinematic Cartoon'];
/** Painted places are a little richer in colour than their designs. */
const storytime=Object.freeze({...base,id:'Storytime Stickman',color:c=>{if(!/^#[a-f\d]{6}$/i.test(c??''))return c;const rgb=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),l=.3*rgb[0]+.59*rgb[1]+.11*rgb[2];return hex(rgb.map(v=>l+(v-l)*1.28));}});
/** `fine` draws designed places and things as solid, lit material. */
const cinematic=Object.freeze({...storytime,id:'Cinematic Cartoon',fine:true});
const silhouette=Object.freeze({...base,color:()=>'#1a1723'});
export const silhouetteTreatment=()=>silhouette;
// Grey scenes keep glowing shapes in colour, because those are drawn with the default treatment.
export function greyTreatment(treatment){return {...treatment,color:c=>{const out=treatment.color(c);if(!/^#[a-f\d]{6}$/i.test(out??''))return out;const [r,g,b]=[1,3,5].map(i=>parseInt(out.slice(i,i+2),16)),l=.2126*r+.7152*g+.0722*b;return hex([l,l,l])}}}
// Repeated irregular contour, with no time-dependent jitter or random calls.
export function sketchRadius(index,count){const a=index/count*Math.PI*2;return 1+.018*Math.sin(a*7+.6)+.012*Math.cos(a*11-.4)}
