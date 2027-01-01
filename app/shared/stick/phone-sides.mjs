/** A phone from its back, or with its screen dark, made from its own front so that they always belong together. */
import {boxOf} from './dressing.mjs';
/** What can be on the screen of a phone that has a picture of its own for it. Any other phone shows its front then. */
export const phoneScreens={messages:'Messages',video:'Video call',voice:'Voice call',dialer:'Dialer'};
/** From where a small thing with a drawing for it can be seen; `broken` is how it looks then. Without one it shows as it was drawn. */
export const thingSides={front:'The front',back:'The back',left:'Its left side',right:'Its right side',broken:'Broken'};
export const phoneSides=['front','off','back','ear','left','right','broken',...Object.keys(phoneScreens)];
const area=([x1,y1,x2,y2])=>(x2-x1)*(y2-y1);
/** The body and the screen of an upright thing with a screen, or null. */
function partsOf(shapes=[]){
  if(!shapes.length)return null;
  const boxes=shapes.map(boxOf),all=[Math.min(...boxes.map(b=>b[0])),Math.min(...boxes.map(b=>b[1])),Math.max(...boxes.map(b=>b[2])),Math.max(...boxes.map(b=>b[3]))];
  const body=boxes.findIndex((b,i)=>['rect','polygon'].includes(shapes[i].type)&&area(b)>=area(all)*.8);
  if(body<0||all[3]-all[1]<(all[2]-all[0])*1.3)return null;
  const screens=boxes.map((b,i)=>({i,part:area(b)/area(boxes[body])})).filter(({i,part})=>i>body&&['rect','polygon'].includes(shapes[i].type)&&part>=.45&&part<.95).sort((a,b)=>a.part-b.part);
  return screens.length?{boxes,body,screen:screens[0].i}:null;
}
export const hasScreen=model=>!!partsOf(model?.shapes);
export const isPhone=model=>hasScreen(model)||/\b(cell|smart|tele|mobile )?phones?\b|telepono/i.test(model?.name??'');
/** Who is on a call with this phone, so it belongs at their ear, or undefined. Shots planned before 'ear' existed say 'back' for a call: there, whoever speaks with it is calling. */
export function callerOf(prop,actions=[],object=prop.instance??prop.model){
  // The back of a phone being read is visible too. Speech alone must not move
  // that phone to the reader's ear.
  if(prop.reader)return;
  if(!['back','ear'].includes(prop.side))return;
  const who=prop.holder??actions.find(a=>a.kind==='pickup'&&a.object===object)?.subject;
  return who&&(prop.side==='ear'||actions.some(a=>a.kind==='talk'&&a.subject===who))?who:undefined;
}
const single=new WeakMap();
/** One phone out of a design that draws several, such as "Mga cellphone": nobody holds all of them. The `n`th person gets the `n`th colour. Any other design comes back as it is. */
export function onePhone(model,n=0){
  if(hasScreen(model)||!isPhone(model)||!/\bmga\b|phones\b/i.test(model.name))return model;
  const bodies=model.shapes.filter(s=>['rect','polygon'].includes(s.type)),sizes=bodies.map(s=>area(boxOf(s))),colors=bodies.filter((_,i)=>sizes[i]>=Math.max(...sizes)*.4).map(s=>s.color);
  if(colors.length<2)return model;
  const color=colors[Math.max(0,n)%colors.length],known=single.get(model)??{};
  known[color]??={...model,id:model.id+'-one'+color,name:'Cellphone',shapes:[{type:'rect',color,points:[-.5,0,.5,2],width:.02,glow:false},{type:'rect',color:'#bfe3f2',points:[-.42,.16,.42,1.86],width:.02,glow:true}]};
  single.set(model,known);return known[color];
}
/** What somebody on a video call can be seen doing. */
export const onScreen=['talk','wave','nod','blink','smile','sad','fear','angry','surprised','cry','laugh','think','confused','tired','worried','proud'];
/** Who is seen on a video call: `them` on the large picture and `me`, who has the phone, on the small one. Without a caller it is somebody of the story who is not in the shot. */
export function onVideo(prop,actors=[],cast=[],actions=[]){
  const here=actors.map(a=>a.id),holder=prop.holder??actions.find(a=>a.kind==='pickup'&&a.object===(prop.instance??prop.model))?.subject,asked=prop.caller!==holder&&[...cast,...here].includes(prop.caller)?prop.caller:undefined;
  const them=asked??cast.find(id=>id&&!here.includes(id))??here.find(id=>id!==holder),me=holder??[...here,...cast].find(id=>id&&id!==them);
  return {...(them?{them}:{}),...(me&&me!==them?{me}:{})};
}
const made=new WeakMap();
export function phoneSide(model,side){
  if(!model||side!=='off'&&side!=='back'&&!phoneScreens[side]&&!model.sides?.[side])return model;
  const known=made.get(model)??{};if(known[side])return known[side];
  // The wheels of a vehicle are drawn on their own, so its sides are only for the vehicle itself.
  const own=model.sides?.[side];if(own?.parts)return model;
  if(own||phoneScreens[side]){const seen=own?{...model,id:model.id+'-'+side,shapes:own.shapes}:model;made.set(model,{...known,[side]:seen});return seen;}
  const parts=partsOf(model.shapes);if(!parts)return model;
  const {boxes,body,screen}=parts,[x1,y1,x2,y2]=boxes[side==='back'?body:screen],w=x2-x1,h=y2-y1;
  const plain=(type,color,points)=>({type,color,points,width:.02,glow:false}),lens=(x,y,r)=>[plain('ellipse','#8b95a5',[x,y,r,r]),plain('ellipse','#10151d',[x,y,r*.72,r*.72]),plain('ellipse','#5f7f9f',[x-r*.22,y+r*.22,r*.2,r*.2])];
  const within=b=>b[0]>=x1-.01&&b[1]>=y1-.01&&b[2]<=x2+.01&&b[3]<=y2+.01;
  const shapes=side==='off'
    ?[...model.shapes.flatMap((s,i)=>i===screen?[{...s,color:'#12161e',glow:false}]:i>screen&&within(boxes[i])?[]:[{...s,glow:false}]),plain('polygon','#232a36',[x1+w*.62,y2-h*.03,x1+w*.86,y2-h*.03,x1+w*.38,y1+h*.45,x1+w*.14,y1+h*.45])]
    // Buttons on the edge are seen from behind too.
    :[...model.shapes.filter((s,i)=>i<=body||!within(boxes[i])).map(s=>({...s,glow:false})),plain('rect','#3a4454',[x1+w*.08,y2-h*.27,x1+w*.46,y2-h*.04]),...lens(x1+w*.27,y2-h*.1,w*.12),...lens(x1+w*.27,y2-h*.205,w*.12),plain('ellipse','#f3e7b8',[x1+w*.4,y2-h*.155,w*.03,w*.03])];
  const result={...model,id:model.id+'-'+side,shapes};
  made.set(model,{...known,[side]:result});return result;
}
