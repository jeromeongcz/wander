/** Keeps a shot readable: people not on top of each other, small things hand-sized and set on a table.
 * Applied while drawing, so saved shots and their approvals are untouched. */
import {boxOf} from './dressing.mjs';
import {seatedAt} from './natural.mjs';

// Nobody is sat down at a table while doing one of these.
const placed=['walk','run','jump','fly','hug','holdhands','give','push'];
const gap=2.75;
// A little further than a standing hug: on a seat a child's head comes up to a grown-up's face.
const SEATED_HUG=1.6;
/** Two who hug sitting down cannot step to each other, so they sit close from the start, and so does whoever else is in that hug. */
function seatedHugs(actors,actions){
  const groups=new Map(actors.map(a=>[a.id,a.id]));
  for(const hug of actions.filter(a=>a.kind==='hug')){
    const pair=[hug.subject,hug.with].map(id=>actors.find(a=>a.id===id));
    if(pair.some(a=>!a||a.riding||!seatedAt(a,actions,hug.start)))continue;
    const [one,other]=pair.map(a=>groups.get(a.id));for(const [id,group] of groups)if(group===other)groups.set(id,one);
  }
  return (a,b)=>groups.get(a.id)===groups.get(b.id)?SEATED_HUG:gap;
}
export function spread(actors,between=()=>gap){
  if(actors.some(a=>a.fixed))return actors;
  const order=actors.filter(a=>!a.riding).sort((a,b)=>a.x-b.x);
  if(order.length<2)return actors;
  const x=order.map(a=>a.x),middle=list=>list.reduce((sum,v)=>sum+v,0)/list.length,before=middle(x);
  for(let i=1;i<x.length;i++)x[i]=Math.max(x[i],x[i-1]+between(order[i],order[i-1])*(order[i].scale+order[i-1].scale)/2);
  const shift=middle(x)-before;
  return actors.map(a=>{const i=order.indexOf(a);return i<0?a:{...a,x:x[i]-shift}});
}
/** The stage with everyone apart from the start, and every walk ending beside people instead of behind or in front of them. */
export function spaced(stage){
  const riders=new Set((stage.objects??[]).flatMap(o=>(o.riders??[]).map(r=>r.actor))),planned=stage.actors??[];
  if(planned.length<2||planned.some(a=>a.fixed))return stage;
  const all=planned.map(a=>({...a,scale:a.scale||1,riding:riders.has(a.id)})),between=seatedHugs(all,stage.actions??[]),actors=spread(all,between),people=actors.filter(a=>!a.riding),person=id=>people.find(a=>a.id===id);
  const walks=(stage.actions??[]).filter(a=>['walk','run'].includes(a.kind)&&person(a.subject)).sort((a,b)=>a.start-b.start),ends=new Map(walks.map(w=>[w,w.targetX]));
  // Where somebody is, or is on their way to.
  const at=(who,t)=>ends.get(walks.findLast(w=>w.subject===who.id&&w.start<t))??who.x;
  // Moving away from one person can lead to the next, so it is looked at again until nobody is in the way.
  for(let round=0;round<people.length;round++)for(const w of walks){
    const me=person(w.subject);
    for(const other of people){
      if(other===me)continue;
      const there=at(other,w.start+w.duration),room=between(me,other)*(me.scale+other.scale)/2;
      // They stay on the side they came from. Whoever ends well past the other person is left to walk by.
      if(Math.abs(ends.get(w)-there)<room-1e-6)ends.set(w,there+(Math.sign(at(me,w.start)-at(other,w.start))||1)*room);
    }
  }
  return {...stage,actors:actors.map(({riding,...a})=>a),actions:(stage.actions??[]).map(a=>ends.has(a)?{...a,targetX:ends.get(a)}:a)};
}

