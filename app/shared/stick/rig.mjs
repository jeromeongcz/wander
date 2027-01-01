import {kneeFor,mix} from './motion.mjs';
import {takeHold} from './grips.mjs';
// Shared articulation for all artwork styles. Only geometry and fills differ. A style may bring its own proportions as `pose.body`.
export const standard={hip:1.55,shoulder:2.30,head:3.35,neck:.46,narrow:.24,arm:[.55,.49],leg:[.72,.69],sit:.62};
function armPose(shoulder,upperAngle,lowerAngle,[len,fore]){const elbow=[shoulder[0]+Math.sin(upperAngle)*len,shoulder[1]-Math.cos(upperAngle)*len];const hand=[elbow[0]+Math.sin(lowerAngle)*fore,elbow[1]-Math.cos(lowerAngle)*fore];return {shoulder,elbow,hand}}
/** Lying people are turned around their middle; on a bed that lies higher than on the ground. */
const MIDDLE=2.2,bedTop=.93;
/** How far somebody in bed leans up against the pillow. */
export const BED_REST=.2;
export const turned=pose=>{const flat=pose.actor.head?0:pose.lying??0;return {flat,angle:flat*(Math.PI/2-(pose.actor.bed&&!pose.actor.ownBed?BED_REST:0))*(pose.face<0?-1:1),middle:mix(MIDDLE,pose.actor.bed?bedTop+.72:.8,flat),from:MIDDLE};};
export const liftOf=pose=>(pose.actor.y??0)+(pose.custom?pose.custom.lift*pose.custom.weight:0)+(pose.hop?pose.altitude:0);
/** Where a point of a figure is in the picture, also in the air or lying down. */
export function worldPoint(pose,[x,y]){
 const {angle,middle,from}=turned(pose),s=pose.actor.scale,up=y-from;
 return [pose.x+(x*Math.cos(angle)-up*Math.sin(angle))*s,liftOf(pose)+(middle+x*Math.sin(angle)+up*Math.cos(angle))*s];
}
/** The other way round: which point of a figure is at this place of the picture. */
export function bodyPoint(pose,[X,Y]){
 const {angle,middle,from}=turned(pose),s=pose.actor.scale,dx=(X-pose.x)/s,dy=(Y-liftOf(pose))/s-middle;
 return [dx*Math.cos(angle)+dy*Math.sin(angle),from-dx*Math.sin(angle)+dy*Math.cos(angle)];
}
/** Somebody on a seat of the drawn place: the hips are where the seat is, and hands go where the table and the things on it are. `seat` comes from seating.mjs. */
function seatedPose(poseState){
 const {seat,sitting}=poseState,k=sitting,body=poseState.body??standard;
 return {...poseState,face:mix(poseState.face,seat.side&&!seat.open?seat.d:poseState.face,k),body:{...body,...(seat.side?{neck:mix(body.neck,seat.open?body.neck:body.narrow,k),lap:false}:{}),sit:body.hip-seat.hip},feet:poseState.feet.map((f,i)=>({...f,x:mix(f.x,seat.feet[i][0],k),y:mix(f.y,seat.feet[i][1],k)}))};
}
export function rigPose(asked){
 const poseState=asked.seat&&asked.sitting>0&&!asked.settled?{...seatedPose(asked),settled:true}:asked,seat=poseState.seat;
 const {actor,t,x,face,feet,stride,gait,running,gesture,directions={},blink,sitting,lying=0,altitude=0,flap=0,custom}=poseState,w=custom?.weight??0,B=poseState.body??standard,blend=(value,key)=>w?mix(value,custom[key],w):value;
 // Depth travel foreshortens the horizontal stride. Keep each foot on
 // its own track while retaining the grounded and lifted phases.
 const depth=actor.walkDepth??0,profile=stride*(1-depth);
 const travel=poseState.movement?.face??(face<0?-1:1);
 const projected=feet.map((p,i)=>depth?{...p,x:mix(p.x,i?.19:-.19,depth),
   y:p.y-Math.max(-.10,Math.min(.10,(p.x-(i?.2:-.2))*travel*(actor.walkToward??0)*.24))*depth*stride,
   rotation:(p.rotation??0)*(1-depth*.8)}:p);
 // Sitting puts the feet out in front, so the bent knees read as a seat.
 const reachOut=(face<0?-1:1)*.62*sitting*(1-lying),lap=B.lap?sitting*(1-lying):0,ahead=seat?.open?seat.d:face<0?-1:1,{kneeling=0,stoop=0,hop=0}=poseState,crossing=seat?.open?0:(gesture.turn??0)*(1-face*face),[p1,p2]=projected.map((p,i)=>kneeling?{...p,x:mix(p.x,p.x*.6-ahead*.55,kneeling)}:hop?{...p,x:p.x*(1-.3*hop),y:p.y+.16*hop}:crossing?{...p,y:p.y+(i?.16:.05)*crossing}:seat?.side?p:lap?{...p,x:mix(p.x,(i?.21:-.21)+ahead*.4,lap)}:reachOut&&!seat?{...p,x:p.x+reachOut}:p);
 const {acting}=poseState,play=(value,side,part)=>acting?.[side].weight?mix(value,acting[side][part],acting[side].weight):value;
 const {old,scale}=actor,wave=gesture.wave,point=gesture.point,shrug=gesture.shrug,talk=gesture.talk,nod=gesture.nod*.085*Math.sin(t*7)+talk*.042*Math.sin(t*6)+(w?custom.head*w:0)+(gesture.confused??0)*.2+(acting?.head??0)
  // On a pillow the head stays nearly upright, however the body lies; on a call the phone keeps it where it is.
  -(actor.bed&&!actor.head?ahead*.95*lying*(1-(poseState.call?.k??0)):0);
 const think=gesture.think??0,breathing=.013*Math.sin(t*3.0+(old?1.8:0))-(gesture.laugh??0)*.07*Math.abs(Math.sin(t*12));
 const desiredHip=B.hip-.075*stride+.045*stride*(1-Math.cos(gait*2))+breathing+(running?.09*stride*Math.max(0,Math.sin(gait*2)):0)-sitting*B.sit-.1*crossing-stoop*.42*B.hip*(1-sitting);
 const hipSpread=mix(.17,.075,profile);
 const reach=(p,hx)=>p.y+Math.sqrt(Math.max(.25,(B.leg[0]+B.leg[1]-.01)**2-(p.x-hx)**2))-.016;
 const projection=actor.walkDepth??0;
 const limit=Math.min(...[p1,p2].map((p,i)=>{
  const side=i?hipSpread:-hipSpread,flat=reach(p,side);
  // The hidden forward component still uses leg length when walking
  // toward the camera. Keep the hip low enough for the planted foot.
  return mix(flat,reach({x:(feet[i].x-(i?.2:-.2))*(face<0?-1:1),y:feet[i].y},0),projection);
 }));
 const hipY=mix(Math.min(desiredHip,limit),B.leg[0]+.18,kneeling)-(w?custom.crouch*w:0);
 const shirt=actor.color,tone=old?'#547c71':'#857053';
 // Arms counter-swing against the opposite leg; elbow trails the shoulder. The arm that holds something hardly swings.
 const counter=Math.cos(gait)*(running?1.05:.69*(B.pace??1))*stride*face;
 const bodyS=-.095*profile*face-.11*(running?profile*face:0)+.016*Math.sin(gait)*stride+.009*Math.sin(t*2.6)-(w?custom.lean*w:0)+(acting?.lean??0)+(poseState.peekLean??0)-(seat?(seat.lean+.022*Math.sin(t*.9+(actor.seed??1)*2))*sitting:0)-stoop*.55*ahead-.14*crossing*(directions.turn??ahead);
 const torsoX=.055*profile*face;
 const pose=(x,y)=>[torsoX+x*Math.cos(bodyS)-(y-B.hip)*Math.sin(bodyS),hipY+x*Math.sin(bodyS)+(y-B.hip)*Math.cos(bodyS)];
 const up=B.shoulder+.12*shrug,Lsh=pose(mix(-B.neck,-B.narrow,profile),up),Rsh=pose(mix(B.neck,B.narrow+.05,profile),up);
 // A shrug opens both forearms up and out; in a jump the arms fly up.
 const open=(value,to)=>mix(mix(value,to,shrug),Math.sign(to)*(Math.abs(to)<1?1.9:2.5),hop);
 // Hands hang at the sides, or rest in front when the body says so.
 const [out,inward]=B.rest??[.14,.26],idleL=-out+.022*Math.sin(t*2.4),idleR=out+.025*Math.sin(t*2.2+.8),fold=inward-out;
 const normalL=mix(idleL,counter-.05,profile),load=poseState.holds?.3:1,strideR=profile*load,normalR=mix(idleR,-counter*load+.05,strideR);
 // Which way the forearms bend in a walk. A body with `swing` bends them forward, whichever way it goes.
 const bendL=B.swing?(running&&B.runs||B.swing)*(face<0?-1:1):.24,bendR=B.swing?bendL:.30;
 const sway=.19*Math.sin(t*9.5)+.05*Math.sin(t*19);
 // Seen from the side the near arm waves. It is lifted out towards us, so its upper arm looks shorter: the elbow stays close to the chest and the hand comes up beside the face.
 const front=face<0?-1:1,near=poseState.profile&&wave>0?-front:0,taken=poseState.holds?.length===1&&poseState.holds[0].owned&&poseState.holds[0].side,/* The hand that holds something does not let go of it to wave or point. */waveDir=near||(taken?-taken:directions.wave??front),pointDir=taken?-taken:directions.point??front,wag=near?sway*.6:sway;const leftW=Math.max(waveDir<0?wave:0,pointDir<0?point:0),rightW=Math.max(waveDir>0?wave:0,pointDir>0?point:0);
 // A wave: the upper arm out from the shoulder, a little above level, the elbow bent and the forearm up. It stays short of upright, so the head is free.
 const RAISE=1.72,UP=2.86,ASIDE=1.32,across=Math.sin(ASIDE)*B.arm[0],
  // The thumb stays in front of the nose at every moment of the wave: a short arm is seen nearer its full length, and then leans forward.
  room=(B.nose??0)+.19+Math.max(0,front*(pose(0,B.head)[0]-pose(0,B.shoulder)[0])),short=Math.min(1,Math.max(.7,(room-Math.sin(2.944)*B.arm[1])/across)),rise=Math.min(2.8,Math.PI-.144-Math.asin(Math.min(.9,Math.max(0,(room-short*across)/B.arm[1]))));
 const aim=[pointDir<0?point:0,pointDir>0?point:0];// Only the arm that points is lowered to point.
 const [L,R]=[-1,1].map(side=>near===side?{raise:front*ASIDE,up:front*rise,arm:[B.arm[0]*mix(1,short,wave),B.arm[1]]}:{raise:side*RAISE,up:side*UP,arm:B.arm});
 const left=armPose(Lsh,play(blend(open(mix(normalL,L.raise+aim[0]*.07,leftW),-.5),'leftUpper'),'left','upper'),play(blend(open(mix(normalL+mix(-fold,bendL,stride),L.up+wag*wave+aim[0]*(UP-1.78),leftW),-2.1),'leftLower'),'left','lower'),L.arm);
 const right=armPose(Rsh,play(mix(blend(open(mix(normalR,R.raise-aim[1]*.07,rightW),.5),'rightUpper'),.3,think),'right','upper'),play(mix(blend(open(mix(normalR+mix(fold,bendR,strideR),R.up+wag*wave-aim[1]*(UP-1.78),rightW),2.1),'rightLower'),-2.36,think),'right','lower'),R.arm);
 // Between a gesture and a hand at rest the joints turn, so upper arm and forearm keep their lengths on the way.
 const toRest=(arm,elbow,hand,free)=>{
  const turns=(e,h)=>[Math.atan2(e[0]-arm.shoulder[0],arm.shoulder[1]-e[1]),Math.atan2(h[0]-e[0],e[1]-h[1])],[u,l]=turns(arm.elbow,arm.hand),[a,b]=turns(elbow,hand),fore=Math.hypot(hand[0]-elbow[0],hand[1]-elbow[1]),upper=Math.hypot(arm.elbow[0]-arm.shoulder[0],arm.elbow[1]-arm.shoulder[1]);
  Object.assign(arm,armPose(arm.shoulder,mix(u,a,free),mix(l,b,free),[mix(upper,B.arm[0],free),mix(B.arm[1],fore,free)]));return mix(l,b,free);
 };
 // A body with a `lap` sits turned to the viewer: hands on the thighs, unless a gesture needs them.
 if(lap)for(const [arm,side,used] of [[left,-1,leftW],[right,1,Math.max(rightW,think)]]){
  const free=lap*(1-used)*(1-Math.min(1,shrug))*(1-(acting?.[side<0?'left':'right'].weight??0)),[wide,turn]=B.lapAt??[.25,.27],to=[torsoX+side*wide+ahead*turn,hipY+.07],elbow=kneeFor(arm.shoulder,to,...B.arm,side);
  if(free>0)toRest(arm,elbow,to,free);
 }
 if(seat){
  const talks=Math.max(acting?.left.weight??0,acting?.right.weight??0),far=ahead>0?'right':'left';
  for(const [arm,key,side,used] of [[left,'left',-1,leftW],[right,'right',1,Math.max(rightW,think)]]){
   const set=seat.fixed[key],own=!set&&seat.arms?.[key];
   // On a sofa each hand has its place on the own body. Elbow and wrist follow from the shoulder and the length of the bones, whatever the body does.
   if(own){
    const free=sitting*(1-used)*(1-Math.min(1,shrug)),elbow=kneeFor(arm.shoulder,own.to,...B.arm,own.bend),d=Math.hypot(own.to[0]-elbow[0],own.to[1]-elbow[1])||1;
    // The wrist turns with the rest of the arm, so the hand never snaps.
    arm.palm=mix(toRest(arm,elbow,own.to.map((v,i)=>elbow[i]+(v-elbow[i])/d*B.arm[1]),free),own.palm,free);if(free>.6)arm.kind=own.hand;continue;
   }
   let to=seat[key],free=sitting*(set?1:(1-used)*(1-Math.min(1,shrug))*(seat.side?1:1-(acting?.[key].weight??0)));if(!to)continue;
   // Seen from the side the far hand does the talking, unless it holds something.
   if(seat.side&&talks&&key===far&&!set)to=[mix(to[0],torsoX+ahead*(.62+.05*Math.sin(t*4)),talks),mix(to[1],hipY+.62*(B.shoulder-B.hip)+.07*Math.sin(t*5.3),talks)];
   const elbow=kneeFor(arm.shoulder,to,...B.arm,seat.side?-ahead:to[1]>arm.shoulder[1]-.35?-side:side),d=Math.hypot(to[0]-elbow[0],to[1]-elbow[1])||1,hand=to.map((v,i)=>elbow[i]+(v-elbow[i])/d*Math.min(d,B.arm[1]));
   if(free>0)toRest(arm,elbow,hand,free);
  }
 }
 // Arms aimed at a point, for actions that touch another character: the near arm, or both.
 const head=pose(0,B.head);head[1]-=(B.nod??.17)*gesture.nod*(.5-.5*Math.cos(t*8));
 // What is held, taken, drunk from or eaten: see grips.mjs.
 const {holds,eat}=poseState,used=side=>Math.min(1,Math.max(waveDir===side?wave:0,pointDir===side?point:0,side>0?think:0,shrug,hop)),mouth=poseState.mouth??[head[0],head[1]-.5*(poseState.headSize??1)];
 const got=holds?.length||eat?takeHold(poseState,{left,right,B,at:pose,ahead,aside:!!poseState.aside,mouth,free:{'-1':used(-1),1:used(1)},floor:poseState.floor??0,turning:poseState.turning??0}):null;
 const led=got&&holds?.map(h=>[h.id,h.side<0?left:right,(h.side<0?left:right).hand]);
 const aimed=poseState.reach?.hold===undefined&&!(poseState.reach&&eat)?poseState.reach:null;
 if(aimed?.weight)for(const [arm,side] of [[left,-1],[right,1]]){
  if(!aimed.both&&side!==(aimed.side??(aimed.x<0?-1:1)))continue;
  // Spread sends each hand to its own side of the point.
  const top=aimed.head,target=aimed.onHand?[...(side<0?right:left).hand]:[aimed.x+side*(aimed.spread??0),aimed.y].map((v,i)=>top?mix(v,head[i]+(i?top.y:ahead*(top.x??0)+side*(top.spread??0)),top.k):v),elbow=kneeFor(arm.shoulder,target,...B.arm,target[0]<arm.shoulder[0]?1:-1),d=Math.hypot(target[0]-elbow[0],target[1]-elbow[1])||1;
  const hand=[elbow[0]+(target[0]-elbow[0])/d*B.arm[1],elbow[1]+(target[1]-elbow[1])/d*B.arm[1]];
  arm.elbow=arm.elbow.map((v,i)=>mix(v,elbow[i],aimed.weight));arm.hand=arm.hand.map((v,i)=>mix(v,hand[i],aimed.weight));
 }
 // Hands at work behind a table come up over its edge, where they can be seen.
 const ledge=poseState.counter;
 if(ledge)for(const [arm,side] of [[left,-1],[right,1]])if(!got&&arm.hand[1]<ledge.y){
  const target=[arm.hand[0],ledge.y],elbow=kneeFor(arm.shoulder,target,...B.arm,-side);
  arm.elbow=arm.elbow.map((v,i)=>mix(v,elbow[i],ledge.weight));arm.hand=arm.hand.map((v,i)=>mix(v,target[i],ledge.weight));
 }
 // A phone at the ear, on the side of the head where that ear is. The other hand stays free.
 const call=poseState.call;
 if(call?.k){
  const arm=call.side<0?left:right,r=poseState.headSize??1,target=[head[0]+call.side*((B.ear??.8)*r),head[1]-.3*r],elbow=kneeFor(arm.shoulder,target,...B.arm,-call.side),d=Math.hypot(target[0]-elbow[0],target[1]-elbow[1])||1;
  const hand=target.map((v,i)=>elbow[i]+(v-elbow[i])/d*Math.min(d,B.arm[1]));
  arm.elbow=arm.elbow.map((v,i)=>mix(v,elbow[i],call.k));arm.hand=arm.hand.map((v,i)=>mix(v,hand[i],call.k));
  if(call.k>.5){arm.grip="fist";arm.over=true;}
 }
 // A world contact is projected into this figure's picture plane. Keep both
 // arm segments at their authored lengths while reaching toward it.
 for(const side of ['left','right']){
  const contact=poseState.worldContact?.[side];
  if(!contact?.weight)continue;
  const arm=side==='left'?left:right,raw=bodyPoint(poseState,[poseState.x+contact.point[0],contact.point[1]]),
    S=arm.shoulder,dx=raw[0]-S[0],dy=raw[1]-S[1],d=Math.hypot(dx,dy)||1,
    reach=Math.min(d,B.arm[0]+B.arm[1]-.003),to=[S[0]+dx/d*reach,S[1]+dy/d*reach],
    bend=side==='left'?-1:1;
  // A contact marks the palm on the object, while the rig ends at the wrist.
  // Keep the fingers on the surface instead of extending past it.
  if(contact.grip){
    const amount=Math.min(.11,d*.18),r=Math.hypot(to[0]-S[0],to[1]-S[1])||1;
    to[0]-=(to[0]-S[0])/r*amount;to[1]-=(to[1]-S[1])/r*amount;
  }
  const elbow=kneeFor(S,to,...B.arm,bend);
  const angle=(a,b)=>Math.atan2(b[0]-a[0],a[1]-b[1]),
    turn=(a,b)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*contact.weight,
    upper=turn(angle(S,arm.elbow),angle(S,elbow)),lower=turn(angle(arm.elbow,arm.hand),angle(elbow,to));
  arm.elbow=[S[0]+Math.sin(upper)*B.arm[0],S[1]-Math.cos(upper)*B.arm[0]];
  arm.hand=[arm.elbow[0]+Math.sin(lower)*B.arm[1],arm.elbow[1]-Math.cos(lower)*B.arm[1]];
  if(contact.grip&&contact.weight>.5)arm.grip='fist';
 }
 // Whatever else moved the hand since, such as a hat on its way to the head, took the thing along.
 for(const [id,arm,was] of led||[])if(got.placed[id])got.placed[id].at=got.placed[id].at.map((v,i)=>v+arm.hand[i]-was[i]);
 const hipL=[-hipSpread,hipY],hipR=[hipSpread,hipY],ankL=[p1.x,p1.y],ankR=[p2.x,p2.y];
 const bend=sitting>.3&&face<0?-1:1,[kneeL,kneeR]=[[hipL,ankL],[hipR,ankR]].map(([hip,ank],i)=>{
  let knee=kneeFor(hip,ank,...B.leg,bend);
  if(projection&&!sitting&&!kneeling&&!lying){
   // Solve the bend in the direction of travel, then project it back
   // onto the image. Knees must not swing sideways on a frontal walk.
    const forward=(feet[i].x-(i?.2:-.2))*travel,
    sagittal=kneeFor([0,hipY],[forward,feet[i].y],...B.leg,1),
    frontal=[mix(hip[0],ank[0],.5),sagittal[1]];
   knee=knee.map((v,j)=>mix(v,frontal[j],projection));
  }
  return kneeling?[mix(knee[0],hip[0]+ahead*.12,kneeling),mix(knee[1],.2,kneeling)]:lap?[mix(knee[0],ank[0]-.03*ahead,lap),mix(knee[1],ank[1]+B.leg[1]*.96,lap)]:knee;
 });

 return {custom,actor,t,x,face,feet,stride,gait,running,gesture,directions,blink,sitting,lying,kneeling,altitude,flap,old,scale,p1,p2,wave,point,shrug,talk,nod,left,right,hipL,hipR,ankL,ankR,kneeL,kneeR,head,bodyS,torsoX,hipY,waveDir,wag,shirt,tone,ahead,...(got?{placed:got.placed,morsel:got.morsel}:{})};
}
