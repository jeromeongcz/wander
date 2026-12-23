/** Small sounds made by the app itself, from noise and tones: nothing is downloaded and the same sound comes out every time. */
const RATE=48000;
const noise=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1;};
/** One-pole low pass; `cut` in Hz. */
const soft=cut=>{const k=1-Math.exp(-2*Math.PI*cut/RATE);let y=0;return x=>y+=k*(x-y);};
const hit=(t,at,fall)=>t<at?0:Math.exp(-(t-at)/fall)*Math.min(1,(t-at)/.002);
const tone=(f,t)=>Math.sin(2*Math.PI*f*t);

const recipes={
  footstep:{name:'Footstep',seconds:.22,level:.55,make:()=>{const n=noise(11),low=soft(900),deep=soft(160);return t=>.9*tone(95-140*t,t)*hit(t,0,.035)+1.6*low(n())*hit(t,0,.022)+2.2*deep(n())*hit(t,.03,.03);}},
  door:{name:'Door',seconds:1.1,level:.5,make:()=>{const n=noise(23),low=soft(700),wood=soft(2200);let turn=0;return t=>{turn+=(70+55*Math.sin(t*7))/RATE;const creak=t<.62?wood((turn%1)*2-1)*.35*Math.sin(Math.PI*t/.62)**2*(.6+.4*tone(9,t)):0;return creak+2.4*low(n())*hit(t,.68,.05)+.9*tone(78,t)*hit(t,.68,.07)+.5*wood(n())*hit(t,.8,.015);};}},
  paper:{name:'Paper',seconds:.6,level:.32,make:()=>{const n=noise(37),low=soft(1800);return t=>{const x=n(),high=x-low(x);return high*(hit(t,0,.05)+.8*hit(t,.11,.04)+.9*hit(t,.2,.08)+.6*hit(t,.36,.06))*(.7+.3*tone(31,t));};}},
  phone:{name:'Phone message',seconds:.7,level:.4,make:()=>t=>.6*tone(880,t)*hit(t,0,.12)+.6*tone(1318.5,t)*hit(t,.13,.2)+.12*tone(2637,t)*hit(t,.13,.1)},
  room:{name:'Room tone',seconds:8,loop:true,level:.2,make:()=>{const n=noise(53),a=soft(220),b=soft(900);return t=>3*a(n())+.35*b(n())+.03*tone(60,t)}},
  outside:{name:'Outdoors',seconds:12,loop:true,level:.24,make:()=>{const n=noise(71),a=soft(420),b=soft(1500);return t=>(2.2*a(n())+.5*b(n()))*(.6+.25*tone(1/6,t)+.15*tone(1/4,t))+[1.3,1.52,5.1,8.4,8.61].reduce((s,at,i)=>s+.05*tone(3100+260*i+900*Math.sin((t-at)*60),t)*hit(t,at,.05),0);}},
  rain:{name:'Rain',seconds:10,loop:true,level:.36,make:()=>{const n=noise(89),d=noise(97),a=soft(5200),b=soft(500);let drop=0;return()=>{const x=n(),y=d();if(y>.9992)drop=1;drop*=.985;return .8*(a(x)-b(x))+.5*drop*n();};}},
  engine:{name:'Engine',seconds:4,loop:true,level:.4,make:()=>{const n=noise(101),low=soft(260);return t=>low((t*55%1)*2-1+.6*((t*82.5%1)*2-1)+.5*n())*(1+.12*tone(11,t));}}
};
export const builtInKinds=Object.keys(recipes);
export function builtInSound(kind){
  const {name,seconds,loop,level,make}=recipes[kind],f=make(),blend=loop?RATE/2:0,count=Math.round(seconds*RATE),raw=Float64Array.from({length:count+blend},(_,i)=>f(i/RATE));
  const out=new Float64Array(count);
  // A loop's end melts into its own beginning, so it can be repeated without a click.
  for(let i=0;i<count;i++){const k=loop&&i<blend?i/blend:1;out[i]=k<1?raw[i]*Math.sqrt(k)+raw[count+i]*Math.sqrt(1-k):raw[i];if(!loop)out[i]*=Math.min(1,(count-1-i)/(RATE*.02));}
  const peak=out.reduce((m,v)=>Math.max(m,Math.abs(v)),1e-9),wav=Buffer.alloc(44+count*2);
  wav.write('RIFF');wav.writeUInt32LE(36+count*2,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(RATE,24);wav.writeUInt32LE(RATE*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(count*2,40);
  for(let i=0;i<count;i++)wav.writeInt16LE(Math.round(out[i]/peak*level*32767),44+i*2);
  return {name:'Built-in: '+name,bytes:wav,seconds,rate:RATE};
}
