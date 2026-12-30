/** Hands and the things in them. A thing has grip points of its own, the body has places where such a thing is carried, and the hand always leads: a thing is drawn where the hand that has it is, never by itself.
 * Every use goes reach, contact, carry or use, return, release; `phase` gives the moment. */
import {clamp,ease,kneeFor,mix} from './motion.mjs';
import {boxOf} from './dressing.mjs';

const hung=/bags?\b|bayong|\bsupot|basket|buslo|backpack|suitcase|maleta|bucket|balde|timba|\bpail|lantern|\blamp|parol|kettle|takure|umbrella|payong/i,
  round=/\bcups?\b|\bmugs?\b|\btasa|\bbaso|\bglass\b|bottle|\bbote|\bjars?\b|garapon|\bcans?\b|\blata\b|thermos|pitcher/i,
  served=/plate|bowl|\btrays?\b|bilao|platter|\bdish|\bplato|mangkok|bandehado|\bcake|lechon/i;
/** How a thing is held, in the units of whoever holds it. `box` is the thing around its own origin: left, bottom, right, top.
 * under: a palm beneath it and the other hand at the far rim. sides: a hand on each side. around: fingers around it. pinch: a small thing or a paper by its lower edge. handle: it hangs from the hand. */
export function gripOf(model,scale=1){
  // Steam and other loose lines over a thing are not a part of it to hold; a handle is.
  const name=model.name??'',firm=hung.test(name)?[]:model.shapes.filter(s=>s.type!=='line'&&!s.glow),all=(firm.length?firm:model.shapes).map(boxOf),box=[0,1,2,3].map(i=>Math[i<2?'min':'max'](...all.map(b=>b[i]))*scale),w=box[2]-box[0],h=box[3]-box[1];
  const kind=hung.test(name)?'handle':round.test(name)?'around':served.test(name)||w>1.35*h&&w>=.7&&w<=1.7?'under':w>=.95?'sides':'pinch';
  return {kind,box,both:kind==='sides'||kind==='under'&&w>=.7};
}
/** The points of a thing a hand can take: as it lies there, or as it is carried. `s` is the side of the hand, `o` the other hand. */
function points({kind,box:[x1,y1,x2,y2],both},s,lies,d){
  const x=(x1+x2)/2,half=(x2-x1)/2,h=y2-y1,rim=y1+Math.min(.45*h,.22);
  if(kind==='sides')return d?{at:[x+d*.45*half,y1],o:[x-d*.8*half,y1]}:{at:[x+s*half*.96,y1+.4*h],o:[x-s*half*.96,y1+.4*h]};
  if(kind==='under')return lies?{at:[x+(both?s:0)*half*.95,rim],o:[x-s*half*.95,rim]}:d?{at:[x+d*.25*half,y1],o:[x-d*.85*half,y1+.03]}:{at:[x+s*.3*half,y1],o:[x-s*half,rim]};
  return {at:[x,kind==='handle'?y2-.05*h:y1+(kind==='around'?.45:h<.5?-.1:.2)*h]};
}
/** Whether the fingers are in front of the thing; under a plate the thing is in front of the hand. */
export const over=kind=>kind!=='under';

const eased=(p,a,b)=>ease((p-a)/(b-a));
/** Where one use of a thing is at `p` of its time: `state`; `near` how far the hand is from the body to where the thing lies; `held` whether it is in the hand; `up` how far it is at the mouth; `tilt` of a sip. */
export function phase(kind,p,held=false){
  if(kind==='pickup')return {state:p<.4?'reach':p<.52?'contact':'carry',near:eased(p,0,.4)*(1-eased(p,.52,1)),held:p>=.46,up:0,tilt:0};
  if(kind==='putdown')return {state:p<.46?'return':p<.6?'release':'done',near:eased(p,0,.46)*(1-eased(p,.6,1)),held:p<.52,up:0,tilt:0};
  // A sip: raised level, tilted at the lips, a pause, level again, and back. What was already in the hand goes back to where it is carried.
  const [a,b,c,e]=held?[0,.3,.74,1]:[.24,.44,.68,.84],up=eased(p,a,b)*(1-eased(p,c,e)),tilt=eased(p,b-.04,b+.08)*(1-eased(p,c-.1,c));
  return {state:held?p<b||p>c?'carry':'use':p<.18?'reach':p<a?'contact':p<b?'carry':p<c?'use':p<e?'return':'release',near:held?0:eased(p,0,.18)*(1-eased(p,.9,1)),held:held||p>=.21&&p<.87,up,tilt};
}
/** One bite after another, `q` of the way through this one: the hand is at the food, brings a little of it to the open mouth, and goes back while it is chewed. */
export const bite=q=>({up:eased(q,.12,.36)*(1-eased(q,.48,.72)),open:eased(q,.24,.34)*(1-eased(q,.42,.48)),loaded:q>.08&&q<.44,chew:q>.5&&q<.97?Math.sin((q-.5)/.47*Math.PI)**.3:0});

