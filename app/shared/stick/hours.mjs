/** A home drawn from its reference, at another hour or in other weather. Its picture was drawn in one light, with its sky inside the windows or behind the house;
 * here that sky is found and painted for the hour, and the rest is lit to match. Without an hour or weather it stays as it was drawn. */
import {boxOf} from './dressing.mjs';

const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),hex=v=>'#'+v.map(x=>Math.round(Math.min(255,Math.max(0,x))).toString(16).padStart(2,'0')).join('');
const mix=(a,b,k)=>{const p=rgb(a),q=rgb(b);return hex(p.map((v,i)=>v+(q[i]-v)*k));},times=(c,m)=>hex(rgb(c).map((v,i)=>v*m[i])),light=c=>{const [r,g,b]=rgb(c);return (.3*r+.59*g+.11*b)/255;};
// Each sky from the top down to the horizon, its clouds, and the light it gives outside and in a room.
const hours={
  morning:{sky:['#8fa6d8','#e6bccb','#ffe2b4'],cloud:'#ffe0da',out:[.9,.93,1.02],room:[.9,.93,1]},
  day:{sky:['#74b9ea','#a8d8f2','#e2f3f2'],cloud:'#ffffff',out:[1,1,1],room:[1,1,1]},
  midday:{sky:['#3f9fe4','#79c4f0','#c4eaf6'],cloud:'#ffffff',out:[1.08,1.07,1.02],room:[1.07,1.07,1.05]},
  afternoon:{sky:['#7fb0d8','#cbd6d2','#ffdf9c'],cloud:'#fff0d4',out:[1.07,.98,.82],room:[1.05,.97,.84]},
  sunset:{sky:['#9479b4','#ee9a86','#ffcf78'],cloud:'#ffb79c',out:[1,.82,.7],room:[1,.86,.75]},
  night:{sky:['#0c1540','#1c2e6c','#435c98'],cloud:'#33457e',out:[.4,.46,.68],room:[.55,.52,.68]}
};
// A home drawn at sunset has that warmth in its colours already; the other hours take it out again.
const cooler={out:[.95,1.03,1.2],room:[.98,1.04,1.16]};
/** How much the weather covers the sky. */
const covered={storm:.9,rain:.75,snow:.7,fog:.65,clouds:.4};
const green=c=>{const [r,g,b]=rgb(c);return g>=r&&g>b+12;},warm=c=>{const [r,,b]=rgb(c);return r>b+20;};
const inside=(b,o,by=.15)=>b[0]>=o[0]-by&&b[2]<=o[2]+by&&b[1]>=o[1]-by&&b[3]<=o[3]+by;

/** Where a drawn thing shows the sky: a stack of bands that go lower and lower, or one bright pane with green behind it. `to` is where the look outside ends. */
export function openingsOf(item,front=false){
  const found=[],{shapes}=item,boxes=shapes.map(boxOf);
  for(let i=0;i<shapes.length;i++){
    if(shapes[i].type==='line'||shapes[i].type==='text'||shapes[i].glow)continue;
    const b=boxes[i];let n=1;
    while(shapes[i+n]&&shapes[i+n].type===shapes[i].type&&shapes[i].type!=='ellipse'&&Math.abs(boxes[i+n][0]-b[0])<.05&&Math.abs(boxes[i+n][2]-b[2])<.05&&boxes[i+n][3]<boxes[i+n-1][3]-1e-3&&rgb(shapes[i+n].color).every((v,k)=>Math.abs(v-rgb(shapes[i+n-1].color)[k])<16))n++;
    // A curtain with leaves on it is bright too, but warm.
    const last=shapes[i+n-1].color,bright=light(last),pane=n<4&&item.on!=='floor'&&bright>.7&&(!warm(last)||bright<.76)&&(b[2]-b[0])*(b[3]-b[1])>.12&&shapes.slice(i+n,i+n+14).filter((s,k)=>s.type!=='line'&&green(s.color)&&inside(boxes[i+n+k],b)).length>2;
    if(n<4?!pane:bright<.68)continue;
    const all=[0,1,2,3].map(k=>Math[k<2?'min':'max'](...boxes.slice(i,i+n).map(q=>q[k])));let to=i+n;
    while(to<shapes.length&&(front||inside(boxes[to],all)))to++;
    found.push({from:i,bands:n,to,box:all,line:n>3?boxes[i+n-1][3]:(all[1]+all[3])/2,warm:warm(shapes[i+Math.floor(n*.7)].color)});i=to-1;
  }
  return found;
}
const relit=new WeakMap();
/** Each thing that shows the sky says where in it: `sky` right behind the clouds, `to` where the look outside ends.
 * `lit` is for places whose lamps burn all night, such as a shop: only what is outside gets dark. */
