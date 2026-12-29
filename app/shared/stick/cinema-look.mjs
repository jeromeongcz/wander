/** Cinematic Cartoon 3D: a look over the people of Storybook Cartoon 3D. Everybody is built, posed and moved by that style;
 * only what is done with the finished drawing differs: smooth material, light from the upper left with an amber edge, deep cool shade,
 * a shadow on the floor, a softer and cooler place behind the people, and a longer lens. Nothing here knows a joint or a face. */

export const cinema3d='Cinematic Cartoon 3D';
const AMBER='#ffae45',INK='#24100f',THIN='#1b0f0a',LINE='#2a1210',SHADE='#3d2430',WARM='#ffd9a0';

/** Smooth, moulded material with firm lines: no weave, no creases, and the gold line inside the cloth is only hinted at, since the light now runs along the outside. */
export function smooth(items){
  return items.map(i=>!i?i:Array.isArray(i)?smooth(i):i.f?.p==='fiber'||i.crease?null:!i.g?i.s===THIN&&i.w>2.4?{...i,s:LINE,w:i.w*1.5}:i:i.gilt?{...i,o:.3,g:smooth(i.g)}:{...i,g:smooth(i.g)});
}
const pool=new Map();
/** A clean canvas for one use, `n` keeping those apart that are needed together. Making one is slow, so the last ones are kept by size. */
export function sheet(n,w,h){
  const key=[n,w,h].join();let c=pool.get(key);pool.delete(key);
  if(!c)c=Object.assign(document.createElement('canvas'),{width:w,height:h});
  pool.set(key,c);if(pool.size>40)pool.delete(pool.keys().next().value);
  const x=c.getContext('2d');x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;x.globalCompositeOperation='source-over';x.clearRect(0,0,w,h);x.imageSmoothingQuality='low';return x;
}
/** The shape of a picture in one colour, `w` by `h`. */
function shapeOf(n,from,w,h,color){const x=sheet(n,w,h);x.drawImage(from,0,0,w,h);x.globalCompositeOperation='source-in';x.fillStyle=color;x.fillRect(0,0,w,h);return x.canvas;}
/** A soft copy: halved until it is `radius` coarse and doubled back, which every browser does alike. Uses the sheets from `n` on. */
function soften(n,from,w,h,radius){
  const sizes=[[w,h]];for(let r=radius;r>1&&sizes.length<8;r/=2)sizes.push(sizes.at(-1).map(v=>Math.max(2,Math.ceil(v/2))));
  let last=from;const step=([a,b],to)=>{const x=sheet(to,a,b);x.drawImage(last,0,0,a,b);last=x.canvas;};
  sizes.slice(1).forEach((q,i)=>step(q,n+(i%2)));const back=sizes.slice(0,-1).reverse();back.forEach((q,i)=>step(q,n+(sizes.length-1+i)%2));return last;
}
/** Lays a picture down out of focus, `amount` from 0 (sharp) to 1. In between it is part of the way from one soft copy to the next, so a change of focus is smooth. */
export function defocus(ctx,from,w,h,amount){
  const level=Math.log2(Math.max(1,amount*h*.011)),low=Math.floor(level),k=level-low;
  if(level<.02){ctx.drawImage(from,0,0,w,h);return;}
  const x=sheet('focus',w,h);x.globalCompositeOperation='lighter';
  for(const [n,o] of [[low,1-k],[low+1,k]])if(o>.01){const soft=n?soften(20,from,w,h,2**n):from;x.globalAlpha=o;x.drawImage(soft,0,0,w,h);}
  ctx.drawImage(x.canvas,0,0,w,h);
}
/** Paints one person: `rows` are their parts from back to front, `paint` draws some of them on a canvas. `cast`: they stand on a floor that takes their shadow.
 * `seen`: the pieces already painted of whoever is painted in pieces. No outline is drawn over those, or a sleeve would look cut off from its shirt. */
