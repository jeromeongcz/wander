/** What a drawn place can be used for: where people can sit, which tops things can rest on, and which small things lie there.
 * Nothing is guessed from a picture. It reads the shapes and names the place is drawn from, and says how sure it is and why.
 * Whatever a person approved, moved or added by hand wins over what is found here. */
import {boxOf} from './dressing.mjs';

export const seatKinds=['stool','chair','bench'],faces=['left','right','front','back'],states=['sure','check','approved','rejected'],thingKinds=['mug','plate','cover','food','vase','other'];
/** From here on nobody needs to look at it first. */
export const SURE=.8;
const SEAT=/stool|chair|sofa|couch|bench|bangko|bangkito|silya|upuan|sopa/i,TABLE=/\btable|\bmesa|lamesa|hapag/i,TOP=/counter|shelf|chest|desk|cabinet|aparador|estante/i,LOADED=/\bon an? (stool|chair|bench)\b/i,CLOSED=/doorway|window|opening/i;
const r3=v=>Math.round(v*1e3)/1e3,p3=([x,y])=>[r3(x),r3(y)],mid=b=>[(b[0]+b[2])/2,(b[1]+b[3])/2],wide=b=>b[2]-b[0],tall=b=>b[3]-b[1];
const union=boxes=>[0,1,2,3].map(i=>Math[i<2?'min':'max'](...boxes.map(b=>b[i])));
const boxed=s=>{const b=boxOf(s),w=s.type==='line'?(s.width??0)/2:0;return [b[0]-w,b[1]-w,b[2]+w,b[3]+w];};
const outline=s=>{
  const p=s.points;if(s.type==='polygon')return Array.from({length:p.length/2},(_,i)=>p3([p[i*2],p[i*2+1]]));
  if(s.type==='ellipse')return Array.from({length:10},(_,i)=>p3([p[0]+Math.abs(p[2])*Math.cos(i*Math.PI/5),p[1]+Math.abs(p[3])*Math.sin(i*Math.PI/5)]));
  const [a,b,c,d]=boxOf(s);return [[a,b],[c,b],[c,d],[a,d]].map(p3);
};
export const inPolygon=([x,y],poly)=>{let odd=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [a,b]=poly[i],[c,d]=poly[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)odd=!odd;}return odd;};
const lightOf=c=>[1,3,5].reduce((n,i)=>n+parseInt(c.slice(i,i+2),16),0)/765,rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
const shared=(a,b)=>Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1])),area=b=>Math.max(1e-4,wide(b)*tall(b));
/** Changes when the drawing of a thing does, so that what was found in the old drawing is not used on the new one. */
export const drawnKey=item=>{let h=item.shapes.length;for(const s of item.shapes)for(const v of s.points)h=(h*31+Math.round(v*1e3))|0;return (h>>>0).toString(36);};

/** The floor under a seat, worked out from how high the seat is against the eye: the same seat farther away is higher in the picture and smaller. */
export const floorUnder=(view,seat,y)=>{const [,s]=middleOf(seat),r=(view.eye-s)/Math.max(.1,view.eye-seat.foot[1]);return view.eye-(view.eye-y)/Math.min(.98,Math.max(.3,r));};
export const middleOf=seat=>[(seat.from[0]+seat.to[0])/2,(seat.from[1]+seat.to[1])/2];
/** Where the hips of each person are who fits on it, from the left. */
const placeAt=(view,seat,n,t)=>{const x=seat.from[0]+(seat.to[0]-seat.from[0])*t,y=seat.from[1]+(seat.to[1]-seat.from[1])*t;return {seat:seat.id,n,x,y,floor:floorUnder(view,seat,y)};};
export const placesOf=(view,seat)=>Array.from({length:seat.capacity},(_,i)=>placeAt(view,seat,i,seat.capacity===2?.16+.66*i:seat.capacity===3?.06+.42*i:(i+.5)/seat.capacity));
/** Where people really sit on a long seat: when it is full they use all of it, and fewer leave room between them. `ns` are their places in order. */
export const spread=(view,seat,ns)=>ns.map((n,i)=>placeAt(view,seat,n,.16+.66*(ns.length>1?i/(ns.length-1):n/(seat.capacity-1))));

