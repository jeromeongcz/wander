/** Life between the planned actions: hands that move while talking, listeners who react. It only fills gaps, so a planned action always wins.
 * Added while drawing; saved shots are untouched. Off for a shot with `auto: false`. */
import {ease,envelope,mix} from './motion.mjs';
import {handKinds} from './hands.mjs';
import {performanceBeat} from './cinematic-direction.mjs';

const chance=(seed,n)=>{const v=Math.sin(seed*127.1+n*311.7)*43758.5453;return v-Math.floor(v);};
const armed=new Set(['wave','point','shrug','think','custom','give','hug','holdhands','push','lie',...handKinds]);
const feelings=['smile','sad','fear','angry','surprised','cry','laugh','think','confused','tired','worried','proud'];
/** What a listener shows when the speaker feels this strongly, and how much of it. */
const answer={angry:['worried',.6],sad:['sad',.45],cry:['sad',.7],worried:['worried',.45],fear:['worried',.5],laugh:['smile',.8],smile:['smile',.6],surprised:['surprised',.4]};
const BEAT=1.35,TURN=.35;

/** Who speaks when: the shot's lines, or the planned talk actions while `cues` is not given. */
export function linesOf({cues,actions=[],actors=[]}){
  const here=new Set(actors.map(a=>a.id)),spoken=cues?.map(c=>({id:c.speakerId??c.speaker,start:c.start,duration:c.duration}));
  return (spoken??actions.filter(a=>a.kind==='talk').map(a=>({id:a.subject,start:a.start,duration:a.duration}))).filter(l=>here.has(l.id)&&l.duration>0).sort((a,b)=>a.start-b.start);
}
const still={head:0,lean:0,left:{weight:0,upper:0,lower:0},right:{weight:0,upper:0,lower:0}};
export function perform(poses,scene,t){
  if(!scene.auto)return poses;
  const lines=scene.lines??linesOf(scene),actions=scene.actions??[],feels=new Map(poses.map(p=>[p.actor.id,p.gesture]));
  return poses.map(pose=>{
    const {actor}=pose,seed=actor.seed??1,own=actions.filter(a=>a.subject===actor.id||a.with===actor.id),now=own.filter(a=>t>=a.start-.2&&t<a.start+a.duration+.2);
    if(pose.lying>.1)return pose;
    // Standing people are never quite still.
    // Seen from the other side a sway goes the other way, so somebody keeps one posture all round.
    const {view}=pose.actor,way=view==='back'||view==='side'&&pose.face<0?-1:1,acting={...still,lean:way*.02*Math.sin(t*.8+seed*1.7),head:way*.03*Math.sin(t*.55+seed*2.3)},gesture={...pose.gesture};let face=pose.face;
    const beat=performanceBeat(scene,actor.id,t);
    // A reader lowers their gaze; a reaction holds a small, deliberate lean.
    if(beat){acting.head+=way*beat*.12;acting.lean-=way*beat*.025;}
    const mine=lines.find(l=>l.id===actor.id&&t>=l.start&&t<l.start+l.duration);
    if(mine&&mine.duration>=.8){
      const local=t-mine.start,edge=envelope(local,mine.duration,.3),n=Math.floor(local/BEAT),u=local/BEAT-n,pick=chance(seed,n+Math.round(mine.start*10));
      const free=now.some(a=>armed.has(a.kind))?0:1-pose.stride,weight=.9*free*edge*ease(Math.min(u,1-u)/.32),held=scene.holding?.includes(actor.id);
      const arm=(on,side)=>({weight:on?weight:0,upper:side*(.38+.12*chance(seed,n+7)),lower:side*(1.7+.35*chance(seed,n+3)+.14*Math.sin(t*5))});
      // One hand speaks to whoever listens; now and then both open.
      const near=poses.filter(p=>p!==pose).sort((a,b)=>Math.abs(a.x-pose.x)-Math.abs(b.x-pose.x))[0],side=near?Math.sign(near.x-pose.x)||1:face<0?-1:1,both=pick>=.58&&pick<.8;
      acting.right=arm((both||pick<.58&&side>0)&&!held,1);acting.left=arm(both||pick<.58&&side<0,-1);
      acting.lean-=.035*edge*(face<0?-1:1);acting.head+=.045*edge*Math.sin(local*3.1+seed);
    }
    const heard=lines.find(l=>l.id!==actor.id&&t>=l.start&&t<l.start+l.duration+TURN),speaker=!mine&&heard&&poses.find(p=>p.actor.id===heard.id);
    if(speaker){
      const local=t-heard.start,present=ease(local/TURN)*ease((heard.start+heard.duration+TURN-t)/TURN);
      if(!own.some(a=>['turn','look','walk','run'].includes(a.kind))&&actor.view!=='back')face=mix(face,Math.sign(speaker.x-pose.x)||face,present);
      const n=Math.floor(local/1.7),u=local/1.7-n;
      if(chance(seed+5,n)<.55)gesture.nod=Math.max(gesture.nod,.95*present*ease(Math.min(u,1-u)/.25));
      if(!feelings.some(k=>gesture[k]>.05))for(const [felt,[shown,share]] of Object.entries(answer)){const v=(feels.get(heard.id)?.[felt]??0)*share*present;if(v>.02)gesture[shown]=Math.max(gesture[shown]??0,v);}
    }
    return {...pose,face,gesture,acting};
  });
}
