import {kneeFor,mix} from './motion.mjs';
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
export function rigPose(poseState){
 const {actor,t,x,face,feet,stride,gait,running,gesture,directions={},blink,sitting,lying=0,altitude=0,flap=0,custom}=poseState,w=custom?.weight??0,B=poseState.body??standard,blend=(value,key)=>w?mix(value,custom[key],w):value;
 // Sitting puts the feet out in front, so the bent knees read as a seat.
 const reachOut=(face<0?-1:1)*.62*sitting*(1-lying),lap=B.lap?sitting*(1-lying):0,ahead=face<0?-1:1,{kneeling=0,stoop=0,hop=0}=poseState,crossing=(gesture.turn??0)*(1-face*face),[p1,p2]=feet.map((p,i)=>kneeling?{...p,x:mix(p.x,p.x*.6-ahead*.55,kneeling)}:hop?{...p,x:p.x*(1-.3*hop),y:p.y+.16*hop}:crossing?{...p,y:p.y+(i?.16:.05)*crossing}:lap?{...p,x:mix(p.x,(i?.21:-.21)+ahead*.4,lap)}:reachOut?{...p,x:p.x+reachOut}:p);
 const {acting}=poseState,play=(value,side,part)=>acting?.[side].weight?mix(value,acting[side][part],acting[side].weight):value;
 const {old,scale}=actor,wave=gesture.wave,point=gesture.point,shrug=gesture.shrug,talk=gesture.talk,nod=gesture.nod*.085*Math.sin(t*7)+talk*.042*Math.sin(t*6)+(w?custom.head*w:0)+(gesture.confused??0)*.2+(acting?.head??0)
  // On a pillow the head stays nearly upright, however the body lies; on a call the phone keeps it where it is.
  -(actor.bed&&!actor.head?ahead*.95*lying*(1-(poseState.call?.k??0)):0);
 const think=gesture.think??0,breathing=.013*Math.sin(t*3.0+(old?1.8:0))-(gesture.laugh??0)*.07*Math.abs(Math.sin(t*12));
 const desiredHip=B.hip-.075*stride+.045*stride*(1-Math.cos(gait*2))+breathing+(running?.09*stride*Math.max(0,Math.sin(gait*2)):0)-sitting*B.sit-.1*crossing-stoop*.42*B.hip*(1-sitting);
 const hipSpread=mix(.17,.075,stride);
 const reach=(p,hx)=>p.y+Math.sqrt(Math.max(.25,(B.leg[0]+B.leg[1]-.01)**2-(p.x-hx)**2))-.016;
 const limit=Math.min(reach(p1,-hipSpread),reach(p2,hipSpread));
 const hipY=mix(Math.min(desiredHip,limit),B.leg[0]+.18,kneeling)-(w?custom.crouch*w:0);
 const shirt=actor.color,tone=old?'#547c71':'#857053';
 // Arms counter-swing against the opposite leg; elbow trails the shoulder. The arm that holds something hardly swings.
 const counter=Math.cos(gait)*(running?1.05:.69*(B.pace??1))*stride*face;
 const bodyS=-.095*stride*face-.11*(running?stride*face:0)+.016*Math.sin(gait)*stride+.009*Math.sin(t*2.6)-(w?custom.lean*w:0)+(acting?.lean??0)-stoop*.55*ahead-.14*crossing*(directions.turn??ahead);
 const torsoX=.055*stride*face;
 const pose=(x,y)=>[torsoX+x*Math.cos(bodyS)-(y-B.hip)*Math.sin(bodyS),hipY+x*Math.sin(bodyS)+(y-B.hip)*Math.cos(bodyS)];
 const up=B.shoulder+.12*shrug,Lsh=pose(mix(-B.neck,-B.narrow,stride),up),Rsh=pose(mix(B.neck,B.narrow+.05,stride),up);
 // A shrug opens both forearms up and out; in a jump the arms fly up.
 const open=(value,to)=>mix(mix(value,to,shrug),Math.sign(to)*(Math.abs(to)<1?1.9:2.5),hop);
 // Hands hang at the sides, or rest in front when the body says so.
 const [out,inward]=B.rest??[.14,.26],idleL=-out+.022*Math.sin(t*2.4),idleR=out+.025*Math.sin(t*2.2+.8),fold=inward-out;
 const normalL=mix(idleL,counter-.05,stride),load=poseState.holds?.3:1,strideR=stride*load,normalR=mix(idleR,-counter*load+.05,strideR);
 // Which way the forearms bend in a walk. A body with `swing` bends them forward, whichever way it goes.
 const bendL=B.swing?(running&&B.runs||B.swing)*(face<0?-1:1):.24,bendR=B.swing?bendL:.30;
 const wag=.23*Math.sin(t*9.5)+.055*Math.sin(t*19);
 const waveDir=directions.wave??(face<0?-1:1),pointDir=directions.point??(face<0?-1:1);const leftW=Math.max(waveDir<0?wave:0,pointDir<0?point:0),rightW=Math.max(waveDir>0?wave:0,pointDir>0?point:0);
 const left=armPose(Lsh,play(blend(open(mix(normalL,-2.05+point*.40,leftW),-.5),'leftUpper'),'left','upper'),play(blend(open(mix(normalL+mix(-fold,bendL,stride),-(B.wave??2.88)+wag*wave+point*((B.wave??2.88)-1.78),leftW),-2.1),'leftLower'),'left','lower'),B.arm);
 const right=armPose(Rsh,play(mix(blend(open(mix(normalR,2.05-point*.40,rightW),.5),'rightUpper'),.3,think),'right','upper'),play(mix(blend(open(mix(normalR+mix(fold,bendR,strideR),(B.wave??2.88)+wag*wave-point*((B.wave??2.88)-1.78),rightW),2.1),'rightLower'),-2.36,think),'right','lower'),B.arm);
 // A body with a `lap` sits turned to the viewer: hands on the thighs, unless a gesture needs them.
 if(lap)for(const [arm,side,used] of [[left,-1,leftW],[right,1,Math.max(rightW,think)]]){
  const free=lap*(1-used)*(1-Math.min(1,shrug))*(1-(acting?.[side<0?'left':'right'].weight??0)),[wide,turn]=B.lapAt??[.25,.27],to=[torsoX+side*wide+ahead*turn,hipY+.07],elbow=kneeFor(arm.shoulder,to,...B.arm,side);
  arm.elbow=arm.elbow.map((v,i)=>mix(v,elbow[i],free));arm.hand=arm.hand.map((v,i)=>mix(v,to[i],free));
 }
 // Something wide is carried in front of the body, a hand on each side of it.
 if(poseState.carry){
  const free=1-Math.min(1,Math.max(wave,point,shrug,hop)),y=B.hip+.3*(B.shoulder-B.hip);
  for(const [arm,side] of [[left,-1],[right,1]]){
   const target=pose(ahead*.3+side*poseState.carry.half,y),elbow=kneeFor(arm.shoulder,target,...B.arm,side),d=Math.hypot(target[0]-elbow[0],target[1]-elbow[1])||1;
   arm.elbow=arm.elbow.map((v,i)=>mix(v,elbow[i],free));arm.hand=arm.hand.map((v,i)=>mix(v,elbow[i]+(target[i]-elbow[i])/d*Math.min(d,B.arm[1]),free));
  }
 }
 // Arms aimed at a point, for actions that touch another character: the near arm, or both.
 const head=pose(0,B.head);head[1]-=.17*gesture.nod*(.5-.5*Math.cos(t*8));
 const aimed=poseState.reach;
 if(aimed?.weight)for(const [arm,side] of [[left,-1],[right,1]]){
  if(!aimed.both&&side!==(aimed.side??(aimed.x<0?-1:1)))continue;
  // Spread sends each hand to its own side of the point.
  const top=aimed.head,target=aimed.onHand?[...(side<0?right:left).hand]:[aimed.x+side*(aimed.spread??0),aimed.y].map((v,i)=>top?mix(v,head[i]+(i?top.y:ahead*(top.x??0)+side*(top.spread??0)),top.k):v),elbow=kneeFor(arm.shoulder,target,...B.arm,target[0]<arm.shoulder[0]?1:-1),d=Math.hypot(target[0]-elbow[0],target[1]-elbow[1])||1;
  const hand=[elbow[0]+(target[0]-elbow[0])/d*B.arm[1],elbow[1]+(target[1]-elbow[1])/d*B.arm[1]];
  arm.elbow=arm.elbow.map((v,i)=>mix(v,elbow[i],aimed.weight));arm.hand=arm.hand.map((v,i)=>mix(v,hand[i],aimed.weight));
 }
 // Hands at work behind a table come up over its edge, where they can be seen.
 const ledge=poseState.counter;
 if(ledge)for(const [arm,side] of [[left,-1],[right,1]])if(arm.hand[1]<ledge.y){
  const target=[arm.hand[0],ledge.y],elbow=kneeFor(arm.shoulder,target,...B.arm,-side);
  arm.elbow=arm.elbow.map((v,i)=>mix(v,elbow[i],ledge.weight));arm.hand=arm.hand.map((v,i)=>mix(v,target[i],ledge.weight));
 }
 // A phone at the ear, on the side of the head where that ear is. The other hand stays free.
 const call=poseState.call;
 if(call?.k){
  const arm=call.side<0?left:right,r=poseState.headSize??1,target=[head[0]+call.side*((B.ear??.8)*r),head[1]-.3*r],elbow=kneeFor(arm.shoulder,target,...B.arm,-call.side),d=Math.hypot(target[0]-elbow[0],target[1]-elbow[1])||1;
  const hand=target.map((v,i)=>elbow[i]+(v-elbow[i])/d*Math.min(d,B.arm[1]));
  arm.elbow=arm.elbow.map((v,i)=>mix(v,elbow[i],call.k));arm.hand=arm.hand.map((v,i)=>mix(v,hand[i],call.k));
 }
 const hipL=[-hipSpread,hipY],hipR=[hipSpread,hipY],ankL=[p1.x,p1.y],ankR=[p2.x,p2.y];
 const bend=sitting>.3&&face<0?-1:1,[kneeL,kneeR]=[[hipL,ankL],[hipR,ankR]].map(([hip,ank])=>{const knee=kneeFor(hip,ank,...B.leg,bend);return kneeling?[mix(knee[0],hip[0]+ahead*.12,kneeling),mix(knee[1],.2,kneeling)]:lap?[mix(knee[0],ank[0]-.03*ahead,lap),mix(knee[1],ank[1]+B.leg[1]*.96,lap)]:knee;});

 return {custom,actor,t,x,face,feet,stride,gait,running,gesture,directions,blink,sitting,lying,kneeling,altitude,flap,old,scale,p1,p2,wave,point,shrug,talk,nod,left,right,hipL,hipR,ankL,ankR,kneeL,kneeR,head,bodyS,torsoX,hipY,waveDir,wag,shirt,tone};
}
