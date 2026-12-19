import {subjectMotionTransform,type SubjectMotionKind,type SubjectMotionOptions} from './subject-motion.ts';

type Surface={background:HTMLCanvasElement;cutout:HTMLCanvasElement;output:HTMLCanvasElement};
const cache=new WeakMap<object,WeakMap<object,Surface>>();
function surface(w:number,h:number){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw new Error('Canvas is unavailable.');
  return {canvas,ctx};
}
/** Fill the masked hole from surrounding pixels. This local approximation is reviewed in preview. */
function prepare(image:CanvasImageSource,mask:CanvasImageSource,w:number,h:number):Surface{
  const cut=surface(w,h),expanded=surface(w,h),bg=surface(w,h),out=surface(w,h);
  cut.ctx.drawImage(image,0,0,w,h);cut.ctx.globalCompositeOperation='destination-in';cut.ctx.drawImage(mask,0,0,w,h);
  // Expand the repair area slightly to cover antialiased source edges.
  for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++)expanded.ctx.drawImage(mask,x,y,w,h);
  const ratio=Math.min(1,192/Math.max(w,h)),sw=Math.max(1,Math.round(w*ratio)),sh=Math.max(1,Math.round(h*ratio));
  const small=surface(sw,sh),holes=surface(sw,sh);
  small.ctx.drawImage(image,0,0,sw,sh);holes.ctx.drawImage(expanded.canvas,0,0,sw,sh);
  const pixels=small.ctx.getImageData(0,0,sw,sh),alpha=holes.ctx.getImageData(0,0,sw,sh).data;
  const n=sw*sh,known=new Uint8Array(n),queue=new Int32Array(n);let head=0,tail=0;
  for(let i=0;i<n;i++)if((alpha[i*4+3]??0)<16){known[i]=1;queue[tail++]=i;}
  if(!tail)throw new Error('The mask covers the entire image. Refine the subject mask.');
  const neighbors=(i:number)=>[...(i%sw>0?[i-1]:[]),...(i%sw<sw-1?[i+1]:[]),...(i>=sw?[i-sw]:[]),...(i<n-sw?[i+sw]:[])];
  while(head<tail){
    const i=queue[head++]!;
    for(const j of neighbors(i))if(!known[j]){
      known[j]=1;queue[tail++]=j;
      for(let c=0;c<4;c++)pixels.data[j*4+c]=pixels.data[i*4+c]??0;
    }
  }
  // Smooth the propagated colors inside the hole while keeping known pixels fixed.
  for(let pass=0;pass<16;pass++){
    const prior=new Uint8ClampedArray(pixels.data);
    for(let i=0;i<n;i++)if((alpha[i*4+3]??0)>=16){
      const ns=neighbors(i);
      for(let c=0;c<3;c++)pixels.data[i*4+c]=ns.reduce((sum,j)=>sum+(prior[j*4+c]??0),0)/ns.length;
    }
  }
  small.ctx.putImageData(pixels,0,0);
  const repair=surface(w,h);repair.ctx.drawImage(small.canvas,0,0,w,h);
  repair.ctx.globalCompositeOperation='destination-in';repair.ctx.drawImage(expanded.canvas,0,0);
  bg.ctx.drawImage(image,0,0,w,h);bg.ctx.drawImage(repair.canvas,0,0);
  return {background:bg.canvas,cutout:cut.canvas,output:out.canvas};
}
export function subjectMotionFrame(image:CanvasImageSource,mask:CanvasImageSource,kind:SubjectMotionKind,
  options:SubjectMotionOptions,elapsed:number,duration:number,w:number,h:number):HTMLCanvasElement{
  if(w<1||h<1||w>8192||h>8192||w*h>33554432)throw new Error('Subject artwork dimensions are unsupported.');
  let masks=cache.get(image as object);if(!masks){masks=new WeakMap();cache.set(image as object,masks);}
  let entry=masks.get(mask as object);
  if(!entry||entry.output.width!==w||entry.output.height!==h){entry=prepare(image,mask,w,h);masks.set(mask as object,entry);}
  const ctx=entry.output.getContext('2d')!,v=subjectMotionTransform(kind,options,elapsed,duration,w,h);
  ctx.clearRect(0,0,w,h);ctx.drawImage(entry.background,0,0);
  ctx.save();ctx.translate(options.pivotX*w+v.dx,options.pivotY*h+v.dy);ctx.rotate(v.angle);ctx.scale(v.scale,v.scale);
  ctx.drawImage(entry.cutout,-options.pivotX*w,-options.pivotY*h);ctx.restore();
  return entry.output;
}
