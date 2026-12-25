/** Head shapes a person in the cartoon styles can be given. The round head is each style's own and is not saved.
 * `half` is the right side from the top to the chin, for a head of radius 1, y down: three points a curve, one a line.
 * `fit` is how much wider and taller hair, hats and ears get, and how far they move. */
export const headShapes={
  oval:{fit:[.91,1.09,-.03],half:[[0,-1.12],[[.56,-1.12],[.91,-.66],[.91,-.06]],[[.91,.56],[.52,1.06],[0,1.06]]]},
  square:{fit:[1.02,1,0],half:[[0,-.98],[[.62,-.98],[.93,-.92],[.97,-.5]],[[1,-.15],[1,.2],[.97,.52]],[[.93,.9],[.62,.98],[0,.98]]]},
  long:{fit:[.87,1.15,-.07],half:[[0,-1.22],[[.55,-1.22],[.84,-.92],[.85,-.46]],[[.85,.34]],[[.84,.82],[.5,1.09],[0,1.09]]]},
  wide:{fit:[1.15,.95,.02],half:[[0,-.92],[[.68,-.92],[1.15,-.54],[1.15,.02]],[[1.15,.56],[.68,.95],[0,.95]]]},
  angular:{fit:[1,1,0],half:[[0,-.98],[[.6,-1],[1,-.74],[1,-.3]],[[1,-.06],[.94,.2],[.9,.4]],[[.88,.52],[.82,.58],[.72,.67]],[[.42,.93]],[[.3,1.02],[.16,1.03],[0,1.03]]]},
  heart:{fit:[1.03,1,0],half:[[0,-.86],[[.3,-1.06],[1.02,-1],[1.04,-.32]],[[1.04,.2],[.56,.72],[.24,.98]],[[.12,1.07],[.05,1.08],[0,1.08]]]},
  pear:{fit:[.95,1.02,0],half:[[0,-1.02],[[.4,-1.02],[.64,-.8],[.74,-.42]],[[.8,-.16],[1.03,.04],[1.04,.42]],[[1.04,.8],[.6,1.01],[0,1.01]]]},
  diamond:{fit:[1.04,1.03,0],half:[[0,-1.06],[[.3,-1.04],[.52,-.8],[.74,-.56]],[[.94,-.32],[1.06,-.16],[1.06,.02]],[[1.06,.18],[.94,.36],[.74,.58]],[[.52,.84],[.3,1.07],[0,1.08]]]}
};
/** What Choose offers, by the names people know them by. */
export const menHeads=[['Round head'],['Oval head','oval'],['Square head','square'],['Long head','long'],['Wide head','wide'],['Angular jaw','angular']];
export const womenHeads=[['Round head'],['Oval head','oval'],['Heart-shaped head','heart'],['Soft square head','square'],['Pear-shaped head','pear'],['Diamond head','diamond']];
const built=new Map();
/** The outline as points, clockwise from the top; how wide it is at a height; and what fits hair to it. Nothing for the round head. */
export function headOf(name){
  if(!Object.hasOwn(headShapes,name??''))return null;
  if(!built.has(name)){
    const {fit,half}=headShapes[name],right=[half[0]];
    for(const step of half.slice(1)){
      const from=right.at(-1);if(step.length===1){right.push(step[0]);continue;}
      const [a,b,to]=step;for(let k=1;k<=14;k++){const t=k/14,u=1-t;right.push([0,1].map(i=>+(u*u*u*from[i]+3*u*u*t*a[i]+3*u*t*t*b[i]+t*t*t*to[i]).toFixed(4)));}
    }
    const points=[...right,...right.slice(1,-1).reverse().map(([x,y])=>[-x,y])];
    const edge=y=>{const i=right.findIndex(p=>p[1]>=y),[a,b]=[right[Math.max(0,i-1)],right[i]];return b[1]===a[1]?b[0]:a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]);};
    built.set(name,{fit,points,edge,d:'M'+points.map(p=>p.join(' ')).join(' L')+' Z',
      // Eyes and glasses follow a narrower or wider head halfway, so they keep their own look.
      face:(1+fit[0])/2});
  }
  return built.get(name);
}