/** The drawn parts of a seat that come in front of whoever sits there: what lies in its front edge and is drawn after its front board, so never its cushions or blanket. */
export function frontOf(item,seat){
  if(!seat.front)return [];
  const boxes=item.shapes.map(boxed),W=wide(union(boxes)),board=boxes.findLastIndex((b,i)=>item.shapes[i].type==='line'&&wide(b)>.5*W);
  return item.shapes.filter((q,i)=>i>(board<0?item.shapes.length*.4:board)&&inPolygon(mid(boxes[i]),seat.front));
}

const isSeat=item=>item.on==='floor'&&SEAT.test(item.name)&&!CLOSED.test(item.name)&&!item.lie&&!/^(table|mesa)/i.test(item.name);
/** Things of one drawing that do not touch each other from left to right, such as two stools behind a table. */
function apart(boxes){
  const order=boxes.map((b,i)=>[b,i]).sort((a,b)=>a[0][0]-b[0][0]),out=[];let end=-Infinity;
  for(const [b,i] of order){if(b[0]>end+.03)out.push([]);out.at(-1).push(i);end=Math.max(end,b[2]);}
  return out.map(g=>g.sort((a,b)=>a-b));
}
/** The shapes of one seat, out of a drawing that may hold several. */
export function shapesOf(item,seat){
  const boxes=item.shapes.map(boxed),groups=apart(boxes),[x]=middleOf(seat);if(groups.length<2)return item.shapes;
  const own=groups.find(g=>{const b=union(g.map(i=>boxes[i]));return x>=b[0]&&x<=b[2];})??[];return item.shapes.filter((_,i)=>own.includes(i));
}
/** The two ends of a slanting board, or null when it lies level. */
function slantOf(points,x1,x2){
  const at=x=>{const ys=points.flatMap((a,i)=>{if(i%2)return [];const b=points[i+1],c=points[(i+2)%points.length],d=points[(i+3)%points.length];return a!==c&&(a<=x)!==(c<=x)?[b+(x-a)/(c-a)*(d-b)]:[];}),lo=Math.min(...ys);return ys.length?[lo,lo+.35*(Math.max(...ys)-lo)]:null;},inset=.1*(x2-x1),[a,b]=[at(x1+inset),at(x2-inset)];// The corners of a board drawn in depth are cut off slantwise, so it is measured a little inside them.
  if(!a||!b||Math.abs(b[0]-a[0])<=.16*(x2-x1))return null;
  const rise=(b[1]-a[1])/8;return [[x1,a[1]-rise],[x2,b[1]+rise]];
}
function seatsOf(view,item,tables){
  // A lamp, a plant or a basket already stands on some.
  if(!isSeat(item)||LOADED.test(item.name))return [];
  const boxes=item.shapes.map(boxed),groups=apart(boxes),marked=(view.spots??[]).filter(s=>s.sit),half=5*view.aspect,long=/sofa|couch|bench|bangko\b|sopa/i.test(item.name),kind=long?'bench':/chair|silya|upuan/i.test(item.name)?'chair':'stool';
  return groups.flatMap((g,n)=>{
    const all=union(g.map(i=>boxes[i])),W=wide(all),H=tall(all);if(W<.25||H<.3)return [];
    const fills=g.filter(i=>['polygon','ellipse','rect'].includes(item.shapes[i].type));
    // A seat is lying flat: much wider than it is high in the picture, and lighter than the edge under it.
    const flat=fills.filter(i=>{const b=boxes[i];return wide(b)>=.3*W&&tall(b)<=.62*wide(b)&&(kind==='stool'||b[3]<all[3]-.12*H)&&mid(b)[1]>all[1]+.28*H;});
    // Its top may be woven from many small pieces; then where it is has to be looked at.
    const read=flat.length>0;
    const score=i=>wide(boxes[i])/W+lightOf(item.shapes[i].color)*.8+(item.shapes[i].plain?-.5:0),colors=[...new Set(flat.map(i=>item.shapes[i].color))],rows=long?colors.map(c=>flat.filter(i=>item.shapes[i].color===c)).filter(l=>l.length>1).sort((a,b)=>lightOf(item.shapes[b[0]].color)-lightOf(item.shapes[a[0]].color)):[],best=rows[0]?.[0]??(read?flat.reduce((a,b)=>score(b)>score(a)+.02?b:a):-1);
    // Cushions beside each other, or boards of one long seat, are one seat for several people.
    const same=flat.filter(i=>item.shapes[i].color===item.shapes[best]?.color&&Math.abs(wide(boxes[i])/wide(boxes[best])-1)<.75).sort((a,b)=>mid(boxes[a])[0]-mid(boxes[b])[0]);
    const row=same.filter((i,k)=>!k||mid(boxes[i])[0]-mid(boxes[same[k-1]])[0]>.4*wide(boxes[same[k-1]])),cushions=row.length>1&&long;
    const used=cushions?row:read?[best]:[],flatTop=used.length?union(used.map(i=>boxes[i])):[all[0],all[3]-(kind==='stool'?.16:.55)*H,all[2],all[3]-(kind==='stool'?.04:.43)*H],top=long&&!cushions?[Math.max(flatTop[0],-half+.1),flatTop[1],Math.min(flatTop[2],half-.1),flatTop[3]]:flatTop,centers=used.map(i=>mid(boxes[i]));
    // What stands on the floor under it: its lowest feet, in front and behind.
    const legs=g.filter(i=>item.shapes[i].type==='line'&&tall(boxes[i])>1.5*wide(boxes[i])&&boxes[i][1]<top[1]),feet=(legs.length?legs:g).map(i=>boxes[i][1]).sort((a,b)=>a-b),floor=long?null:(feet[0]+feet[Math.floor(feet.length*.6)])/2;
    // The lowest foot of a slanting seat is under its near end; the rest of the floor under it goes back with it.
    const one=view.people*(view.eye-all[1])/4.5*.8,capacity=cushions?long?Math.max(5,row.length):row.length:long?Math.max(1,Math.min(5,Math.floor(wide(top)/one))):1;
    // One board along a side wall slants: its front edge says how, and people sit near that edge.
    const board=long&&!cushions&&item.shapes[best]?.type==='polygon'?slantOf(item.shapes[best].points,top[0]+.02,top[2]-.02):null;
    const step=cushions?[(centers.at(-1)[0]-centers[0][0])/(row.length-1)/2,(centers.at(-1)[1]-centers[0][1])/(row.length-1)/2]:long?[wide(top)/2,0]:[0,0];
    const from=board?.[0]??[(cushions?centers[0][0]:mid(top)[0])-step[0],(cushions?centers[0][1]:mid(top)[1])-step[1]],to=board?.[1]??[(cushions?centers.at(-1)[0]:mid(top)[0])+step[0],(cushions?centers.at(-1)[1]:mid(top)[1])+step[1]],at=[(from[0]+to[0])/2,(from[1]+to[1])/2],low=Math.min(from[1],to[1]),under=floor??view.eye-(view.eye-at[1])*(view.eye-all[1])/Math.max(.2,view.eye-low);
    const how=[`Named “${item.name}”`,cushions?`${row.length} cushions side by side`:read?'It has a flat top':'Its top is made of many small pieces, so its height is worked out'],near=long?undefined:tables.map(t=>({t,box:union(t.surface.map(p=>[...p,...p])),base:view.items.find(i=>i.id===t.item).base})).filter(q=>Math.abs(at[0]-mid(q.box)[0])<wide(q.box)/2+1.1&&Math.abs(at[1]-q.box[1])<1.6).sort((a,b)=>wide(b.box)-wide(a.box))[0];
    // A long seat drawn along a side wall looks into the room, not at us.
    const slant=(to[1]-from[1])/Math.max(.1,to[0]-from[0]);let sure=read?.9:.6,face=board||long&&Math.abs(slant)>.2?slant>0?'right':'left':'front';
    if(near){
      const t=(at[0]-near.box[0])/wide(near.box);
      // At a table people face it: from its ends sideways, from behind to us, from in front away from us.
      face=item.base>near.base&&t>.05&&t<.95?'front':t<.3?'right':t>.7?'left':item.base>near.base?'front':'back';
      if(face==='front'&&item.base>near.base){sure-=.25;how.push('It stands partly behind the table, so its feet are worked out');}
      else how.push(`It stands at “${near.t.name}”`);
    }
    if(groups.length>1){sure-=.1;how.push(`One of ${groups.length} drawn together`);}
    if(H<.45){sure-=.2;how.push('Only a small part of it shows');}
    if(marked.some(s=>Math.hypot(s.x-at[0],s.y-at[1])<.95)){sure+=.05;how.push('A place to sit is marked here');}
    // The end of a long seat that is nearer to us has an arm in front of whoever sits there. It is drawn after the front board.
    let front=null;
    if(long&&!board&&Math.abs(to[1]-from[1])>.08){
      const last=used.at(-1),rail=g.find(i=>i>last&&item.shapes[i].type==='line'&&wide(boxes[i])>.5*W),end=from[1]<to[1]?from:to,arm=rail===undefined?[]:g.filter(i=>i>rail&&wide(boxes[i])<.5*W&&boxes[i][3]>end[1]-.12&&Math.abs(mid(boxes[i])[0]-end[0])<Math.abs(mid(boxes[i])[0]-(end===from?to:from)[0]));
      if(arm.length){const b=union(arm.map(i=>boxes[i]));front=[[b[0],b[1]],[b[2],b[1]],[b[2],b[3]],[b[0],b[3]]].map(p3);how.push('Its near arm covers part of whoever sits beside it');}
    }
    sure=Math.round(Math.min(1,sure)*100)/100;
    return [{id:'seat-'+item.id+(groups.length>1?'-'+(n+1):''),item:item.id,name:item.name+(groups.length>1?` ${n+1}`:''),kind,surface:used.length!==1||long?[[from[0],from[1]-.12],[to[0],to[1]-.12],[to[0],to[1]+.12],[from[0],from[1]+.12]].map(p3):outline(item.shapes[best]),from:p3(from),to:p3(to),
      foot:p3([at[0],under]),face,capacity,...(front?{front}:{}),sure,how,state:sure>=SURE?'sure':'check',drawn:drawnKey(item)}];
  });
}
function tablesOf(view,item){
  const seating=TABLE.test(item.name);if(isSeat(item))return [];if(item.on!=='floor'||!(item.top||seating||TOP.test(item.name))||CLOSED.test(item.name))return [];
  const boxes=item.shapes.map(boxed),all=union(boxes),W=wide(all);
  const fits=item.shapes.flatMap((s,i)=>['polygon','ellipse','rect'].includes(s.type)&&wide(boxes[i])>=.55*W&&tall(boxes[i])<=.7*wide(boxes[i])&&tall(boxes[i])>.04?[i]:[]),y=item.top?.[2];
  const holds=fits.filter(i=>y===undefined||boxes[i][1]-.06<=y&&boxes[i][3]+.06>=y),best=(holds.length?holds:item.top?[]:fits).sort((a,b)=>lightOf(item.shapes[b].color)-lightOf(item.shapes[a].color)||b-a)[0];
  if(best===undefined&&!item.top)return [];
  const surface=best===undefined?[[item.top[0],y-.12],[item.top[1],y-.12],[item.top[1],y+.12],[item.top[0],y+.12]].map(p3):outline(item.shapes[best]),b=union(surface.map(p=>[...p,...p]));
  const how=[`Named “${item.name}”`,...(best===undefined?[]:['Its top is one flat shape']),...(item.top?['Its height is part of the drawing']:[])],sure=Math.min(1,(best===undefined?.45:.75)+(item.top?.2:0)-(seating?0:.05)),low=[...surface].sort((p,q)=>p[1]-q[1]).slice(0,2).sort((p,q)=>p[0]-q[0]);
  return [{id:'top-'+item.id,item:item.id,name:item.name,kind:seating?'table':'counter',surface,edge:low[1][0]-low[0][0]>.4*wide(b)?low:[[b[0],b[1]],[b[2],b[1]]].map(p3),sure,how,state:sure>=SURE?'sure':'check',drawn:drawnKey(item),at:best}];
}
const bounds=top=>union(top.surface.map(p=>[...p,...p]));
/** The shapes of a table that belong to a thing on it: those drawn after its top, with their middle in this box. */
export function shapesIn(item,top,[x1,y1,x2,y2]){
  const W=wide(bounds(top)),from=item.shapes.findIndex(s=>s.type!=='line'&&JSON.stringify(outline(s))===JSON.stringify(top.surface));
  return item.shapes.flatMap((s,i)=>{const b=boxOf(s),[x,y]=mid(b);return i>from&&wide(b)<=.6*W&&x>=x1&&x<=x2&&y>=y1&&y<=y2?[i]:[];});
}
function nameFor(item,g){
  const shapes=g.shapes.map(i=>item.shapes[i]),w=wide(g.box),h=tall(g.box),fill=shapes.filter(s=>s.type!=='line'),most=Math.max(...fill.map(s=>area(boxOf(s))),0),large=fill.filter(s=>area(boxOf(s))>.6*most).sort((a,b)=>lightOf(b.color)-lightOf(a.color))[0];
  if(!large||w<.08)return null;
  const tones=fill.map(s=>rgb(s.color)),light=lightOf(large.color),green=tones.filter(([r,G,B])=>G>r+8&&G>B+20).length,red=tones.filter(([r,G])=>r>G+90).length,round=fill.filter(s=>s.type==='ellipse').length,brown=(([r,G,B])=>r>B+45)(rgb(large.color)),handle=shapes.some(s=>s.type==='line');
  if(w>=2*h&&round>=2&&round===fill.length&&light>.6)return ['plate','Plate',.92,'A light, flat, round shape'];
  if(green>=2&&h>.3)return ['vase',red>=3?'Flowers in a vase':'Plant',.85,'Leaves and flowers on top of it'];
  if(w>.45&&w<1.6&&w>1.1*h&&brown&&fill.some(s=>s.type==='polygon'&&s.points.length>=16)&&round>=2)return ['cover','Woven food cover',.85,'A wide woven dome on a tray; what is under it cannot be seen'];
  if(h>=.5*w&&h<1.9*w&&w<.4&&round>=1&&light>.55&&handle)return ['mug','Mug',.9,'A small light cup with an ear'];
  return ['other','Something on the table',.4,'Its shape is not one that is known'];
}
/** What lies on a top: shapes drawn after it that belong together. */
function thingsOf(item,top){
  if(top.at===undefined)return [];
  const boxes=item.shapes.map(boxed),b=bounds(top),W=wide(b),groups=[];
  for(let i=top.at+1;i<item.shapes.length;i++){
    const s=item.shapes[i],q=boxes[i],g=groups.at(-1);
    // Lines along the boards, light and shade on the top, and its edge are part of the table.
    if(wide(q)>.6*W||s.type==='line'&&(tall(q)<.045||wide(q)<.6*tall(q)&&tall(q)>.8*tall(b)&&q[1]<=b[1]+.05)&&!(g&&shared(q,g.box)>.5*area(q))||q[3]<b[1]||q[1]>b[3]+1.6||q[2]<b[0]||q[0]>b[2]||s.type==='polygon'&&q[1]<b[1]-.12)continue;
    if(g&&g.shapes.at(-1)===i-1&&shared(q,g.box)>.12*Math.min(area(q),area(g.box))){g.shapes.push(i);g.box=union([g.box,q]);}else groups.push({shapes:[i],box:q});
  }
  // A vase, its flowers and the tray under them are drawn one after another and touch.
  const plain=g=>!['mug','plate','cover'].includes(nameFor(item,g)?.[0]),joined=[];
  for(const g of groups){const p=joined.at(-1);if(p&&plain(p)&&plain(g)&&shared(p.box,g.box)>0&&g.shapes[0]===p.shapes.at(-1)+1){p.shapes.push(...g.shapes);p.box=union([p.box,g.box]);}else joined.push({...g,shapes:[...g.shapes]});}
  const count={};
  return joined.flatMap(g=>{
    const known=nameFor(item,g),w=wide(g.box),h=tall(g.box);if(!known||g.shapes.length<2)return [];
    let [kind,name,sure,why]=known;
    if(kind==='other'){if(top.kind!=='table'||Math.max(w,h)<.2||g.shapes.length>400)return [];if(w>.5*W){name='Several things drawn together';why='They touch in the drawing, so they cannot be told apart';}}
    const n=count[kind]=(count[kind]??0)+1,ear=kind==='mug'&&g.shapes.map(i=>item.shapes[i]).filter(s=>s.type==='line').map(boxOf)[0],[x]=mid(g.box);
    return [{id:`thing-${item.id}-${kind}-${n}`,item:item.id,on:top.id,name:name+(n>1?' '+n:''),kind,shapes:g.shapes,box:g.box.map(r3),base:p3([x,g.box[1]+(kind==='plate'?h/2:Math.min(.05,h/4))]),grip:p3(ear?mid(ear):kind==='cover'?[x,g.box[3]]:[x,g.box[1]+h*.5]),moves:['mug','plate','food'].includes(kind),sure,how:[`Drawn on “${item.name}”`,why],state:sure>=SURE?'sure':'check',drawn:top.drawn}];
  });
}
/** Reads a view. The same drawing always gives the same answer. */
export function findUse(view){
  const tops=view.items.flatMap(i=>tablesOf(view,i)),things=tops.flatMap(t=>thingsOf(view.items.find(i=>i.id===t.item),t)),tables=tops.map(({at,...t})=>t),seats=view.items.flatMap(i=>seatsOf(view,i,tables.filter(t=>t.kind==='table')));
  const size=peopleFor(view,seats);
  // How many fit on a long seat depends on how large people are in this picture. Seen along its length they may overlap a little; seen from the front they sit beside each other.
  for(const s of seats)if(s.kind==='bench')s.capacity=Math.max(1,Math.min(s.capacity,Math.floor(Math.hypot(s.to[0]-s.from[0],s.to[1]-s.from[1])/((['left','right'].includes(s.face)?.66:.75)*(size??view.people)*(view.eye-s.foot[1])/4.5))));
  return {...(size?{people:{size}}:{}),seats,tables,things};
}
/** How large people are when they fit the seats that are drawn: a grown-up's knees are as high as a chair. Null when that is how large they are already. */
export function peopleFor(view,seats){
  const all=seats.filter(s=>s.state!=='rejected').map(s=>{const [,y]=middleOf(s);return (y-s.foot[1])*4.5/(Math.max(.2,view.eye-s.foot[1])*1.05);}).sort((a,b)=>a-b);if(!all.length)return null;
  const size=Math.min(view.people*1.35,Math.max(view.people*.8,all[Math.floor((all.length-1)/2)]));return Math.abs(size/view.people-1)<.08?null:r3(size);
}

