// What tells built-in characters apart: hair, hair colour, trousers and glasses. A character's place in the cast gives everyone
// their own; without a cast it comes from the id. Either way it holds across shots.
import {jsx,Fragment,Oval,Poly,Capsule} from './runtime.mjs';
const hairColors=['#292332','#5a3b2a','#8a4a24','#3d2b4f','#1f2a33'];
const trousers=['#334f78','#7a4b52','#3f6650','#5b5470','#8a6a3f'];
export const hairStyles=['short','long','bun','ponytail','cap','glasses'];
export function lookFor(id='',place=-1){
  // What the character's description says comes first; the cast order fills in the rest.
  if(place&&typeof place==='object'){const {place:at=-1,...described}=place;return {...lookFor(id,at),...described};}
  if(place>=0)return {style:hairStyles[place%hairStyles.length],hair:hairColors[place%hairColors.length],trousers:trousers[place%trousers.length]};
  let h=2166136261;
  for(const char of String(id))h=Math.imul(h^char.charCodeAt(0),16777619)>>>0;
  return {style:hairStyles[h%hairStyles.length],hair:hairColors[(h>>>8)%hairColors.length],trousers:trousers[(h>>>16)%trousers.length]};
}
/** Extra hair, hat or glasses drawn around the built-in head, in head units (radius about 1). */
export function headExtras({style,hair},{face,color,ink}){
  const tuft=(x,y,rx,ry,z,angle=0)=>jsx(Fragment,null,jsx(Oval,{x,y,rx:rx+.07,ry:ry+.07,c:ink,z,angle}),jsx(Oval,{x,y,rx,ry,c:hair,z:z+2e-3,angle}));
  if(style==='long')return [tuft(-.82,-.42,.34,.82,-.03),tuft(.82,-.42,.34,.82,-.03)];
  if(style==='bun')return tuft(0,1.14,.36,.32,-.02);
  if(style==='ponytail')return tuft(-face*1.14,.12,.3,.66,-.03,-face*.3);
  if(style==='cap')return jsx(Fragment,null,
    jsx(Poly,{points:[[-1.04,.46],[1.04,.46],[.96,.84],[.55,1.14],[-.55,1.14],[-.96,.84]],c:color,z:.03}),
    jsx(Capsule,{a:[-1.04,.46],b:[1.04,.46],width:.09,c:ink,z:.033}),
    jsx(Capsule,{a:[face*.5,.47],b:[face*1.42,.43],width:.15,c:ink,z:.036}));
  if(style==='glasses')return [-.39,.39].map(x=>{const cx=x+face*.1,corners=[[cx-.29,-.26],[cx+.29,-.26],[cx+.29,.32],[cx-.29,.32]];
    return corners.map((a,i)=>jsx(Capsule,{key:i,a,b:corners[(i+1)%4],width:.055,c:ink,z:.075}));}).concat(jsx(Capsule,{a:[face*.1-.1,.06],b:[face*.1+.1,.06],width:.055,c:ink,z:.075}));
  return null;
}
