/** Keeps a shot readable: people not on top of each other, small things hand-sized and set on a table.
 * Applied while drawing, so saved shots and their approvals are untouched. */
import {boxOf} from './dressing.mjs';

// These depend on where people stand, so such a shot is left exactly as planned.
const placed=['walk','run','jump','fly','hug','holdhands','give','push'];
const gap=2.75;
export function spread(actors,actions){
  if(actions.some(a=>placed.includes(a.kind))||actors.some(a=>a.fixed))return actors;
  const order=actors.filter(a=>!a.riding).sort((a,b)=>a.x-b.x);
  if(order.length<2)return actors;
  const x=order.map(a=>a.x),middle=list=>list.reduce((sum,v)=>sum+v,0)/list.length,before=middle(x);
  for(let i=1;i<x.length;i++)x[i]=Math.max(x[i],x[i-1]+gap*(order[i].scale+order[i-1].scale)/2);
  const shift=middle(x)-before;
  return actors.map(a=>{const i=order.indexOf(a);return i<0?a:{...a,x:x[i]-shift}});
}

// The widest each kind of small thing is drawn, against a character about 4.5 tall. Anything else is left as designed.
const sizes=[[/receipt|notice|slip|statement|schedule|bills?\b|form\b|envelope|document|paper/i,.85],[/\beggs?\b|cup|mug|phone|key|coin|money|note\b|letter/i,.75],[/plate|bowl|tin\b|lunch|box|book|ledger|pot\b|pan\b|bottle|jar|basket|bag|food|rice|bread|fruit/i,1.05]];
const top=1.15;
export function setDown(props,models,environment){
  const indoor=['room','school'].includes(environment),resting=[];
  const out=props.map(p=>{
    const model=models.find(m=>m.id===p.model),size=sizes.find(([words])=>words.test(model?.name??''));
    if(!size||!model.shapes.length)return p;
    const boxes=model.shapes.map(boxOf),lo=Math.min(...boxes.map(b=>b[0])),low=Math.min(...boxes.map(b=>b[1])),hi=Math.max(...boxes.map(b=>b[2]));
    const scale=Math.min(p.scale,size[1]/(hi-lo));
    if(!indoor||p.holder||p.y>.1||p.motion==='move')return {...p,scale};
    resting.push({lo:p.x+lo*scale,hi:p.x+hi*scale});
    // In front, or the table and the place behind would hide it.
    return {...p,scale,y:top-low*scale,front:true};
  });
  const tables=[];
  for(const item of resting.sort((a,b)=>a.lo-b.lo)){
    const near=tables.find(t=>item.lo<=t.hi+.9);
    if(near)near.hi=Math.max(near.hi,item.hi);else tables.push({...item});
  }
  return {props:out,tables:tables.map(t=>({lo:t.lo-.2,hi:t.hi+.2,top}))};
}

// Plates set out mean a meal: everyone sits at one table with a cloth, turned towards it.
export function dine({props,tables},models,actors,actions){
  const served=props.some(p=>p.y>.5&&!p.holder&&/plate|bowl/i.test(models.find(m=>m.id===p.model)?.name??''));
  if(!served||!tables.length||!actors.length||actions.some(a=>placed.includes(a.kind)||a.kind==='stand'||a.kind==='lie'))return {actors,tables};
  const lo=Math.min(...tables.map(t=>t.lo),...actors.map(a=>a.x-.6)),hi=Math.max(...tables.map(t=>t.hi),...actors.map(a=>a.x+.6)),middle=(lo+hi)/2;
  return {actors:actors.map(a=>a.riding?a:{...a,seated:true,face:a.x>middle+.1?-1:1}),tables:[{lo,hi,top,cloth:true}]};
}