const turnedBy=([x,y],a)=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)];
/** Puts the hands of a skeleton on what they hold, take or eat, and says where those things are then. Upper arm and forearm keep their lengths.
 * `at` turns a point of the standing body into where it is now, `floor` is what drawing the hips lower does to it, `mouth` where the lips are. */
export function takeHold({holds=[],eat,reach,counter},{left,right,B,at,ahead,aside,mouth,free,floor=0,turning=0}){
  const PL=B.palm??0,arms={'-1':left,1:right},rise=B.shoulder-B.hip,placed={};
  /** Turns an arm so that its palm is on a point; `turn` is the way the hand points, or it goes on from the forearm. `k` is how much of it is done. */
  const put=(s,palm,turn,k)=>{
    if(k<=0)return;
    const arm=arms[s],S=arm.shoulder,[u,f]=B.arm,own=turn!=null,to=own?[palm[0]-Math.sin(turn)*PL,palm[1]+Math.cos(turn)*PL]:palm,len=own?f:f+PL;
    // Of the two ways an elbow can go, it takes the lower one, away from the body.
    const [elbow]=[1,-1].map(b=>kneeFor(S,to,u,len,b)).sort((a,b)=>(a[1]-b[1])+.8*(aside?ahead*(a[0]-b[0]):-s*(a[0]-b[0]))),d=Math.hypot(to[0]-elbow[0],to[1]-elbow[1])||1,hand=[0,1].map(i=>elbow[i]+(to[i]-elbow[i])/d*f);
    const way=(p,q)=>Math.atan2(q[0]-p[0],p[1]-q[1]),part=(a,b)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k,up=part(way(S,arm.elbow),way(S,elbow)),low=part(way(arm.elbow,arm.hand),way(elbow,hand)),before=arm.palm??way(arm.elbow,arm.hand);
    arm.elbow=[S[0]+Math.sin(up)*u,S[1]-Math.cos(up)*u];arm.hand=[arm.elbow[0]+Math.sin(low)*f,arm.elbow[1]-Math.cos(low)*f];
    const end=part(before,own?turn:way(elbow,hand));arm.palm=own||arm.palm!=null?end:undefined;arm.at=[arm.hand[0]+Math.sin(end)*PL,arm.hand[1]-Math.cos(end)*PL];
  };
  for(const H of holds){
    const {kind,box:[x1,y1,x2,y2],side:s}=H,front=aside?ahead:0,half=(x2-x1)/2,h=y2-y1,mine=reach?.hold===H.id?reach:null,w=mine?.weight??0,neck=aside?B.narrow:B.neck,arm=B.arm[0]+B.arm[1]+PL,two=H.both&&!H.alone;
    const flat=kind==='under',carry=points(H,s,false,front);let turn=flat?(front||-s)*1.5:null;
    // ---- carried, as seen from the front (0) or from the side
    const carried=front=>{
      const {at:held}=points(H,s,false,front);let grip=held;
      if(flat||kind==='sides'){
        const c=front?front*Math.min(.24+half,.72*arm):two?0:s*.3*neck,// What is as high as a blanket is held lower, so that the face looks over it.
          y=Math.min(B.hip+(flat?.2:.16)*rise,front?Infinity:Math.max(.12,Math.min(B.shoulder,mouth[1]-.35*(B.shoulder/3))-h)),x=(x1+x2)/2;
        if(kind==='sides'&&!front){const g=Math.min(half*.96,neck+.6*arm);grip=[x+s*g,grip[1]];carry.o=[x-s*g,carry.o[1]];}
        return [at(c+grip[0]-x,y+grip[1]-y1),grip];
      }
      if(kind==='handle')return [at(front?front*.16:s*(neck+.16),Math.max(B.shoulder-.96*arm,grip[1]-y1+.12)),grip];
      // The elbow stays low beside the body and the forearm comes up in front of the chest, as high as the thing leaves the face free.
      const u=B.arm[0],L=B.arm[1]+PL,ex=front?B.narrow*s-front*u*.18:s*(neck+u*.3),ey=B.shoulder-u*.95,most=B.head-.42*(B.shoulder/3)-(y2-grip[1]),up=clamp((most-ey)/L,-.6,.45);
      return [H.alone&&!front?at(s*(neck+.12),B.hip+.3*rise):at(ex+(front||-s)*L*Math.sqrt(1-up*up),ey+L*up),grip];
    };
    let [palm,grip]=carried(front);
    // Just before the body turns to the side the thing is already on its way there, so that it does not step sideways with the turn.
    if(!front&&turning&&H.owned){const [there,by]=carried(ahead);palm=palm.map((v,i)=>mix(v,there[i],turning));grip=grip.map((v,i)=>mix(v,by[i],turning));}
    // Behind a table it is kept over the edge.
    if(counter?.top!==undefined){const low=palm[1]-(grip[1]-y1),need=counter.top+.05-floor;if(low<need)palm=[palm[0],mix(palm[1],Math.min(palm[1]+need-low,mouth[1]-.1),counter.weight)];}
    const rests=points(H,s,true,front),mixed=(a,b,k)=>a.map((v,i)=>mix(v,b[i],k));let other=carry.o,also=1,angle=0;
    // ---- given to somebody: each has the side that is theirs
    if(mine?.passes){
      const d=Math.sign(mine.x)||1,mid=(x1+x2)/2,g=kind==='handle'?rests.at:[mid-d*half*(flat?.4:.5),flat?y1:y1+.45*h],to=[mine.x+g[0]-mid,mine.y-floor+(flat?0:g[1]-(y1+y2)/2)],k=H.owned?w:1;
      palm=mixed(palm,to,k);grip=mixed(grip,g,k);if(flat)turn=mix(turn,d*1.45,k);also=1-w;
    }else if(mine?.rest){
      // ---- on its way from or to where it lies
      const to=[mine.rest[0]+rests.at[0],mine.rest[1]-floor+rests.at[1]],k=H.owned?w:1;
      palm=mixed(palm,to,k);grip=mixed(grip,rests.at,k);if(other)other=mixed(other,rests.o??other,k);
    }
    // ---- at the mouth: the near edge of the rim, or of the food, is on the lips, whatever the hand does for that
    if(H.use?.up){
      const f=aside?ahead:s,m=(x1+x2)/2,lip=H.use.food?[m-f*half*.85,y1+.6*h]:[m-f*half*(kind==='around'?.62:.8),y2-.05*h];angle=f*H.use.tilt*.62;
      const [dx,dy]=turnedBy([grip[0]-lip[0],grip[1]-lip[1]],angle);palm=mixed(palm,[mouth[0]+dx,mouth[1]+dy],H.use.up);turn=turn&&turn*(1-H.use.up);
    }
    put(s,palm,turn,H.owned?1:w);
    const got=arms[s].at??arms[s].hand,[gx,gy]=turnedBy(grip,angle),lies=mine?.rest&&!H.owned?[mine.rest[0],mine.rest[1]-floor]:[got[0]-gx,got[1]-gy];
    placed[H.id]={at:lies,rotation:angle};
    const closed=H.owned||w>.97;arms[s].grip=flat?'rest':closed?'fist':'open';if(H.owned&&over(kind))arms[s].over=true;
    if(two&&other&&arms[-s]!==undefined){
      const k=also*(1-(free?.[-s]??0))*(1-(eat?.near??0))*(H.owned?1:w);
      // The second hand takes the rim, thumb and fingers over it; from the side it is under the plate like the first.
      const rimmed=flat&&!front;put(-s,[lies[0]+other[0],lies[1]+other[1]],flat&&front?front*1.35:null,k);if(k>.5){arms[-s].grip=flat&&front?'rest':closed?'fist':'open';if(H.owned&&(rimmed||over(kind)))arms[-s].over=true;}
    }
  }
  let morsel;
  if(eat?.near){
    // A spoon, or a little food between the fingers, goes from the food to the lips. The rest stays on the plate.
    const s=eat.side,f=aside?ahead:s,size=B.shoulder/3,L=(eat.spoon?.4:PL?.1:0)*size,plate=placed[eat.from],food=plate?[plate.at[0]+eat.food[0],plate.at[1]+eat.food[1]]:[eat.food[0],eat.food[1]-floor];
    const way=k=>{const a=mix(-.95,-2.2,k);return [f*Math.sin(a),-Math.cos(a)];},v=way(eat.up),aim=[0,1].map(i=>mix(food[i],mouth[i]+(PL?0:i?0:.2*f),eat.up)-v[i]*L);
    put(s,aim,null,eat.near);const palm=arms[s].at??arms[s].hand;arms[s].grip='fist';arms[s].over=eat.near>.5;
    morsel={side:s,palm,tip:[palm[0]+v[0]*L,palm[1]+v[1]*L],spoon:eat.spoon&&eat.near>.5,color:eat.loaded?eat.color:null,size};
  }
  return {placed,morsel};
}
