/** Storybook Cartoon 3D people: the parts of the rig the owner approved, hung on the skeleton every figure moves on.
 * Somebody in a story is one of the people of the rig in clothes and colours of their own. */
import {jsx} from './runtime.mjs';
import {rigPose} from '../rig.mjs';
import {kneeFor,mix} from '../motion.mjs';
import {blend} from '../paint.mjs';
import {cloth,printed} from './storytime.mjs';
import {storybookHead,headUnits} from './storybook-head.mjs';
import {FAMILY,apron,armParts,busyHand,foot,legParts,neck,pelvis,skirt,skirtSpan,torso} from '../bookrig/family.mjs';
import {eyesOver} from '../bookrig/heads.mjs';
import {kindOf} from '../bookrig/people.mjs';

const n=v=>+v.toFixed(3),at=(p,q,t)=>[mix(p[0],q[0],t),mix(p[1],q[1],t)];
/** Units of the rig to one of the scene. A child is drawn at .75 of an adult. The boy and the little girl are equally tall, .65 of their grandmother. */
const UNIT=id=>['child','girl'].includes(id)?257.1:244.5,GROUND=.165;
/** How far the hips are over the knees of somebody who sits. */
const LAP={father:40,mother:36,child:30};
const measures=Object.fromEntries(Object.entries(FAMILY).map(([id,p])=>{
  const u=UNIT(id),who=p.who,h=v=>n(v/u),hip=h(p.hip);
  return [id,{hip,shoulder:h(p.shoulder),head:n((p.chin+eyesOver(id))/u),neck:h(p.x.shoulder),narrow:.02,swing:.42,runs:1.45,pace:.7,arm:p.arm.map(h),
    // The skeleton puts the foot .165 over the ground; the ankle of the rig is a little higher.
    leg:[h(p.hip-p.knee),n((p.knee-p.ankle)/u+p.ankle/u-GROUND+.03)],sit:n(hip-h(p.ankle+(p.knee-p.ankle)*.985+LAP[who])),lap:true,lapAt:[h(p.x.hip*1.5),.04],ear:1,phone:.5,meet:.5,rest:p.spread.map(v=>n(Math.max(1,v)*Math.PI/180+.01)),wave:2.45}];
}));
export const bookBody=look=>look.build>1.05||look.build<1&&!look.child?{...measures[kindOf(look)],neck:n(measures[kindOf(look)].neck*look.build)}:measures[kindOf(look)];