export function finishPerson(ctx,{finish,m},rows,paint,cast=false,seen){
  const base=ctx.getTransform(),T=base.multiply(new DOMMatrix(m)),u=Math.hypot(T.a,T.b)*finish.size,[x1,y1,x2,y2]=finish.box,corners=[[x1,y1],[x2,y1],[x1,y2],[x2,y2]].map(([x,y])=>T.transformPoint(new DOMPoint(x,y))),xs=corners.map(p=>p.x),ys=corners.map(p=>p.y);
  // A little is painted outside the picture too, or the shade would treat its edge as the edge of the person.
  const room=.35*u,left=Math.floor(Math.max(-room,Math.min(...xs))),top=Math.floor(Math.max(-room,Math.min(...ys))),even=v=>Math.ceil(v/64)*64,right=Math.min(ctx.canvas.width+room,Math.max(...xs))-left,low=Math.min(ctx.canvas.height+room,Math.max(...ys))-top,w=even(right),h=even(low);
  if(right<2||low<2)return;
  // Fingers painted again over what they hold belong to a person who has an outline and a shadow already.
  const again=rows.every(r=>r.n.part==='grip');
  // Everything soft is worked out small.
  const k=Math.min(1,48/u),sw=Math.max(2,Math.ceil(w*k)),sh=Math.max(2,Math.ceil(h*k)),v=u*k,body=sheet(0,w,h);
  const part=(to,list)=>{to.save();to.setTransform(base.a,base.b,base.c,base.d,base.e-left,base.f-top);paint(to,list);to.restore();};
  // The head and the arms are in front of the body: each lays a soft shade on what is behind it.
  const groups=[];for(const r of rows){const front=r.n.head?'head':r.n.part==='arms'?'arms':r.n.part==='grip'?'grip':'body';if(groups.at(-1)?.front!==front)groups.push({front,rows:[]});groups.at(-1).rows.push(r);}
  for(const {front,rows:list} of groups){
    if(front==='body'){part(body,list);continue;}
    const own=sheet(1,w,h);part(own,list);
    const [dx,dy,blur,o]=front==='head'?[.02,.075,.03,.5]:[.035,.03,.025,.34],shade=soften(3,shapeOf(2,own.canvas,sw,sh,SHADE),sw,sh,blur*v);
    body.globalCompositeOperation='source-atop';body.globalAlpha=o;body.drawImage(shade,dx*u,dy*u,w,h);body.globalAlpha=1;body.globalCompositeOperation='source-over';body.drawImage(own.canvas,0,0);
  }
  const whole=sheet(1,w,h);whole.drawImage(body.canvas,0,0);
  // Round: cool shade grows towards the lower right, warm light lies along the upper left. Each is what the same shape, moved and softened, leaves free.
  const before=seen?.get(finish.id)??[],all=before.length?sheet(6,w,h):whole;if(before.length)for(const q of [...before,{canvas:whole.canvas,left,top}])all.drawImage(q.canvas,q.left-left,q.top-top);
  const soft=soften(3,shapeOf(2,all.canvas,sw,sh,'#000000'),sw,sh,.13*v),turnedAway=(dx,dy,color,how,o)=>{
    const x=sheet(2,sw,sh);x.fillStyle=color;x.fillRect(0,0,sw,sh);x.globalCompositeOperation='destination-out';x.drawImage(soft,dx*v,dy*v);
    body.globalCompositeOperation=how;body.globalAlpha=o;body.drawImage(x.canvas,0,0,w,h);
  };
  turnedAway(-.13,-.08,'#8a76b0','multiply',.6);turnedAway(.12,.11,WARM,'soft-light',.6);
  body.globalAlpha=1;body.globalCompositeOperation='destination-in';body.drawImage(whole.canvas,0,0);
  ctx.save();ctx.setTransform(1,0,0,1,0,0);
  if(cast&&finish.stands&&!again){
    // The shadow falls away from the light along the floor, softly.
    const foot=T.transformPoint(new DOMPoint(...finish.floor)),dark=soften(3,shapeOf(2,whole.canvas,sw,sh,'#1c1030'),sw,sh,.05*v),lean=.62,flat=.1,up=foot.y-top;
    ctx.save();ctx.globalAlpha=.32;ctx.transform(1,0,-lean,flat,foot.x+lean*up,foot.y-flat*up);ctx.drawImage(dark,left-foot.x,0,w,h);ctx.restore();
  }
  if(again){ctx.drawImage(body.canvas,left,top);ctx.restore();return;}
  // A firm outline around the whole person, and the amber light that shines past it.
  const line=seen?sheet(5,w,h):ctx,[lx,ly]=seen?[0,0]:[left,top];
  const edge=shapeOf(2,whole.canvas,w,h,AMBER);line.drawImage(edge,lx-.032*u,ly-.016*u);line.drawImage(edge,lx-.02*u,ly-.02*u);
  const ink=shapeOf(2,whole.canvas,w,h,INK),o=.0095*u;for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1],[.7,.7],[-.7,.7],[.7,-.7],[-.7,-.7]])line.drawImage(ink,lx+x*o,ly+y*o);
  if(seen){
    line.globalCompositeOperation='destination-out';for(const q of before)line.drawImage(q.canvas,q.left-left,q.top-top);ctx.drawImage(line.canvas,left,top);
    const own=sheet(finish.id+'/'+before.length,w,h);own.drawImage(whole.canvas,0,0);seen.set(finish.id,[...before,{canvas:own.canvas,left,top}]);
  }
  ctx.drawImage(body.canvas,left,top);ctx.restore();
}

