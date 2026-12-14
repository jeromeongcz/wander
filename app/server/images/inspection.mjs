import {createHash} from 'node:crypto';
import {validatePng} from './png.mjs';
import {decodePng} from './codec.mjs';
import {cellsAcross,changedShare} from '../../shared/motion-visibility.ts';
/** Mean brightness of each area, over every pixel. Transparent pixels count as white. */
function areas(rgba,width,height){
 const sum=new Float64Array(cellsAcross**2),count=new Uint32Array(cellsAcross**2);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const i=(y*width+x)*4,cell=Math.floor(y*cellsAcross/height)*cellsAcross+Math.floor(x*cellsAcross/width),alpha=rgba[i+3]/255;
  sum[cell]+=(.2126*rgba[i]+.7152*rgba[i+1]+.0722*rgba[i+2])*alpha+255*(1-alpha);count[cell]++;
 }
 return Array.from(sum,(v,n)=>count[n]?Math.round(v/count[n]):0);
}
/** Bounded local pixel checks. Semantic identity/style/panels/pose are explicitly unverified. */
export function inspectArtwork(bytes,{width,height,alpha=false,previous=null}={}){
 const info=validatePng(bytes,{expect:width&&height?{width,height}:null});
 const {rgba}=decodePng(bytes),sample=[];let empty=0,solid=0,minLight=255,maxLight=0;
 for(let y=0;y<16;y++)for(let x=0;x<16;x++){
  const i=(Math.min(info.height-1,Math.floor((y+.5)*info.height/16))*info.width+Math.min(info.width-1,Math.floor((x+.5)*info.width/16)))*4;
  sample.push(...rgba.subarray(i,i+4));if(rgba[i+3]<16)empty++;if(rgba[i+3]>96){solid++;const light=.2126*rgba[i]+.7152*rgba[i+1]+.0722*rgba[i+2];minLight=Math.min(minLight,light);maxLight=Math.max(maxLight,light);}
 }
 const digest=createHash('sha256').update(rgba).digest('hex'),warnings=[],blocking=[];
 if(alpha&&(!info.alpha||empty<2))warnings.push('Required transparency is absent; prepare a cut-out before approval.');
 if(alpha&&!solid)blocking.push('No visible subject pixels detected.');
 if(!alpha&&!solid)warnings.push('No visible pixels in the sampled opaque artwork; inspect for blank output.');
 if(!alpha&&solid&&maxLight-minLight<2)warnings.push('Almost uniform sampled luminance; inspect for blank or unintended flat artwork.');
 const cells=areas(rgba,info.width,info.height),changed=changedShare(cells,previous?.cells);
 let difference=null;
 if(previous?.sample?.length===sample.length){difference=sample.reduce((n,v,i)=>n+Math.abs(v-previous.sample[i]),0)/(sample.length*255);
  if(digest===previous.digest)warnings.push('Identical to the preceding frame.');
  else if(difference<.005&&(changed===null||changed<.003))warnings.push('Near-identical to the preceding frame; review intended motion.');
  else if(difference<.005&&changed!==null&&changed<.03)warnings.push('Only a small area differs from the preceding frame; confirm the intended movement is visible.');
  else if(difference>.4)warnings.push('Large visual change from the preceding frame; review continuity.');}
 return {version:3,cells,width:info.width,height:info.height,digest,sample,difference,visibleSamples:solid,luminanceRange:solid?maxLight-minLight:null,warnings,blocking,
  unverified:['subject identity','pose semantics','shot composition','environment continuity','visible text legibility','comic panel layout','rendering style'],review:'Pixel checks and optional landmark analysis are hints; human artwork review is required.'};
}
