import type {Crop} from './sequence-frame.ts';

type Bounds={x:number;y:number;width:number;height:number};
type Placement=Bounds&{crop:Crop};
const cache=new WeakMap<object,Bounds|null>();
const full:Bounds={x:0,y:0,width:1,height:1};

/** Find the occupied area once per decoded mask. Coordinates are normalized. */
function normalizedBounds(mask:CanvasImageSource):Bounds|null{
  const key=mask as object;
  if(cache.has(key))return cache.get(key)!;
  let bounds:Bounds|null=full;
  try{
    const size=128,canvas=document.createElement('canvas');canvas.width=size;canvas.height=size;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    if(!ctx)return full;
    ctx.drawImage(mask,0,0,size,size);
    const pixels=ctx.getImageData(0,0,size,size).data;
    let left=size,top=size,right=-1,bottom=-1;
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      if((pixels[(y*size+x)*4+3]??0)<16)continue;
      left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
    }
    bounds=right<0?null:{x:left/size,y:top/size,width:(right-left+1)/size,height:(bottom-top+1)/size};
  }catch{
    // Some image sources cannot be read back. Keep the existing full-frame behavior.
  }
  cache.set(key,bounds);
  return bounds;
}

/** Map a mask's occupied area into the same cropped placement used by the artwork. */
export function maskEffectBounds(mask:CanvasImageSource,w:number,h:number,placement?:Placement):Bounds|null{
  const b=normalizedBounds(mask);
  if(!b)return null;
  if(!placement)return {x:b.x*w,y:b.y*h,width:b.width*w,height:b.height*h};
  const g=placement.crop;
  if(g.w<=0||g.h<=0||g.width<=0||g.height<=0)return null;
  const x0=Math.max(b.x*g.w,g.x),y0=Math.max(b.y*g.h,g.y);
  const x1=Math.min((b.x+b.width)*g.w,g.x+g.width),y1=Math.min((b.y+b.height)*g.h,g.y+g.height);
  if(x1<=x0||y1<=y0)return null;
  return {x:placement.x+(x0-g.x)/g.width*placement.width,y:placement.y+(y0-g.y)/g.height*placement.height,
    width:(x1-x0)/g.width*placement.width,height:(y1-y0)/g.height*placement.height};
}
