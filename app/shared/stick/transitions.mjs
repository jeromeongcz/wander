/** How a shot takes over from the one before, drawn over the new picture during its first moments. */
export const transitionKinds=['Cut','Fade','Dip to black','Wipe left','Wipe right','Flash to white'];

/** progress runs 0 to 1. `previous` is the last picture of the shot before, or null for the first shot. */
export function drawTransition(ctx,w,h,kind,progress,previous){
  const p=Math.max(0,Math.min(1,progress));
  if(kind==='Cut'||p>=1)return;
  ctx.save();
  if(kind==='Flash to white'){
    // The picture before burns out, and the new one comes out of the light.
    if(p<.35&&previous)ctx.drawImage(previous,0,0,w,h);
    ctx.globalAlpha=p<.35&&previous?p/.35:1-(previous?(p-.35)/.65:p);ctx.fillStyle='#fffaf0';ctx.fillRect(0,0,w,h);
  }
  else if(kind==='Dip to black'||!previous){ctx.globalAlpha=1-p;ctx.fillStyle='#000';ctx.fillRect(0,0,w,h)}
  else if(kind==='Fade'){ctx.globalAlpha=1-p;ctx.drawImage(previous,0,0,w,h)}
  else{
    // The new picture is uncovered from the right edge (wipe left) or the left edge (wipe right).
    const rest=Math.round(w*(1-p)),x=kind==='Wipe left'?0:w-rest;
    if(rest)ctx.drawImage(previous,x,0,rest,h,x,0,rest,h);
  }
  ctx.restore();
}
