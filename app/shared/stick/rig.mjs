import {kneeFor,mix} from './motion.mjs';
// Shared articulation for all artwork styles. Only geometry and fills differ. A style may bring its own proportions as `pose.body`.
const standard={hip:1.55,shoulder:2.30,head:3.35,neck:.46,narrow:.24,arm:[.55,.49],leg:[.72,.69],sit:.62};
function armPose(shoulder,upperAngle,lowerAngle,[len,fore]){const elbow=[shoulder[0]+Math.sin(upperAngle)*len,shoulder[1]-Math.cos(upperAngle)*len];const hand=[elbow[0]+Math.sin(lowerAngle)*fore,elbow[1]-Math.cos(lowerAngle)*fore];return {shoulder,elbow,hand}}
export function rigPose(poseState){
 const {actor,t,x,face,feet,stride,gait,running,gesture,directions={},blink,sitting,lying=0,altitude=0,flap=0,custom}=poseState,w=custom?.weight??0,B=poseState.body??standard,blend=(value,key)=>w?mix(value,custom[key],w):value;
 // Sitting puts the feet out in front, so the bent knees read as a seat.
 const reachOut=(face<0?-1:1)*.62*sitting*(1-lying),lap=B.lap?sitting*(1-lying):0,ahead=face<0?-1:1,[p1,p2]=feet.map((p,i)=>lap?{...p,x:mix(p.x,(i?.21:-.21)+ahead*.4,lap)}:reachOut?{...p,x:p.x+reachOut}:p);
 const {acting}=poseState,play=(value,side,part)=>acting?.[side].weight?mix(value,acting[side][part],acting[side].weight):value;
 const {old,scale}=actor,wave=gesture.wave,point=gesture.point,shrug=gesture.shrug,talk=gesture.talk,nod=gesture.nod*.085*Math.sin(t*7)+talk*.042*Math.sin(t*6)+(w?custom.head*w:0)+(gesture.confused??0)*.2+(acting?.head??0);
 const think=gesture.think??0,breathing=.013*Math.sin(t*3.0+(old?1.8:0))-(gesture.laugh??0)*.07*Math.abs(Math.sin(t*12));
 const desiredHip=B.hip-.075*stride+.045*stride*(1-Math.cos(gait*2))+breathing+(running?.09*stride*Math.max(0,Math.sin(gait*2)):0)-sitting*B.sit;
 const hipSpread=mix(.17,.075,stride);
 const reach=(p,hx)=>p.y+Math.sqrt(Math.max(.25,(B.leg[0]+B.leg[1]-.01)**2-(p.x-hx)**2))-.016;
 const limit=Math.min(reach(p1,-hipSpread),reach(p2,hipSpread));
 const hipY=Math.min(desiredHip,limit)-(w?custom.crouch*w:0);
 const shirt=actor.color,tone=old?'#547c71':'#857053';
 // Arms counter-swing against the opposite leg; elbow trails the shoulder.
 const counter=Math.cos(gait)*(running?1.05:.69)*stride*face;
 const bodyS=-.095*stride*face-.11*(running?stride*face:0)+.016*Math.sin(gait)*stride+.009*Math.sin(t*2.6)-(w?custom.lean*w:0)+(acting?.lean??0);
 const torsoX=.055*stride*face;
 const pose=(x,y)=>[torsoX+x*Math.cos(bodyS)-(y-B.hip)*Math.sin(bodyS),hipY+x*Math.sin(bodyS)+(y-B.hip)*Math.cos(bodyS)];
 const Lsh=pose(mix(-B.neck,-B.narrow,stride),B.shoulder),Rsh=pose(mix(B.neck,B.narrow+.05,stride),B.shoulder);
 // Hands hang at the sides, or rest in front when the body says so.
 const [out,inward]=B.rest??[.14,.26],idleL=-out+.022*Math.sin(t*2.4),idleR=out+.025*Math.sin(t*2.2+.8),fold=inward-out;
 const normalL=mix(idleL,counter-.05,stride),normalR=mix(idleR,-counter+.05,stride);
 // Which way the forearms bend in a walk. A body with `swing` bends them forward, whichever way it goes.
 const bendL=B.swing?B.swing*(face<0?-1:1):.24,bendR=B.swing?bendL:.30;
 const wag=.23*Math.sin(t*9.5)+.055*Math.sin(t*19);
 const waveDir=directions.wave??(face<0?-1:1),pointDir=directions.point??(face<0?-1:1);const leftW=Math.max(waveDir<0?wave:0,pointDir<0?point:0),rightW=Math.max(waveDir>0?wave:0,pointDir>0?point:0);
 const left=armPose(Lsh,play(blend(mix(normalL,-2.05+point*.40-shrug*.1,leftW),'leftUpper'),'left','upper'),play(blend(mix(normalL+mix(-fold,bendL,stride)-shrug*.8,-(B.wave??2.88)+wag*wave+point*((B.wave??2.88)-1.78),leftW),'leftLower'),'left','lower'),B.arm);
 const right=armPose(Rsh,play(mix(blend(mix(normalR,2.05-point*.40+shrug*.1,rightW),'rightUpper'),.3,think),'right','upper'),play(mix(blend(mix(normalR+mix(fold,bendR,stride)+shrug*.8,(B.wave??2.88)+wag*wave-point*((B.wave??2.88)-1.78),rightW),'rightLower'),-2.36,think),'right','lower'),B.arm);
 // A body with a `lap` sits turned to the viewer: hands on the thighs, unless a gesture needs them.
 if(lap)for(const [arm,side,used] of [[left,-1,leftW],[right,1,Math.max(rightW,think)]]){
  const free=lap*(1-used)*(1-Math.min(1,shrug))*(1-(acting?.[side<0?'left':'right'].weight??0)),to=[torsoX+side*.25+ahead*.27,hipY+.07],elbow=kneeFor(arm.shoulder,to,...B.arm,side);
  arm.elbow=arm.elbow.map((v,i)=>mix(v,elbow[i],free));arm.hand=arm.hand.map((v,i)=>mix(v,to[i],free));
 }
 // Arms aimed at a point, for actions that touch another character: the near arm, or both.
 const aimed=poseState.reach;
 if(aimed?.weight)for(const [arm,side] of [[left,-1],[right,1]]){
  if(!aimed.both&&side!==(aimed.side??(aimed.x<0?-1:1)))continue;
  // Spread sends each hand to its own side of the point.
  const target=[aimed.x+side*(aimed.spread??0),aimed.y],elbow=kneeFor(arm.shoulder,target,...B.arm,target[0]<arm.shoulder[0]?1:-1),d=Math.hypot(target[0]-elbow[0],target[1]-elbow[1])||1;
  const hand=[elbow[0]+(target[0]-elbow[0])/d*B.arm[1],elbow[1]+(target[1]-elbow[1])/d*B.arm[1]];
  arm.elbow=arm.elbow.map((v,i)=>mix(v,elbow[i],aimed.weight));arm.hand=arm.hand.map((v,i)=>mix(v,hand[i],aimed.weight));
 }
 const hipL=[-hipSpread,hipY],hipR=[hipSpread,hipY],ankL=[p1.x,p1.y],ankR=[p2.x,p2.y];
 const bend=sitting>.3&&face<0?-1:1,[kneeL,kneeR]=[[hipL,ankL],[hipR,ankR]].map(([hip,ank])=>{const knee=kneeFor(hip,ank,...B.leg,bend);return lap?[mix(knee[0],ank[0]-.03*ahead,lap),mix(knee[1],ank[1]+B.leg[1]*.96,lap)]:knee;});
 const head=pose(0,B.head);

 return {custom,actor,t,x,face,feet,stride,gait,running,gesture,directions,blink,sitting,lying,altitude,flap,old,scale,p1,p2,wave,point,shrug,talk,nod,left,right,hipL,hipR,ankL,ankR,kneeL,kneeR,head,bodyS,torsoX,hipY,waveDir,wag,shirt,tone};
}
