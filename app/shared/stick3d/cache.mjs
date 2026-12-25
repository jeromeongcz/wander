/** One owner for everything the 3D world keeps between frames: figure pictures here, the scene in render.ts (it registers a release callback). */

export const TEXTURE_CAP=64;
/** Close-ups need big pictures, so the pictures kept are limited by their pixels too (about 200 MB). */
export const PIXEL_CAP=48e6;
const textures=new Map();
const releasers=new Set();
export const stats={figures:0};

/** The picture of one figure pose: `{texture,dispose}`. `make` runs only on a miss, so an unchanged pose costs no drawing. */
export function figureEntry(key,make,pixels=0){
  const hit=textures.get(key);
  if(hit){textures.delete(key);textures.set(key,hit);return hit;}
  const entry=Object.assign(make(),{pixels});
  stats.figures++;textures.set(key,entry);
  return entry;
}
/** Drops the pictures used longest ago. Call it after a frame, with how many pictures that frame used: those always stay. */
export function trimFigures(used){
  let pixels=[...textures.values()].reduce((sum,e)=>sum+e.pixels,0);
  for(const [key,entry] of textures){
    if(textures.size<=used||textures.size<=TEXTURE_CAP&&pixels<=PIXEL_CAP)return;
    textures.delete(key);entry.dispose();pixels-=entry.pixels;
  }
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
