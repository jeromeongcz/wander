/** One owner for everything the 3D world keeps between frames: figure pictures here, the scene in render.ts (it registers a release callback). */

export const TEXTURE_CAP=64;
const textures=new Map();
const releasers=new Set();
export const stats={figures:0};

/** The picture of one figure pose: `{texture,dispose}`. `make` runs only on a miss, so an unchanged pose costs no drawing. */
export function figureEntry(key,make){
  const hit=textures.get(key);
  if(hit){textures.delete(key);textures.set(key,hit);return hit;}
  const entry=make();
  stats.figures++;textures.set(key,entry);
  while(textures.size>TEXTURE_CAP){const [oldest,old]=textures.entries().next().value;textures.delete(oldest);old.dispose();}
  return entry;
}
export const peekFigure=key=>textures.get(key);
export const figureKeys=()=>[...textures.keys()];
export const onRelease=fn=>{releasers.add(fn);return()=>releasers.delete(fn);};
export const cacheSizes=()=>({textures:textures.size});
/** Frees every cache together: when the renderer is disposed, or after the WebGL context is lost. */
export function releaseCaches(){
  for(const entry of textures.values())entry.dispose();
  textures.clear();
  for(const fn of [...releasers])fn();
}