// What lies flat on a table, in the languages the stories are written in. A bag made of paper stands.
const papers=/^(?!.*(\bbags?\b|\bsupot)).*(receipt|notice|slip|statement|schedule|bills?\b|\bforms?\b|envelope|document|\breports?\b|\bulat\b|paper|letter|drawing|photo|papel|sulat|liham|resibo|guhit|litrato|larawan)/i;
// The widest and tallest each kind of small thing is drawn, against a character about 4.5 tall. Anything else is left as designed.
const sizes=[[/helmet|\bhats?\b|salakot/i,1.3,1.3],[/match(es|box)|lighter/i,.6,.6],[/candle/i,.6,1],[/feast|noche buena|platter|tray|bilao|lechon|cake/i,1.6,1.6],[/kawali|palayok|kaldero|kaserola|\bwok\b/i,1.6,1.3],[/drawer|cash ?box|\btill\b|register/i,1.8,1.8],[papers,.7,.95],[/phone|telepono/i,.45,.75],[/\beggs?\b|\bcups?\b|mug|\bkeys?\b|coin|money|note\b|\btasa|^(mga )?barya|\bkendi/i,.75,.9],[/plate|bowl|tin\b|lunch|box|book|ledger|pot\b|pan\b|bottle|jar|basket|\bbags?\b|handbag|food|rice|bread|fruit|\bplato|\bbaso|mangkok|garapon|\bsupot|\blata\b|tinapay|pandesal|\bkanin\b|\bulam\b/i,1.05,1.3]];
// Never set on a table, only kept from being drawn as big as a person.
const caps=[[/name ?tags?|badge|\bi\.?d\.? card|lanyard/i,.5],[/clock/i,1.5]];
// Taller than people, but no taller than a roof.
const climbs=/\bladder|\bhagdan/i,CLIMB=7;
export const isWorn=model=>caps[0][0].test(model?.name??'');
// The widest and tallest a design is drawn by the real size it gives. Designs made before sizes were asked for have none and stay as they were.
const real={palm:[.6,.7],hand:[.75,.95],table:[1.2,1.2],arms:[1.6,1.6]};
// With nobody in the picture the thing is the picture, and keeps its planned size.
const sizeOf=(p,model)=>p.alone?undefined:model?.size;
// Paper decorations carried in both arms are not a sheet of paper.
const named=(p,model)=>p.alone?undefined:sizes.find(([words])=>words.test(model?.name??'')&&!(words===papers&&['arms','big'].includes(model.size)));
/** Beside people the app draws these at their real size, however large they were designed. */
export const realSized=model=>!!(named({},model)||real[model?.size]||climbs.test(model?.name??''));
// Shoes stand on the floor.
const footwear=/\bshoes?\b|sapatos|slippers?\b|tsinelas|\bboots?\b|\bbota\b|sandals?\b|sandalyas/i;
const goesOnTable=(p,model)=>!footwear.test(model?.name??'')&&(!!named(p,model)||['palm','hand','table'].includes(sizeOf(p,model)));
const seats=/\b(chairs?|armchair|stool|bench|sofa|couch|seat|bed|upuan|bangko|bangkong|bangkito|silya|silyang|silyon|papag|kama)\b/i;
/** Whether something planned to be sat on is under a person here, so they need no chair of their own. */
export const onSeat=(x,things,models)=>!!seatUnder(x,things,models);
export const seatUnder=(x,things,models)=>things.find(p=>{
  const model=!p.holder&&models.find(m=>m.id===p.model);if(!model?.shapes?.length||!seats.test(model.name??''))return false;
  const boxes=model.shapes.map(boxOf),scale=p.scale??1;return x>=p.x+Math.min(...boxes.map(b=>b[0]))*scale&&x<=p.x+Math.max(...boxes.map(b=>b[2]))*scale;
});
/** How high the flat part of a designed seat is; nothing when its design does not say. */
const flatPart=model=>model?.category==='object'&&seats.test(model.name??'')&&model.seats?.length?Math.min(...model.seats.map(s=>s[1])):null;
// A grown-up's hips are about 1.04 up when they sit, and rest a little above the seat.
const SEAT=.95,REST=.09,lowered=new WeakMap();
/** A seat designed too tall to sit on with the feet on the ground is drawn lower, in every shot alike. */
export function lowSeat(model){
  const k=SEAT/flatPart(model);if(!(k>0&&k<1))return model;
  if(!lowered.has(model)){const flat=p=>p.map((v,i)=>i%2?v*k:v);lowered.set(model,{...model,shapes:model.shapes.map(s=>({...s,points:flat(s.points)})),seats:model.seats.map(flat)});}
  return lowered.get(model);
}
/** How far somebody is lifted so that they rest on the flat part of the seat under them. shortcut: a seat lower than their hips is left as it is, until people can sit deeper. */
export function liftOnto(seat,models,hips){
  const flat=seat&&flatPart(models.find(m=>m.id===seat.model));
  return flat?Math.max(0,(seat.y??0)+flat*(seat.scale??1)+REST-hips):0;
}
const top=1.15;
/** A bare dining table shows its legs, so it is higher than the others, yet low enough to see who sits behind it. */
export const diningTop=1.4;
/** The table, desk or counter a designed place already has at a height things can rest on: a wide flat slab with something holding it up. */
export function surfaceOf(shapes=[],tallest=2.1){
  const boxes=shapes.filter(s=>s.type==='rect'||s.type==='polygon').map(boxOf);
  const slabs=boxes.filter(([x1,y1,x2,y2])=>x2-x1>=1.6&&x2-x1<=14&&y2-y1<=.7&&y2>=.9&&y2<=tallest&&boxes.some(b=>b[0]>=x1-.2&&b[2]<=x2+.2&&Math.abs(b[3]-y1)<=.25&&b[1]<=.3&&b[3]-b[1]>.4));
  const best=slabs.sort((a,b)=>(b[2]-b[0])-(a[2]-a[0]))[0];
  return best?{lo:best[0],hi:best[2],top:best[3]}:null;
}
/** Leaves out the place's own table and what is drawn on it, for a style that puts its table in front of everyone. */
export const withoutTable=(shapes,{lo,hi,top})=>shapes.filter(s=>{const [x1,y1,x2,y2]=boxOf(s);return !(x1>=lo-.3&&x2<=hi+.3&&y1>=-2.2&&y2<=top+(x2-x1>=(hi-lo)*.6?.6:.05));});
/** The painted table is in front of everyone. A design that is itself a laid table gives only what lies on it, and what was planned at table height is put on the painted one. */
export function layTable(props,models,height=top){
  const all=[...models],out=props.map(p=>{
    const model=models.find(m=>m.id===p.model);if(!model?.shapes.length||p.holder)return p;
    const boxes=model.shapes.map(boxOf),lo=Math.min(...boxes.map(b=>b[0])),hi=Math.max(...boxes.map(b=>b[2])),slab=/\btable\b/i.test(model.name??'')&&boxes.filter((b,i)=>model.shapes[i].type!=='ellipse'&&b[2]-b[0]>=(hi-lo)*.6);
    if(slab?.length){
      const edge=Math.max(...slab.map(b=>b[3])),laid=model.shapes.filter((s,i)=>!slab.includes(boxes[i])&&boxes[i][3]>edge+.01);
      if(!laid.length)return null;
      const id=model.id+'-laid',low=Math.min(...laid.map(s=>boxOf(s)[1]));
      if(!all.some(m=>m.id===id))all.push({...model,id,name:'table setting',shapes:laid});
      return {...p,model:id,scale:Math.min(p.scale,.82),y:height-.02-low*Math.min(p.scale,.82),front:true,laid:true};
    }
    return p.y>.1&&p.y<2&&p.motion!=='move'&&(goesOnTable(p,model)||footwear.test(model?.name??''))?{...p,y:0}:p;
  });
  return {props:out,models:all,laid:out.some(p=>p?.laid)};
}
/** On that table papers lie flat, and what someone holds is held by its middle, clear of their face. */
export function atFrontTable(props,models,height=top){
  return props.map(p=>{
    const model=models.find(m=>m.id===p.model);if(!model?.shapes.length)return p;
    const boxes=model.shapes.map(boxOf),low=Math.min(...boxes.map(b=>b[1])),high=Math.max(...boxes.map(b=>b[3]));
    if(p.worn||p.laid)return p;
    if(p.holder)return {...p,sink:(low+high)/2*p.scale};
    return p.front&&Math.abs(p.y+low*p.scale-height)<.01&&papers.test(model.name??'')?{...p,flat:.55,y:height-.3-low*p.scale*.55}:p;
  });
}
/** One table wide enough for everyone and everything on it. */
export const frontTable=(actors,tables)=>({lo:Math.min(-1.4,...actors.map(a=>a.x),...tables.map(t=>t.lo+.6))-1.9,hi:Math.max(1.4,...actors.map(a=>a.x),...tables.map(t=>t.hi-.6))+1.9,top,front:true});
/** `surface` is the place's own table and `people` where everyone stands: a thing goes on it where it can be seen, near where it was planned. */
export function setDown(props,models,environment,{surface=null,people=[]}={}){
  const used=[],height=surface?.front?surface.top:top;
  const indoor=['room','school'].includes(environment),resting=[];
  const out=props.map(p=>{
    const model=models.find(m=>m.id===p.model),size=named(p,model);
    const cap=!size&&model?.shapes.length&&caps.find(([words])=>words.test(model.name??''));
    if(cap){const b=model.shapes.map(boxOf);return {...p,scale:Math.min(p.scale,cap[1]/(Math.max(...b.map(x=>x[2]))-Math.min(...b.map(x=>x[0]))))};}
    if(!size&&model?.shapes.length&&climbs.test(model.name??'')){const b=model.shapes.map(boxOf);return {...p,scale:Math.min(p.scale,CLIMB/(Math.max(...b.map(x=>x[3]))-Math.min(...b.map(x=>x[1]))))};}
    // Whatever is held stays clear of the face, even when its design calls it big.
    const asked=real[sizeOf(p,model)],most=size?[1,2].map(i=>Math.min(size[i],asked?.[i-1]??Infinity)):asked??(sizeOf(p,model)&&p.holder?real.arms:null);
    if(!most||!model.shapes.length)return p;
    const boxes=model.shapes.map(boxOf),lo=Math.min(...boxes.map(b=>b[0])),low=Math.min(...boxes.map(b=>b[1])),hi=Math.max(...boxes.map(b=>b[2])),high=Math.max(...boxes.map(b=>b[3]));
    const scale=Math.min(p.scale,most[0]/(hi-lo),most[1]/(high-low));
    if(!goesOnTable(p,model)||!indoor||p.holder||p.y>.1||p.motion==='move')return {...p,scale};
    if(surface){
      const half=(hi-lo)*scale/2,middle=(lo+hi)/2*scale,free=c=>c-half>=surface.lo&&c+half<=surface.hi&&people.every(x=>Math.abs(x-c)>=.95+half)&&used.every(u=>Math.abs(u.x-c)>=u.half+half+.08);
      const wide=half>1.5,spot=[0,.2,.4,.6,.8,1,1.2,1.4,1.6,1.8].flatMap(d=>[p.x+middle+d,p.x+middle-d]).find(free);
      if(spot!==undefined){if(!wide)used.push({x:spot,half});return {...p,scale,x:spot-middle,y:surface.top-low*scale,front:!!surface.front};}
    }
    resting.push({lo:p.x+lo*scale,hi:p.x+hi*scale});
    // In front, or the table and the place behind would hide it.
    return {...p,scale,y:height-low*scale,front:true};
  });
  const tables=[];
  for(const item of resting.sort((a,b)=>a.lo-b.lo)){
    const near=tables.find(t=>item.lo<=t.hi+.9);
    if(near)near.hi=Math.max(near.hi,item.hi);else tables.push({...item});
  }
  return {props:out,tables:tables.map(t=>({lo:t.lo-.2,hi:t.hi+.2,top:height}))};
}

// Plates set out mean a meal: everyone sits at one table with a cloth, turned towards it.
export function dine({props,tables},models,actors,actions){
  const served=props.some(p=>p.y>.5&&!p.holder&&/plate|bowl/i.test(models.find(m=>m.id===p.model)?.name??''));
  if(!served||!tables.length||!actors.length||actions.some(a=>placed.includes(a.kind)||['stand','lie','kneel'].includes(a.kind)))return {actors,tables};
  const lo=Math.min(...tables.map(t=>t.lo),...actors.map(a=>a.x-.6)),hi=Math.max(...tables.map(t=>t.hi),...actors.map(a=>a.x+.6)),middle=(lo+hi)/2;
  return {actors:actors.map(a=>a.riding?a:{...a,seated:true,face:a.x>middle+.1?-1:1}),tables:[{lo,hi,top,cloth:true}]};
}
