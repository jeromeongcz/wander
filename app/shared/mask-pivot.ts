/** Place the default pivot at the top center of the approved mask's occupied area. */
export function maskTopPivot(rgba:ArrayLike<number>,width:number,height:number):{pivotX:number;pivotY:number}|null{
  if(width<1||height<1||rgba.length<width*height*4)return null;
  let left=width,right=-1,top=height;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    if((rgba[(y*width+x)*4+3]??0)<16)continue;
    left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);
  }
  return right<0?null:{pivotX:(left+right+1)/(2*width),pivotY:top/height};
}