const list=(v,max=60)=>Array.isArray(v)?v.slice(0,max):[],point=p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&Math.abs(v)<=20),polygon=v=>list(v,24).filter(point).map(p3),named=v=>typeof v==='string'&&/^[\w-]{1,80}$/.test(v),text=v=>typeof v==='string'?v.replace(/\s+/g,' ').trim().slice(0,80):'';
/** Saved results are checked like everything else that comes from outside: shapes and numbers only, about things that are in this view. */
export function cleanUse(input,view){
  if(!input||typeof input!=='object')return null;
  const items=new Map(view.items.map(i=>[i.id,i])),keys=new Map(view.items.map(i=>[i.id,drawnKey(i)])),seen=new Set();
  const common=r=>{if(!named(r?.id)||seen.has(r.id)||r.item!==undefined&&!items.has(r.item))return null;seen.add(r.id);
    return {id:r.id,...(r.item?{item:r.item}:{}),name:text(r.name)||r.id,sure:Number.isFinite(r.sure)?Math.min(1,Math.max(0,r.sure)):0,how:list(r.how,8).map(text).filter(Boolean),state:states.includes(r.state)?r.state:'check',...(r.hand===true?{hand:true}:{}),...(text(r.drawn)?{drawn:text(r.drawn)}:{})};};
  const seats=list(input.seats).flatMap(s=>{const c=point(s?.from)&&point(s.to)&&point(s.foot)&&common(s),surface=polygon(s?.surface),front=polygon(s?.front);if(!c||surface.length<3||s.foot[1]>=Math.min(s.from[1],s.to[1])-.05)return [];
    return [{...c,kind:seatKinds.includes(s.kind)?s.kind:'stool',surface,from:p3(s.from),to:p3(s.to),foot:p3(s.foot),face:faces.includes(s.face)?s.face:'front',capacity:Math.min(6,Math.max(1,Math.round(s.capacity)||1)),...(front.length>2?{front}:{})}];});
  const tables=list(input.tables).flatMap(t=>{const surface=polygon(t?.surface),edge=polygon(t?.edge),c=surface.length>2&&common(t);return c?[{...c,kind:t.kind==='table'?'table':'counter',surface,edge:edge.length===2?edge:[surface[0],surface[1]]}]:[];});
  const things=list(input.things).flatMap(t=>{const c=named(t?.item)&&items.has(t.item)&&point(t.base)&&point(t.grip)&&Array.isArray(t.box)&&t.box.length===4&&t.box.every(Number.isFinite)&&common(t),shapes=[...new Set(list(t?.shapes,400))];
    // Shapes are counted from the start of the drawing, so they mean nothing once it is another drawing.
    if(!c||t.drawn!==keys.get(t.item)||!shapes.length||!shapes.every(i=>Number.isInteger(i)&&i>=0&&i<items.get(t.item).shapes.length))return [];
    return [{...c,on:named(t.on)?t.on:'',kind:thingKinds.includes(t.kind)?t.kind:'other',shapes:shapes.sort((a,b)=>a-b),box:t.box.map(r3),base:p3(t.base),grip:p3(t.grip),moves:t.moves===true}];});
  const size=input.people?.size;
  return {...(Number.isFinite(size)?{people:{size:Math.min(4,Math.max(.4,r3(size))),...(input.people.hand===true?{hand:true}:{})}}:{}),seats,tables,things};
}
const settled=r=>r.hand||r.state==='approved'||r.state==='rejected';
/** What is saved with a view: what is found in it now, under what a person already settled. A piece that was drawn again is looked at again. */
export function useFor(view,saved){
  const found=findUse(view),old=cleanUse(saved,view);if(!old)return found;
  const keys=new Map(view.items.map(i=>[i.id,drawnKey(i)]));
  const join=key=>{const kept=old[key].filter(r=>settled(r)&&(!r.item||r.drawn===keys.get(r.item))),lost=new Set(old[key].filter(r=>settled(r)&&!kept.includes(r)).map(r=>r.id)),ids=new Set(kept.map(r=>r.id));
    return [...found[key].filter(r=>!ids.has(r.id)).map(r=>lost.has(r.id)?{...r,state:'check',how:[...r.how,'It was drawn again after you approved it']}:r),...kept];};
  const seats=join('seats'),size=old.people?.hand?old.people.size:peopleFor(view,seats);
  return {...(size?{people:{size,...(old.people?.hand?{hand:true}:{})}}:{}),seats,tables:join('tables'),things:join('things')};
}
const known=new WeakMap();
/** What a view can be used for, also for a place that was saved before this was looked for. */
export const useOf=view=>{if(!known.has(view))known.set(view,view.use??findUse(view));return known.get(view);};
export const usable=r=>r.state==='sure'||r.state==='approved';