/** What is behind the people, as a long lens sees it: a little out of focus, cooler and deeper, so they stand out. `beams`: light that falls in from the upper left. `sharp`: people are among these things, so all of it stays in focus. */
export function distance(ctx,w,h,{night=false,beams=false,sharp=false}={}){
  const own=sharp&&sheet(0,w,h);if(own)own.drawImage(ctx.canvas,0,0);
  ctx.save();ctx.setTransform(1,0,0,1,0,0);
  if(!sharp){ctx.globalAlpha=.85;ctx.drawImage(soften(3,ctx.canvas,Math.ceil(w/2),Math.ceil(h/2),Math.max(1,h/300)),0,0,w,h);ctx.globalAlpha=1;}
  ctx.globalCompositeOperation='multiply';const cool=ctx.createLinearGradient(0,0,w,h);[[0,'#e2e6ec','#8f9dd8'],[.5,'#c3cde0','#7b88c8'],[1,'#949fc6','#565ca0']].forEach(([at,day,dark])=>cool.addColorStop(at,night?dark:day));ctx.fillStyle=cool;ctx.fillRect(0,0,w,h);
  if(beams&&!night){
    ctx.globalCompositeOperation='screen';ctx.transform(1,0,.55,1,0,0);
    for(const [a,b,o] of [[-.12,.16,.3],[.2,.36,.2]]){const g=ctx.createLinearGradient(w*a,0,w*b,0);g.addColorStop(0,'rgba(255,214,150,0)');g.addColorStop(.35,`rgba(255,214,150,${o})`);g.addColorStop(.65,`rgba(255,214,150,${o})`);g.addColorStop(1,'rgba(255,214,150,0)');ctx.fillStyle=g;ctx.fillRect(w*a,0,w*(b-a),h);}
    ctx.setTransform(1,0,0,1,0,0);
  }
  // Only the things themselves are lit, not the air between them.
  if(own){ctx.globalCompositeOperation='destination-in';ctx.drawImage(own.canvas,0,0);}
  ctx.restore();
}
/** The light over the finished picture: a glow around what is bright, warm light from the upper left, and corners a little darker. */
export function cinemaLight(ctx,w,h,{time,grey=false}){
  const night=time==='night',big=Math.hypot(w,h),warm={sunset:'255,150,80',afternoon:'255,190,110',morning:'255,224,170'}[time]??'255,214,150',sw=Math.ceil(w/4),sh=Math.ceil(h/4),glow=soften(3,ctx.canvas,sw,sh,Math.max(1,h/160));
  ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalCompositeOperation='soft-light';ctx.globalAlpha=.3;ctx.drawImage(glow,0,0,w,h);ctx.globalAlpha=1;
  if(!grey){ctx.globalCompositeOperation='screen';const beam=ctx.createLinearGradient(0,0,w*.6,h*.9);beam.addColorStop(0,night?'rgba(110,130,255,.16)':`rgba(${warm},.22)`);beam.addColorStop(1,`rgba(${warm},0)`);ctx.fillStyle=beam;ctx.fillRect(0,0,w,h);}
  ctx.globalCompositeOperation='multiply';const edge=ctx.createRadialGradient(w*.46,h*.5,big*.2,w*.5,h*.5,big*.62);edge.addColorStop(0,'rgb(255,255,255)');edge.addColorStop(1,night?'rgb(92,92,150)':'rgb(172,154,184)');ctx.fillStyle=edge;ctx.fillRect(0,0,w,h);ctx.restore();
}

/** The lens: a little closer, with the floor where it was. `least` is how much height has to stay in the picture. */
export const cinemaView=({x,y,zoom},h,least)=>{const k=Math.max(1,Math.min(1.12,h/zoom/least)),half=h/zoom/2;return {x,y:y-half*(1-1/k)*.55,zoom:zoom*k};};
/** The same in the 3D world: from further away with a longer lens, and from lower down. */
export function cinemaCamera(cam){
  const [px,py,pz]=cam.position,[tx,ty,tz]=cam.target,fov=cam.fov*.84,k=Math.tan(cam.fov*Math.PI/360)/Math.tan(fov*Math.PI/360)/1.08;
  return {...cam,fov,position:[tx+(px-tx)*k,Math.max(.7,ty+(py-ty)*k-.15),tz+(pz-tz)*k]};
}
/** The chosen 3D world in this light: a stronger key, less fill, softer shadows, cooler and deeper colours. */
export const cinemaWorld=look=>({...look,id:look.id+'-cinema',key:look.key*1.12,fill:look.fill*.72,shadowRadius:Math.max(4,look.shadowRadius),grade:{...look.grade,contrast:(look.grade.contrast??1)*1.06,sat:(look.grade.sat??1)*.86,tint:(look.grade.tint??[1,1,1]).map((v,i)=>v*[.88,.93,1.04][i])}});