const art=(items,z,o={})=>jsx('node',{node:{kind:'art',z,items,...o}}),flat=p=>[p[0],-p[1]];
/** A part hung from a joint and turned so that it runs towards the next one; the points are in the units of the rig, y down. */
const hang=([x,y],[u,v],items)=>{const l=Math.hypot(u-x,v-y)||1,c=(v-y)/l,s=(u-x)/l;return {m:[n(c),n(-s),n(s),n(c),n(x),n(y)],g:items};},far=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
const patternOf=look=>{const p=look.pattern&&cloth[look.pattern]?.(look.topColor);return p&&{...p,size:p.size*240};};
/** The measures and clothes of somebody, for the drawings of the rig. */
function dressed(look){
  const p=FAMILY[kindOf(look)],who=p.who,wide=mix(1,look.build??1,.8),r=Object.fromEntries(Object.entries(p.r).map(([k,v])=>[k,v*(k==='shoulder'||k==='hip'?look.build??1:wide)])),top=look.top==='dress'||look.lower==='dress'?'dress':look.top==='coat'?'coat':look.top==='blouse'?look.fem&&(!p.id||p.garment==='slit')?'slit':'shirt':'round',topColor=look.topColor;
  return {...p,r,bare:p.bare.map(v=>v*wide),pants:p.pants.map(v=>v*wide),garment:top,lower:top==='dress'?'dress':look.lower,sleeve:look.long||top==='coat'?'long':top==='shirt'&&!p.id?'rolled':'short',
    top:topColor,low:top==='dress'?topColor:look.lowerColor,cuff:who==='father'&&!p.id&&topColor==='#7d7f8c'?p.cuff:undefined,
    // The light edge of the sleeves belongs to the shirt of the sheet, the apron to a blouse with a skirt.
    trim:p.trim?.color&&topColor!==p.top?undefined:p.trim,apron:top==='shirt'&&look.lower==='skirt'?p.apron:undefined,skin:look.skin,shoe:look.shoe,slippers:look.slippers!==false,pattern:patternOf(look),
    print:look.print&&{m:[who==='father'?150:who==='mother'?100:88,0,0,who==='father'?190:who==='mother'?130:116,0,who==='father'?-116:who==='mother'?-66:-62],g:look.print.map(q=>printed(q,.42,.2))}};
}
/** How far a skirt seen from the side is pushed out, by height over the ground: around the legs, and straight down from where they reach furthest. */
function aroundLegs(p,legs,hip){
  const line=legs.flatMap(([h,k,a])=>Array.from({length:21},(_,i)=>{const t=i/10,q=t<1?at(h,k,t):at(k,a,t-1);return [...q,mix(t<1?p.r.hip:p.bare[0],t<1?p.bare[0]:p.bare[1],t<1?t:t-1)+17];}));
  const reach=(y,s)=>Math.max(-999,...line.map(([x,v,r])=>Math.abs(v-y)<r?s*x+Math.sqrt(r*r-(v-y)**2):-999)),rows=Array.from({length:25},(_,i)=>hip+40-i*20),fronts=[],backs=[];
  for(const y of rows){fronts.push(Math.max(fronts.at(-1)??-999,reach(y,1)));backs.push(Math.max(backs.at(-1)??-999,reach(y,-1)));}
  const smooth=l=>l.map((v,i)=>{const w=l.slice(Math.max(0,i-1),i+2).filter(q=>q>-900);return w.length?w.reduce((a,b)=>a+b,0)/w.length:v;}),pick=l=>{const q=smooth(l);return y=>{const t=Math.max(0,Math.min(23.99,(hip+40-y)/20)),i=Math.floor(t);return mix(q[i],q[i+1],t-i);};};
  return [pick(fronts),pick(backs)];
}
/** One arm from the shoulder to the hand. */
function arm(p,view,s,{shoulder,elbow,hand},kind){
  const [a,b,c]=[shoulder,elbow,hand],up=far(a,b),fore=far(b,c),q=armParts(p,view,s,[up,fore]),flatWay=Math.abs(c[0]-b[0])>.6*fore?Math.sign(c[0]-b[0]):0,side=view==='left'||view==='right',raised=c[1]<a[1]-12;
  const palm=kind==='rest'?q.hand:busyHand(p,kind,flatWay&&kind!=='fist'?flatWay:raised?s:side?view==='left'?-1:1:-s),end=[c[0]+(c[0]-b[0]),c[1]+(c[1]-b[1])];
  const upper=hang(a,b,q.upper),lower=hang(b,c,q.forearm),palms=hang(c,end,palm);
  return {raised,items:p.sleeve==='long'?[upper,palms,lower]:q.cloth?[lower,palms,upper]:[upper,lower,palms]};
}
/** Steps straight to the viewer or away: the body stays square, the feet come up in their own place, and the arm that swings forward is seen shorter, with its hand higher. */
const steps=pose=>{const k=pose.stride,run=pose.running,swing=Math.cos(pose.gait)*k*(pose.face<0?-1:1);return {k,run,roll:.03*Math.sin(pose.gait)*k,bob:(run?.075:.035)*(1+Math.cos(2*pose.gait))*k,
  pose:{...pose,stride:0,running:false,feet:pose.feet.map((q,i)=>({...q,x:i?.2:-.2,rotation:0}))},
  arm:(a,s)=>{const f=-s*swing,up=run?.34*k+.3*f:f>0?.24*f:-.08*f,out=run?.1*k:.02*k;return {...a,elbow:[a.elbow[0]+s*out,a.elbow[1]+(run?.1*k+.06*f:.04*Math.abs(f))],hand:[a.hand[0]-s*(run?.02*k+.08*Math.max(0,f):.1*Math.max(0,f)),a.hand[1]+up]};}};};
