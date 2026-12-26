/** The tables of the painted styles, one drawing for each kind of place, each in its own colours and pattern by number. */
import {useArtworkTreatment} from './runtime.mjs';
import {light,dark,INK} from '../paint.mjs';
import {art,n,P,E,R,L,span,down,board,panel,pool} from './cinematic-places.mjs';

const W=.045,woods=['#b98556','#7d4a2b','#c9a066','#5f3d2a','#98764a'],paints=['#3f8f8a','#c4553f','#4a78b0','#6f9a4c','#d8a13c'];
/** `n` sets both the colour (of 5) and the pattern (of 4 or 3), so many places pass before one comes back. */
export function PlaceTable({lo,hi,top,look:{kind,n:k}}){
  const c=useArtworkTreatment().color,bare=kind==='dining'&&!k,y=-(top+.34),f=-(top-(bare?.2:.42)),w=hi-lo,mid=(lo+hi)/2,wood=c(woods[k%5]),paint=c(paints[k%5]),at=(x,v)=>n(mid+(x-mid)*(1+(v-y)/(f-y)*.07)),a=at(lo,f),b=at(hi,f),out=[];
  const top4=`M${n(lo)} ${y} L${n(hi)} ${y} L${b} ${f} L${a} ${f}Z`,slab=(col,inside=[])=>[P(top4,L(0,y,0,f,[0,light(col,.1)],[.5,light(col,.26)],[1,col]),INK,W),{clip:top4,g:inside},R(a-.05,f,b-a+.1,.18,down(f,.18,col,.3,.2),INK,W)];
  const grain=col=>[.3,.62].map(q=>P(`M${n(lo-1)} ${n(y+(f-y)*q)} H${n(hi+1)}`,undefined,dark(col,.45),.024,.7)),legs=(col,wide=.24,xs=[a+.35,b-.35])=>xs.map(x=>R(x-wide/2,f+.16,wide,2.3,L(x-wide/2,0,x+wide/2,0,[0,light(col,.25)],[1,dark(col,.35)]),INK,W)),shade=pool(mid,f+2.5,w*.55,.36,'#1a0a1c',.45);
  // How far the front goes down, seen under the edge of the top.
  const face=(col,tall=2.1)=>R(lo,f+.18,w,tall,down(f+.18,tall,col),INK,W);
  if(bare){
    // Bare boards on four square legs, for a place drawn from a picture.
    out.push(shade,[+a+1.05,b-1.05].map(x=>R(x-.13,f+.16,.26,n(-f-.36),dark(wood,.38),INK,W)),legs(wood,.36,[+a+.34,b-.34]),R(+a+.2,f+.16,b-a-.4,.18,down(f+.16,.18,dark(wood,.16)),INK,W),slab(wood,grain(wood)));
  }else if(kind==='dining'){
    // Another dining table: checked, bare boards with a woven mat, striped, or dotted plastic.
    const side=(k-1)%4,cloth=c('#fff3d6'),m=Math.max(6,Math.round(w/.42)),s=w/m;
    out.push(shade,legs(wood,.26));
    if(side===1)out.push(slab(wood,[...grain(wood),P(`M${n(mid-1.1)} ${n(y+.12)} H${n(mid+1.1)} L${n(mid+1.2)} ${n(f-.12)} H${n(mid-1.2)}Z`,{p:'weave',a:light(paint,.45),b:paint,size:.26},INK,.03)]));
    else{
      const marks=side===0?[span(m,i=>i%2?null:P(`M${n(lo+i*s)} ${y} h${n(s)} L${at(lo+(i+1)*s,f)} ${f} H${at(lo+i*s,f)}Z`,paint,undefined,0,.6)),[0,.5].map(q=>R(lo-1,y+(f-y)*q,w+2,(f-y)*.25,paint,undefined,0,.5))]
        :side===2?[.08,.36,.64,.88].map((q,i)=>R(lo-1,y+(f-y)*q,w+2,i%2?.06:.12,paint,undefined,0,.9))
        :span(m*2,i=>E(lo+(i+.5)*s/2,y+.14+(i%3)*.22,.07,.045,i%2?paint:light(paint,.4),undefined,0));
      out.push(slab(side===3?light(paint,.72):cloth,marks),R(a,f,b-a,.62,down(f,.62,side===3?light(paint,.62):cloth),INK,W),side===0&&span(m,i=>i%2?null:R(n(+a+i*(b-a)/m),f,(b-a)/m,.6,paint,undefined,0,.55)),side===2&&[.12,.4].map(q=>R(a,f+q,b-a,.09,paint,undefined,0,.9)),side===3&&R(a,f+.5,b-a,.12,paint,INK,.02));
    }
  }else if(kind==='small'){
    // A round table on one foot.
    const cy=(y+f)/2,rx=w/2,ry=(f-y)*.56;
    out.push(pool(mid,f+2,rx*.8,.24,'#1a0a1c',.45),P(`M${n(mid-.16)} ${f} L${n(mid-.1)} ${n(f+1.5)} L${n(mid-.75)} ${n(f+1.95)} H${n(mid+.75)} L${n(mid+.1)} ${n(f+1.5)} L${n(mid+.16)} ${f}Z`,L(mid-.7,0,mid+.7,0,[0,light(wood,.25)],[1,dark(wood,.35)]),INK,W),E(mid,cy+.17,rx,ry,dark(wood,.25),INK,W),E(mid,cy,rx,ry,L(0,cy-ry,0,cy+ry,[0,light(wood,.12)],[1,light(wood,.3)]),INK,W));
    out.push(k%4===0?[E(mid,cy,rx*.62,ry*.62,c('#fff3d6'),INK,.026),span(18,i=>E(mid+rx*.62*Math.cos(i*.349),cy+ry*.62*Math.sin(i*.349),.06,.045,c('#fff3d6'),INK,.018)),E(mid,cy,rx*.4,ry*.4,undefined,paint,.04)]:k%4===1?E(mid,cy,rx*.88,ry*.86,light(paint,.55),INK,.026):k%4===2?span(3,i=>E(mid,cy,rx*(.85-i*.25),ry*(.85-i*.25),i%2?light(paint,.6):paint,INK,.022)):E(mid,cy,rx*.9,ry*.9,undefined,dark(wood,.4),.05));
  }else if(kind==='desk'){
    // Drawers at both ends and a pad to write on.
    const each=Math.min(1.7,w*.3),rows=2+k%3,col=k%2?c('#8d99a6'):wood;
    out.push(shade,R(lo+each,f+.18,w-2*each,1.1,down(f+.18,1.1,dark(col,.3)),INK,W),[lo,hi-each].map(x=>[R(x,f+.18,each,2.2,down(f+.18,2.2,col),INK,W),span(rows,i=>[R(x+.1,f+.28+i*2/rows,each-.2,2/rows-.12,light(col,.14),INK,.028),R(x+each/2-.2,f+.28+i*2/rows+.8/rows-.03,.4,.08,c('#e2ae4e'),INK,.02)])]),slab(col,[P(`M${n(mid-1)} ${n(y+.14)} H${n(mid+1)} L${n(mid+1.1)} ${n(f-.12)} H${n(mid-1.1)}Z`,dark(paint,.15),INK,.028)]));
  }else if(kind==='stall'){
    // A counter: panels, tiles, upright boards or stripes.
    const side=k%4,m=Math.max(1,Math.round(w/(side===0?1.6:side===2?.42:.55))),s=w/m,front=side===0?c('#8a5836'):side===2?light(paint,.1):light(paint,.6);
    out.push(face(front),side===0?span(m,i=>panel(lo+i*s+.12,f+.45,s-.24,1.5,front)):side===1?span(4,j=>span(m,i=>R(lo+i*s,f+.2+j*.5,s,.5,(i+j)%2?paint:c('#f4efe2'),INK,.022))):side===2?span(m,i=>P(`M${n(lo+i*s)} ${n(f+.2)} v2.05`,undefined,dark(paint,.45),.035)):span(m,i=>i%2?null:R(lo+i*s,f+.2,s,2.06,paint,INK,.022)),board(lo-.05,f+2.15,w+.1,.22,dark(front,.25),0),slab(side===0?wood:side===1?c('#d9dee2'):wood,side===1?[]:grain(wood)));
  }else if(kind==='steel'){
    // A white and steel trolley: a rail, a lower shelf and wheels.
    const steel=c('#cfd8dd'),pad=light(paint,.45),side=k%4;
    out.push(pool(mid,f+2.4,w*.5,.24,'#1a0a1c',.4),side%2?R(lo+.1,f+.18,w-.2,1.85,down(f+.18,1.85,c('#eef3f3')),INK,W):legs(steel,.13,[+a+.2,b-.2]),side%2?[.3,1.1].map(q=>[R(lo+.22,f+q,w-.44,.68,c('#f8fbfb'),INK,.028),R(mid-.25,f+q+.28,.5,.08,paint,INK,.02)]):R(+a+.15,f+1.35,b-a-.3,.16,steel,INK,W),[+a+.22,b-.22].map(x=>[E(x,f+2.2,.17,.17,c('#4a5560'),INK,W),E(x,f+2.2,.06,.06,steel)]),slab(steel,[P(`M${n(lo+.2)} ${n(y+.1)} H${n(hi-.2)} L${n(hi-.12)} ${n(f-.1)} H${n(lo+.12)}Z`,side<2?pad:c('#ffffff'),INK,.026)]),R(a-.05,f+.06,b-a+.1,.07,paint,undefined,0,.95));
  }else if(kind==='work'){
    // Rough planks on two trestles.
    out.push(shade,[+a+.6,b-.6].map(x=>[-1,1].map(q=>P(`M${n(x)} ${n(f+.16)} L${n(x+q*.5)} ${n(f+2.4)}`,undefined,INK,.26)).concat([-1,1].map(q=>P(`M${n(x)} ${n(f+.16)} L${n(x+q*.5)} ${n(f+2.36)}`,undefined,dark(wood,.12),.17)),R(x-.36,f+1.2,.72,.14,wood,INK,.03))),slab(wood,[...grain(wood),span(Math.ceil(w*1.4),i=>E(lo+i*.7+.3,y+.12+(i*.37%.55),.03,.02,dark(wood,.6)))]),k%3===0?R(b-.9,f-.12,.55,.42,c('#6f7a84'),INK,W):k%3===1?R(+a+.3,f+.02,1.3,.12,paint,INK,.024):span(3,i=>R(+a+.5+i*.5,f+.02,.2,.12,paint,INK,.02)));
  }else{
    // A bedside chest with a cloth over its top.
    const col=k%2?light(paint,.35):wood,rows=1+k%3;
    out.push(pool(mid,f+2.3,w*.5,.24,'#1a0a1c',.45),face(col,2),span(rows,i=>[R(lo+.14,f+.55+i*1.5/rows,w-.28,1.5/rows-.12,light(col,.16),INK,.03),E(mid,f+.55+i*1.5/rows+.7/rows,.08,.08,c('#e2ae4e'),INK,.024)]),slab(col),P(`M${n(mid-w*.32)} ${y} H${n(mid+w*.32)} L${n(mid+w*.35)} ${f} L${mid} ${n(f+.46)} L${n(mid-w*.35)} ${f}Z`,L(0,y,0,f+.4,[0,c('#ffffff')],[1,light(paint,.55)]),INK,.032));
  }
  return art(1.55,out);
}
