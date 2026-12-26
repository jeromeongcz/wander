/** The app's own small sounds, made from noise and tones or kept as a file beside this one: nothing is downloaded and the same sound comes out every time. */
import {readFileSync} from 'node:fs';
const RATE=48000;
const noise=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1;};
/** One-pole low pass; `cut` in Hz. */
const soft=cut=>{const k=1-Math.exp(-2*Math.PI*cut/RATE);let y=0;return x=>y+=k*(x-y);};
const hit=(t,at,fall)=>t<at?0:Math.exp(-(t-at)/fall)*Math.min(1,(t-at)/.002);
const tone=(f,t)=>Math.sin(2*Math.PI*f*t);

/** Real steps from "Footsteps on different surfaces" (opengameart.org), cut into one step every half second. Gravel is CC0; the others ask for the maker's name. */
const made=(title,maker,licence,id)=>`“${title}” by ${maker}, ${licence}, https://freesound.org/s/${id}/, edited`;
const hard=made('footstep-concrete','swuing','CC BY 4.0',38873);
const steps={
  wood:{name:'Footsteps on wood',seconds:4.5,file:'steps-wood.mp3',credits:[made('footstep-wood','swuing','CC BY 4.0',38876)]},
  concrete:{name:'Footsteps on concrete',seconds:4.5,file:'steps-concrete.mp3',credits:[hard]},
  tile:{name:'Footsteps on tiles',seconds:4.5,file:'steps-tile.mp3',credits:[hard,made('Squeaky footstep','ceberation','CC BY 3.0',235524)]},
  grass:{name:'Footsteps on grass',seconds:4.5,file:'steps-grass.mp3',credits:[made('footstep-grass','swuing','CC BY 4.0',38874)]},
  gravel:{name:'Footsteps on gravel',seconds:5,file:'steps-gravel.mp3'},
  water:{name:'Footsteps in water',seconds:2.5,file:'steps-water.mp3',credits:[made('Water Footsteps','EminYILDIRIM','CC BY 4.0',608663),hard]}
};
const recipes={
  footstep:steps.wood,...Object.fromEntries(Object.entries(steps).map(([floor,sound])=>['footstep-'+floor,sound])),
  door:{name:'Door',seconds:1.1,level:.5,make:()=>{const n=noise(23),low=soft(700),wood=soft(2200);let turn=0;return t=>{turn+=(70+55*Math.sin(t*7))/RATE;const creak=t<.62?wood((turn%1)*2-1)*.35*Math.sin(Math.PI*t/.62)**2*(.6+.4*tone(9,t)):0;return creak+2.4*low(n())*hit(t,.68,.05)+.9*tone(78,t)*hit(t,.68,.07)+.5*wood(n())*hit(t,.8,.015);};}},
  paper:{name:'Paper',seconds:.6,level:.32,make:()=>{const n=noise(37),low=soft(1800);return t=>{const x=n(),high=x-low(x);return high*(hit(t,0,.05)+.8*hit(t,.11,.04)+.9*hit(t,.2,.08)+.6*hit(t,.36,.06))*(.7+.3*tone(31,t));};}},
  phone:{name:'Phone message',seconds:.7,level:.4,make:()=>t=>.6*tone(880,t)*hit(t,0,.12)+.6*tone(1318.5,t)*hit(t,.13,.2)+.12*tone(2637,t)*hit(t,.13,.1)},
  room:{name:'Room tone',seconds:8,loop:true,level:.2,make:()=>{const n=noise(53),a=soft(220),b=soft(900);return t=>3*a(n())+.35*b(n())+.03*tone(60,t)}},
  outside:{name:'Outdoors',seconds:12,loop:true,level:.24,make:()=>{const n=noise(71),a=soft(420),b=soft(1500);return t=>(2.2*a(n())+.5*b(n()))*(.6+.25*tone(1/6,t)+.15*tone(1/4,t))+[1.3,1.52,5.1,8.4,8.61].reduce((s,at,i)=>s+.05*tone(3100+260*i+900*Math.sin((t-at)*60),t)*hit(t,at,.05),0);}},
  // A real recording by ezwa, public domain (commons.wikimedia.org/wiki/File:Rain_thunder_steps.ogg), evened out and closed into a loop. Thunder comes after about 4 seconds.
  rain:{name:'Rain with thunder and steps',seconds:90,file:'rain-thunder.mp3'},
  engine:{name:'Engine',seconds:4,loop:true,level:.4,make:()=>{const n=noise(101),low=soft(260);return t=>low((t*55%1)*2-1+.6*((t*82.5%1)*2-1)+.5*n())*(1+.12*tone(11,t));}}
};
export const builtInKinds=Object.keys(recipes);
export function builtInSound(kind){
  const {name,seconds,loop,level,make,file,credits=[]}=recipes[kind];
  if(file)return {name:'Built-in: '+name,bytes:readFileSync(new URL(file,import.meta.url)),seconds,rate:RATE,mime:'audio/mpeg',credits};
  const f=make(),blend=loop?RATE/2:0,count=Math.round(seconds*RATE),raw=Float64Array.from({length:count+blend},(_,i)=>f(i/RATE));
  const out=new Float64Array(count);
  // A loop's end melts into its own beginning, so it can be repeated without a click.
  for(let i=0;i<count;i++){const k=loop&&i<blend?i/blend:1;out[i]=k<1?raw[i]*Math.sqrt(k)+raw[count+i]*Math.sqrt(1-k):raw[i];if(!loop)out[i]*=Math.min(1,(count-1-i)/(RATE*.02));}
  const peak=out.reduce((m,v)=>Math.max(m,Math.abs(v)),1e-9),wav=Buffer.alloc(44+count*2);
  wav.write('RIFF');wav.writeUInt32LE(36+count*2,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(RATE,24);wav.writeUInt32LE(RATE*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(count*2,40);
  for(let i=0;i<count;i++)wav.writeInt16LE(Math.round(out[i]/peak*level*32767),44+i*2);
  return {name:'Built-in: '+name,bytes:wav,seconds,rate:RATE,mime:'audio/wav',credits};
}