const flat=points=>union(points.map(p=>[...p,...p]));
/** The point by which a seat, a top or a thing is held in the review. */
export const centreOf=(kind,r)=>kind==='seats'?middleOf(r):kind==='tables'?mid(flat(r.surface)):[mid(r.box)[0],mid(r.box)[1]];
/** The same seat, top or thing moved, made larger or smaller, or turned by hand. A thing is whatever is drawn inside its new box. */
export function changed(view,kind,r,{dx=0,dy=0,size=1,turn=0}){
  const [cx,cy]=centreOf(kind,r),c=Math.cos(turn),s=Math.sin(turn),at=([x,y])=>p3([cx+dx+((x-cx)*c-(y-cy)*s)*size,cy+dy+((x-cx)*s+(y-cy)*c)*size]),hand={hand:true,state:'approved'};
  if(kind==='seats')return {...r,...hand,surface:r.surface.map(at),from:at(r.from),to:at(r.to),foot:p3([r.foot[0]+dx,r.foot[1]+dy]),...(r.front?{front:r.front.map(at)}:{})};
  if(kind==='tables')return {...r,...hand,surface:r.surface.map(at),edge:r.edge.map(at)};
  const [x1,y1]=at([r.box[0],r.box[1]]),[x2,y2]=at([r.box[2],r.box[3]]),box=turn?r.box:[x1,y1,x2,y2],item=view.items.find(i=>i.id===r.item),top=useFor(view,view.use).tables.find(t=>t.id===r.on),shapes=turn||!item||!top?r.shapes:shapesIn(item,top,box);
  return {...r,...hand,box,shapes,base:at(r.base),grip:at(r.grip)};
}
/** A new one, in the middle of the picture or on this top, to be put right by hand. */
export function added(view,kind,on){
  const all=[...(view.use?.[kind]??[])],id=n=>`${kind==='seats'?'seat':kind==='tables'?'top':'thing'}-hand-${n}`,own=id([1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20].find(n=>!all.some(r=>r.id===id(n)))??all.length+1),x=view.middle*.4,y=Math.max(.6,Math.min(...view.floor.map(p=>p[1]))+1.6),hand={id:own,sure:1,how:['Added by hand'],state:'approved',hand:true},slab=(w,h)=>[[x-w,y-h],[x+w,y-h],[x+w*.8,y+h],[x-w*.8,y+h]].map(p3);
  if(kind==='seats')return {...hand,name:'Seat',kind:'chair',surface:slab(.45,.12),from:p3([x,y]),to:p3([x,y]),foot:p3([x,y-1]),face:'front',capacity:1};
  if(kind==='tables')return {...hand,name:'Table',kind:'table',surface:slab(1.4,.3),edge:slab(1.4,.3).slice(0,2)};
  const [cx,cy]=mid(flat(on.surface)),box=[cx-.25,cy-.05,cx+.25,cy+.45].map(r3),item=view.items.find(i=>i.id===on.item);
  return {...hand,item:on.item,on:on.id,name:'Thing',kind:'other',shapes:item?shapesIn(item,on,box):[],box,base:p3([cx,cy]),grip:p3([cx,cy+.2]),moves:true,drawn:item?drawnKey(item):''};
}
