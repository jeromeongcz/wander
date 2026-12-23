// Task 1 step 6: how fast the 3D world with cut-out characters draws, in headless Chrome on software WebGL.
// These are DESKTOP numbers on a software renderer, not phone performance. Run: node tests/stick3d-measure.mjs
import {openFrames} from './helpers/stick-frames.mjs';

const extra=`
import {worldStats} from './app/shared/stick3d/render.ts';
window.__renderer=()=>{const gl=document.createElement('canvas').getContext('webgl2');const e=gl&&gl.getExtension('WEBGL_debug_renderer_info');return e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):'unknown'};
window.__bench=(shot,w,h,frames,every)=>{
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d'),times=[],memory=[];
  const before=worldStats().figures;
  for(let i=0;i<frames;i++){
    const t0=performance.now();drawSequence(ctx,w,h,shot,new Map(),(i/30)%shot.seconds);ctx.getImageData(0,0,1,1);times.push(performance.now()-t0);
    if(i%every===every-1){const s=worldStats();memory.push([i+1,s.textures,s.geometries]);}
  }
  const s=worldStats();times.sort((a,b)=>a-b);
  return {mean:times.reduce((a,b)=>a+b,0)/times.length,p95:times[Math.floor(times.length*.95)],figuresPerFrame:(s.figures-before)/frames,calls:s.calls,triangles:s.triangles,memory};
};`;
const actor=(id,x,color,face=1)=>({id,x,face,scale:1,color});
const colors=['#d5a64e','#c56a66','#5a8fc4','#7aa860','#b07acb','#d98a3d','#4aa39a','#c9c24e','#8a6a4b','#cf6f9c','#6f86d9','#a3a35a'];
const make=(n,walk,fps)=>({id:'s',seconds:4,start:0,end:4,layers:[],effects:[],audio:[],cues:[],camera:{pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:4},
  stick:{style:'Bold Line Stickman',designs:{characters:[],models:[],movements:[],effects:[]},speech:[],world3d:'Sculpted Line 3D',
    stage:{environment:'village',effect:'none',camera:'static',props:[],gateFigureFps:fps,
      actors:Array.from({length:n},(_,i)=>actor('p'+i,-4+i*(8/Math.max(1,n-1))*(n>1?1:0)+(n===1?-1:0),colors[i%colors.length],i%2?-1:1)),
      actions:Array.from({length:n},(_,i)=>walk||i%2===0?{subject:'p'+i,kind:walk||i%3===0?'walk':'talk',start:0,duration:4,targetX:-4+((i+2)%n)*(8/Math.max(1,n-1))}:{subject:'p'+i,kind:'wave',start:0,duration:4}) }}});
const cases=[['no characters (the world alone)',make(0,true),60],['1 walking character',make(1,true),90],['3 characters (walk, talk, wave)',make(3,false),90],['5 characters',make(5,false),90],['5 characters, figure poses redrawn 15 times a second',make(5,false,15),90],['5 characters, figure poses redrawn 10 times a second',make(5,false,10),90],['12 characters (a harsher crowd than the cached one planned)',make(12,false),60]];
const f=await openFrames({extra});
console.log('renderer:',await f.evaluate(()=>window.__renderer()));
const quick=process.env.QUICK==='1';
for(const [w,h,label] of (quick?[[480,270,'landscape 480x270']]:[[480,270,'landscape 480x270'],[270,480,'portrait 270x480']])){
  console.log('\n'+label);
  await f.evaluate(()=>0);
  for(const [name,shot,n] of cases){
    const r=await f.evaluate(([s,a,b,c])=>window.__bench(s,a,b,c,30),[shot,w,h,n]);
    console.log(`  ${name}: mean ${r.mean.toFixed(0)} ms, p95 ${r.p95.toFixed(0)} ms (${(1000/r.mean).toFixed(1)} fps), figures drawn/frame ${r.figuresPerFrame.toFixed(2)}, draw calls ${r.calls}, triangles ${r.triangles}`);
  }
}
if(quick){await f.close();process.exit(0);}
// Resource growth: 5 characters over 600 frames (20 s of video); textures and geometries must plateau at the cache cap.
const long=await f.evaluate(([s])=>window.__bench(s,480,270,600,100),[make(5,true)]);
console.log('\n5 walking characters, 600 frames, [frame, textures, geometries] every 100:',JSON.stringify(long.memory),`mean ${long.mean.toFixed(0)} ms`);
await f.close();
