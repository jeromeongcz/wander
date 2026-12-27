/** Puts the exported parts of one view together from the manifest alone. A pose is {turn:{slot:degrees}, use:{slot:variant}, head:view, forward:true}; degrees are clockwise and come on top of how the part rests. `forward` is for arms seen from behind that reach in front of the body. */
const times=([a,b,c,d,e,f],[g,h,i,j,k,l])=>[a*g+c*h,b*g+d*h,a*i+c*j,b*i+d*j,a*k+c*l+e,b*k+d*l+f];
const HEAD=new Set(['head','hair_front','hair_back','hair_bun','hair_tail','ear','ears']);
export function assemble(person,view,pose={}){
  const own=person.assets.filter(a=>a.view===view),list=pose.head&&pose.head!==view?[...own.filter(a=>!HEAD.has(a.slot)),...person.assets.filter(a=>a.view===pose.head&&HEAD.has(a.slot))]:own;
  const active=new Map();for(const a of list)if(!a.variant||a.variant===(pose.use?.[a.slot==='apron'?'skirt':a.slot]??'stand'))active.set(a.slot,a);
  const placed=new Map(),place=slot=>{
    if(placed.has(slot))return placed.get(slot);
    const a=active.get(slot),parent=a.parent&&active.get(a.parent),base=parent?place(a.parent):[1,0,0,1,0,0],[x,y]=parent?.length?[0,parent.length]:a.attach,w=(a.rest_rotation+(pose.turn?.[slot]??0))*Math.PI/180;
    const m=times(base,[Math.cos(w),Math.sin(w),-Math.sin(w),Math.cos(w),x,y]);placed.set(slot,m);return m;};
  const depth=a=>pose.forward?a.draw_order_forward??a.draw_order:a.draw_order;
  const out=[...active.keys()].map(slot=>({asset:active.get(slot),m:place(slot)})).sort((a,b)=>depth(a.asset)-depth(b.asset));
  // The lowest foot stands on the ground, which is y 0.
  const feet=out.filter(o=>o.asset.slot.startsWith('foot')).map(o=>o.m[5]),down=-person.landmarks.ankle*person.scale-Math.max(...feet);
  return out.map(o=>({...o,m:[o.m[0],o.m[1],o.m[2],o.m[3],o.m[4],o.m[5]+down]}));
}
const D=(f,o)=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,f*v]));
/** One moment of a walk seen from the side, `u` from 0 to 1. A long skirt allows small steps only. Somebody turned to the right swings forward against the clock. */
export function walkPose(view,u,skirt=false){
  const [wide,push,lift]=skirt?[15,12,26]:[24,22,46],f=view==='right'?-1:1,leg=v=>{const q=(v%1)*2*Math.PI,swing=q>Math.PI,thigh=wide*Math.cos(q),x=q-Math.PI,late=Math.max(0,(q-2.4)/.7416),knee=swing?push-(push-6)*x/Math.PI+lift*Math.sin(x):6+(push-6)*late,flat=swing?-14*(1-x/Math.PI)-18*Math.sin(2*x):-14*late;return {thigh,knee,foot:knee-thigh+flat};},n=leg(u),r=leg(u+.5),arm=20*Math.cos(u*2*Math.PI);
  return {turn:D(f,{thigh_near:n.thigh,lower_leg_near:-n.knee,foot_near:n.foot,thigh_far:r.thigh,lower_leg_far:-r.knee,foot_far:r.foot,upper_arm_near:-arm,forearm_near:14,upper_arm_far:arm,forearm_far:14}),use:{skirt:'stride'}};
}
/** The poses every rig is tried in. */
export function trialPoses(view,skirt=false){
  if(view==='left'||view==='right'){
    const f=view==='right'?-1:1,sit={thigh_near:88,lower_leg_near:-88,thigh_far:88,lower_leg_far:-81,foot_far:-7,upper_arm_near:26,forearm_near:52,upper_arm_far:22,forearm_far:52};
    return {stand:{},'head down':{turn:D(f,{neck:-5,head:-9})},'head up':{turn:D(f,{neck:7,head:9})},'arm forward':{turn:D(f,{upper_arm_near:96})},'arm up':{turn:D(f,{upper_arm_near:168,upper_arm_far:120})},'elbow 90':{turn:D(f,{upper_arm_near:10,forearm_near:92})},'elbow 130':{turn:D(f,{upper_arm_near:34,forearm_near:130,upper_arm_far:20,forearm_far:90})},
      'walk 1':walkPose(view,0,skirt),'walk 2':walkPose(view,0.125,skirt),'walk 3':walkPose(view,0.25,skirt),'walk 4':walkPose(view,0.375,skirt),'walk 5':walkPose(view,0.5,skirt),'walk 6':walkPose(view,0.625,skirt),'walk 7':walkPose(view,0.75,skirt),'walk 8':walkPose(view,0.875,skirt),sit:{turn:D(f,sit),use:{skirt:'sit'}}};
  }
  // `o` turns a limb outwards on its own side of the picture.
  const l=view==='front'?'R':'L',r=view==='front'?'L':'R',o=(a,b=a)=>q=>({[`${q}_${l}`]:a,[`${q}_${r}`]:-b}),sit={thigh_L:'sit',thigh_R:'sit',skirt:'sit'};
  return {stand:{},'head to left profile':{head:'left'},'head to right profile':{head:'right'},'head tilt':{turn:{neck:5,head:9}},'arm side':{turn:o(82,0)('upper_arm')},'arms up':{turn:o(150)('upper_arm')},'elbows out':{turn:{...o(24)('upper_arm'),...o(118)('forearm')}},'elbows in':{turn:{...o(16)('upper_arm'),...o(-104)('forearm')},forward:view==='back'},
    'step 1':{turn:{...o(4,-6)('thigh'),...o(-3,5)('lower_leg'),...o(12,-4)('upper_arm'),...o(8,8)('forearm')}},'step 2':{turn:{...o(-6,4)('thigh'),...o(5,-3)('lower_leg'),...o(-4,12)('upper_arm'),...o(8,8)('forearm')}},sit:{turn:{...o(9)('upper_arm'),...o(-22)('forearm'),...o(13)('thigh'),...o(-13)('lower_leg')},use:sit,forward:view==='back'}};
}