export function StorybookPerson({poseState:asked,look:given,z=.8}){
  const toward=asked.actor.toward&&asked.stride>0?steps(asked):null;
  // Bending down for a jump is seen from where somebody stands: straight down, without turning to the side.
  const crouch=asked.leap&&asked.actor.view!=='side'?asked.stoop:0,poseState=toward?.pose??(crouch?{...asked,stoop:0}:asked);
  // Seen from the side: walking, running, kneeling, bending down, and reaching out for something or someone.
  const {reach:to}=poseState,own=poseState.body??bookBody(given),behind=poseState.actor.view==='back',aside=!behind&&!(poseState.lying>0)&&!(poseState.sitting>.2)&&(poseState.actor.view==='side'||poseState.stride>.35||poseState.kneeling>.5||!poseState.counter&&(poseState.stoop>.35||to?.weight>.5&&!to.both&&!to.joins&&!to.head&&!to.onHand&&Math.abs(to.x)>.75));
  const pose=rigPose({...poseState,...(aside?{body:{...own,neck:own.narrow,rest:[-.05,-.05]}}:{})});if(toward)Object.assign(pose,{left:toward.arm(pose.left,-1),right:toward.arm(pose.right,1),bodyS:pose.bodyS+toward.roll});
  const {x,scale,head,bodyS,nod,stride,sitting,kneeling,actor}=pose,look={...given,topColor:given.topColor??pose.shirt,skin:blend(given.skin,'#f59a45',.4)},p=dressed(look),who=p.who,own_=p.id??who,U=UNIT(own_),d=pose.face<0?-1:1,view=behind?'back':aside?d>0?'right':'left':'front',f=view==='left'?-1:1;
  const big=q=>[q[0]*U,-q[1]*U],still=(1-Math.min(1,stride*3))*[sitting,kneeling,poseState.stoop,poseState.lying,poseState.hop].reduce((k,v)=>k*(1-Math.min(1,v??0)),1);
  // ---- legs: from the hips of the rig to its ankles
  const long=[p.hip-p.knee,p.knee-p.ankle],total=long[0]+long[1],lift=p.ankle-GROUND*U,feet=[pose.p1,pose.p2].map((q,i)=>{
    const s=i?1:-1,stand=aside?0:s*(p.x.hip+(p.hip-p.ankle)*.03),lap=s*p.x.hip*1.12+d*10,X=mix(mix(q.x*U,stand,aside?still*.72:still),aside?q.x*U:lap,sitting*(1-(poseState.lying??0))),c=Math.cos(q.rotation),r=-Math.sin(q.rotation);
    return {ankle:[X+lift*r,-q.y*U-lift*c],turn:[c,r]};});
  const hips=[-1,1].map(s=>[pose.torsoX*U+(aside?0:s*p.x.hip*(look.build??1)),0]);
  // The body never hangs higher than its legs reach.
  const reach=Math.min(...feet.map(({ankle:[ax,ay]},i)=>-ay+Math.sqrt(Math.max(400,total*total-(ax-hips[i][0])**2)))),hipY=kneeling>.05?pose.hipY*U:Math.min(pose.hipY*U,reach)-((toward?.bob??0)+.5*crouch*own.hip)*U,down=hipY-pose.hipY*U;
  const legs=hips.map(([hx],i)=>{
    const h=[hx,hipY],a=[feet[i].ankle[0],-feet[i].ankle[1]],bend=sitting>.3&&!aside?(i?1:-1):d,free=kneeFor(h,a,...long,bend),half=at(h,a,long[0]/total),off=far(free,half);
    // Legs that are all but straight are drawn straight, or somebody standing looks as if about to sit.
    let k=at(half,free,sitting>0&&!aside?0:mix(Math.min(1,Math.max(0,(off-54)/50)),1,Math.min(1,stride*2)));
    if(sitting>0&&!aside)k=at(k,[a[0],a[1]+long[1]*.985],Math.min(1,sitting*1.2));
    // The knee of a foot that comes up points at the viewer: the thigh stays long and the shin is seen shorter.
    if(toward)k=at(h,a,Math.min(.62,long[0]*.96/far(h,a)));
    // From the front both knees bend outwards, a little.
    else if(!aside&&!sitting&&!kneeling&&stride<.01)k=at(half,kneeFor(h,a,...long,i?1:-1),.3*Math.min(1,Math.max(0,(off-54)/50)));
    if(kneeling)k=at(k,[hx+d*30,p.bare[0]+12],kneeling);
    return [h,k,a];});
  const trousers=p.lower==='trousers',gown=['skirt','dress'].includes(p.lower),front=!aside&&!(kneeling>.3);
  const legItems=legs.map(([h,k,a],i)=>{
    const s=i?1:-1,[H,K,A]=[h,k,a].map(flat),tl=far(H,K),q=legParts(p,view,s,!aside&&tl<long[0]*.45?'sit':'stand',[tl,far(K,A)]),shin=q.shin??legParts(p,view,s,'stand',[tl,far(K,A)]).shin,[c,r]=feet[i].turn,sole={m:[n(c),n(r),n(-r),n(c),n(A[0]),n(A[1])],g:foot(p,front?view:d>0?'right':'left',s)};
    // A thigh pointing at the viewer covers the top of the shin.
    const thigh=hang(H,K,q.thigh),low=hang(K,A,shin);
    return trousers?[sole,...(q.len?[low,thigh]:[thigh,low])]:q.len?[low,sole,thigh]:[thigh,low,sole];});
  const nearLeg=d>0?0:1;
  // Under a skirt only what comes out below the hem is drawn, so a knee never shows through it.
  const top=p.hip,hem=p.skirt?.hem??(who==='child'?168:152),room=Math.min(1,Math.max(.12,(hipY-(who==='child'?60:34))/(top-hem))),under=gown&&!sitting?n(-hipY+(top-hem)*room-22):null,legsOf=g=>under===null?g:{clip:`M-900 ${under} L900 ${under} L900 900 L-900 900 Z`,g};
  // ---- the upper body, turned around the hips
  const c=n(Math.cos(bodyS)),sn=n(-Math.sin(bodyS)),turned=(items,[tx,ty]=[0,0])=>({m:[c,sn,-sn,c,n(pose.torsoX*U),n(-hipY)],g:[{m:[1,0,0,1,tx,ty],g:[items]}]}),build=look.build??1,wide=items=>({m:[build,0,0,1,0,0],g:items});
  const arms=[pose.left,pose.right].map((a,i)=>{
    const s=i?1:-1,[S,e,h]=[a.shoulder,a.elbow,a.hand].map(v=>{const q=big(v);return [q[0],q[1]-down+.08*U*pose.shrug];}),g=pose.gesture,way=k=>s===(pose.directions[k]??d),reaching=aside&&to?.weight>.5&&!to.both&&!(poseState.stoop>.35)?to.side??Math.sign(to.x):0,raised=h[1]<S[1]-12;
    const busy=!!(poseState.holds||poseState.carry||to?.weight>.3||poseState.call?.k),held=busy||pose.running&&stride>.35||toward?.run&&toward.k>.35,kind=g.wave>.3&&way('wave')?'open':g.point>.3&&way('point')?'point':reaching===s?'open':g.surprised>.5||g.shrug>.4||poseState.acting?.[s<0?'left':'right'].weight>.5||to?.both&&to.weight>.3&&to.spread>.9||raised&&!held?'open':raised||held?'fist':'rest';
    return {held,busy,...arm(p,view,s,{shoulder:S,elbow:e,hand:h},kind)};});
  const [near,off]=d>0?arms:[arms[1],arms[0]],held=arms[0].held,level=Math.abs(pose.left.hand[0]-pose.right.hand[0])<.4;
  // ---- the skirt hangs from the hips; it is shorter in the picture when the hips come down
  let gownItems=null,apronItems=null;
  // The apron hangs over the skirt and the shirt and moves with the skirt.
  if(gown){
   const hung=skirt=>{
    const sway=(-.09*stride*d+.014*Math.sin(pose.t*2.1)*d+.06*Math.sin(pose.gait)*stride)*U,snug=p.skirt?(p.x.hip+p.r.hip)/90:who==='child'?.86:1,drop=v=>v<top?top+(v-top)*room:v;
    if(sitting>.55&&!aside){
      const push=(legs[0][1][0]+legs[1][1][0])/2-pose.torsoX*U;
      return {m:[build,0,0,1,n(pose.torsoX*U+push*.5),n(-hipY)],g:[{m:[1,0,n(push/200),1,0,0],g:skirt(p,'front','sit')}]};
    }else if(aside){
      const [ahead,back]=aroundLegs(p,legs.map(l=>l.map(([u,v])=>[(u-pose.torsoX*U)*f,v])),hipY),edge=[[534,60,60],[400,76,80],[300,84,88],[220,92,98],[150,104,106]],own=(h,j)=>{const span=p.skirt&&skirtSpan(p,true),q=span&&(span.top-h)/(span.top-span.hem),v=span?534-382*q:h;let i=0;while(i<3&&v<edge[i+1][0])i++;const a=edge[i],b=edge[i+1];return mix(a[j],b[j],Math.max(0,Math.min(1,(a[0]-v)/(a[0]-b[0]))))*(span?mix(span.a,span.b,Math.max(0,Math.min(1,q))):1);},s=!p.skirt&&who==='child'?.86:1,flow=f*sway;
      return {m:[1,0,0,1,n(pose.torsoX*U),n(-hipY)],g:skirt(p,view,'stand',([u,v])=>{
        const t=Math.max(0,Math.min(1,(top-v)/(top-hem))),w=drop(v),y=hipY+(w-top),a=own(v,1)*s,b=own(v,2)*s,soft=Math.min(1,t*7),A=Math.max(a,mix(a,ahead(y),soft)),B=Math.max(b,mix(b,back(y),soft)),q=(u+b)/(a+b);
        return [mix(-B,A,q)+flow*t,w];})};
    }
    return {m:[build,0,0,1,n(pose.torsoX*U),n(-hipY)],g:skirt(p,view,'stand',([u,v])=>[u+sway*Math.max(0,(top-v)/(top-hem)),drop(v)])};
   };
   gownItems=hung(skirt);if(p.apron&&!behind)apronItems=hung(apron);
  }
  // ---- the head turns on the neck
  // A head held a little to one side: seen from behind it is the other side, and from the side it is straight.
  const turn=nod*.8+bodyS+(aside?0:behind?-1:1)*(actor.seed%2?.03:-.03)*(1-stride)*(1-pose.lying)*(1-(poseState.call?.k??0))-.07*(pose.gesture.proud??0)*-d,E=p.chin+eyesOver(own_)-p.neckTop,[hx,hy]=big(head),lean=v=>[-Math.sin(v)*E,-Math.cos(v)*E],[u0,v0]=lean(bodyS),[u1,v1]=lean(turn),spot=[hx+u1-u0+(aside?2*f:0),hy+v1-v0-down],hu=headUnits(look),face=storybookHead(look,{...pose,actor,acting:poseState.acting,profile:aside},behind),headAt=items=>({m:[n(hu*Math.cos(turn)),n(-hu*Math.sin(turn)),n(hu*Math.sin(turn)),n(hu*Math.cos(turn)),n(spot[0]),n(spot[1])],g:items});
  const rig=(items,level_)=>art([{m:[n6(1/U),0,0,n6(1/U),0,0],g:items}],level_);
  return jsx('group',{position:[x,0,z],scale},
    art([{e:[0,-.03,.7*build,.1],f:{q:[0,-.03,.7],c:[[0,'#1a0a10',.45],[1,'#1a0a10',0]]}}],-.02),
    // From the side the near leg passes in front of the far one.
    aside?rig([legsOf([legItems[1-nearLeg]]),!gown&&turned(wide(pelvis(p,view))),legsOf([legItems[nearLeg]])],.005):rig([!gown&&turned(wide(pelvis(p,view))),legsOf(legItems)],.005),
    gownItems&&rig([gownItems],.011),
    rig([headAt(face.back),turned([neck(p,view)],[aside?-4*f:0,p.hip-p.neck])],.018),
    rig([turned([wide(torso(p,view))],[0,p.hip-p.waist])],.02),
    apronItems&&rig([apronItems],.024),
    // Hands that take something off the table reach over it; somebody walking or standing has the far arm behind the body and the legs, unless it holds something.
    [off,near].map((a,i)=>rig(a.items,!i&&aside&&!a.raised&&(still>.5&&!held&&level||stride>.35&&!a.busy)?.002:behind&&held||!i&&aside&&!a.raised&&(stride>.35||!to?.both)&&!(stride>.35&&to?.weight>.3)?.015:to?.weight>.3&&to.y<1.95||poseState.counter?1:(a.raised?.08:.03)+i*.005)),
    rig([headAt(face.front)],.07));
}
const n6=v=>+v.toFixed(7);