export function atHour(view,time,effect='none',lit=false){
  const hour=hours[time],cover=covered[effect]??0;if(!hour&&effect==='none')return view;
  const known=relit.get(view)??relit.set(view,new Map()).get(view),key=[time,cover,lit].join();if(known.has(key))return known.get(key);
  const front=!view.walls.length,open=item=>front||item.id==='outside',looks=view.items.map(item=>openingsOf(item,open(item))),drawnWarm=looks.some(l=>l.some(o=>o.warm)),night=time==='night',grey=night?'#141b34':effect==='snow'?'#c0c9d2':'#7f8d99';
  // Sunset is the light it was drawn in.
  const same=time==='sunset'&&drawnWarm,factor=where=>[0,1,2].map(i=>(hour&&!same?hour[where][i]*(drawnWarm?cooler[where][i]:1):1)*(night?1:1-cover*[.27,.2,.12][i]));
  const out=factor('out'),room=lit&&night?[1,1,1]:factor('room'),pale=(c,k)=>{const l=light(c)*255;return mix(c,hex([l,l,l]),night?k:cover*.45);},lamp=c=>times(pale(c,lit?0:.15),room),land=c=>times(pale(c,.4),out),sky=(c,u)=>mix(!hour||same?c:u<.5?mix(hour.sky[0],hour.sky[1],u*2):mix(hour.sky[1],hour.sky[2],u*2-1),grey,cover);
  // After dark somebody is home: what is lit in the house stays lit, and its dark windows light up.
  const outside=(s,item)=>{
    if(s.glow)return s;
    if(night&&front&&item.kind==='furniture'&&s.type!=='line'){
      const [r,g,b]=rgb(s.color),[x1,y1,x2,y2]=boxOf(s),w=x2-x1,h=y2-y1;
      if(r>220&&g-b>=84)return s;
      if(light(s.color)<.23&&w>.35&&w<1.5&&h>.4&&h<1.3&&y1>view.eye-.6&&y1<view.eye+1)return {...s,color:'#ffc766',glow:true};
    }
    return {...s,color:land(s.color)};
  };
  // In a room at night the lamps light what is near them; without a lamp it is a weak one overhead. Sun on the floor becomes moonlight.
  const lamps=view.items.flatMap(i=>i.shapes.filter(s=>s.glow).map(s=>{const b=boxOf(s);return [(b[0]+b[2])/2,(b[1]+b[3])/2];})),from=lamps.length?lamps:[[view.middle,view.eye+1.6]];
  const sunny=(s,item)=>item.id==='floor'&&light(s.color)>.45&&warm(s.color),byLamp=(s,item)=>{
    if(sunny(s,item))return times(pale(s.color,.7),[.5,.58,.85]);
    const b=boxOf(s),x=(b[0]+b[2])/2,y=(b[1]+b[3])/2;if(s.type==='ellipse'&&b[2]-b[0]>(b[3]-b[1])*2.5&&item.on!=='ceiling')return lamp(s.color);
    const near=Math.max(...from.map(([a,c])=>Math.exp(-((x-a)**2+(y-c)**2)/7)))*(lamps.length?.85:.5);
    return times(pale(s.color,.15*(1-near)),room.map((v,i)=>v+([1.06,.88,.64][i]-v)*near));
  };
  const items=view.items.flatMap((item,at)=>{
    if((night||cover>.5)&&/^(sun)?light$/.test(item.id))return [];
    const shapes=[],outlooks=[];let next=0;const rest=to=>{for(;next<to;next++){const s=item.shapes[next];if(cover>.5&&sunny(s,item))continue;shapes.push(open(item)?outside(s,item):s.glow?s:{...s,color:night&&!lit?byLamp(s,item):lamp(s.color)});}};
    for(const o of looks[at]){
      rest(o.from);
      for(;next<o.from+o.bands;next++)shapes.push({...item.shapes[next],color:sky(item.shapes[next].color,o.bands>3?(next-o.from)/(o.bands-1):.7)});
      const [x1,,x2,y2]=o.box,wide=x2-x1,high=y2-o.line;
      const above=shapes.length;
      if(night&&!cover)for(let i=0,n=front?46:7;i<n;i++){const r=(front?.028:.016)*(i%5?1:1.7);shapes.push({type:'ellipse',color:i%3?'#dfe6ff':'#fff6d8',points:[x1+wide*(i*.618%1*.92+.04),o.line+high*(front?.5:1)*(.12+i*.377%1*.84),r,r],plain:true});}
      let ground=false;
      for(;next<o.to;next++){
        const s=item.shapes[next],b=boxOf(s),sun=s.type==='ellipse'&&warm(s.color)&&light(s.color)>.75;
        ground||=!sun&&(s.type==='line'||green(s.color)||s.glow||b[2]-b[0]>=wide*.3&&b[1]<=o.line);
        if(ground)shapes.push(outside(s,item));
        // A low sun belongs to the morning and the evening, and at night the moon stands in its place.
        else if(sun){if(cover<=.3&&!(drawnWarm&&['day','midday'].includes(time)))shapes.push(night?{...s,color:light(s.color)>.92?'#fbf6dc':'#2c4080'}:s);}
        else shapes.push({...s,color:mix(!hour||same?s.color:mix(hour.cloud,hour.sky[1],next%3*.18),grey,cover*.7)});
      }
      outlooks.push({sky:above,to:shapes.length,box:o.box,pane:item.shapes[o.from]});
    }
    rest(item.shapes.length);
    return [{...item,shapes,...(outlooks.length?{outlooks}:{}),...(item.lie?{lie:{...item.lie,cover:lamp(item.lie.cover),...(item.lie.stripe?{stripe:lamp(item.lie.stripe)}:{})}}:{})}];
  });
  const made={...view,items,walls:view.walls.map(w=>({...w,color:lamp(w.color),trim:lamp(w.trim)})),ceiling:{...view.ceiling,color:front?sky(view.ceiling.color,0):lamp(view.ceiling.color),beam:lamp(view.ceiling.beam)},ground:{...view.ground,color:(front?land:lamp)(view.ground.color)}};
  known.set(key,made);return made;
}
