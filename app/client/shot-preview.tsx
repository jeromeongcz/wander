import {useEffect,useState} from 'react';

export type ShotPreviewState={meta?:Parameters<typeof import('../shared/style-compatibility.ts').styleEvidence>[0];key:string;title:string;at:number;seek:number;src?:string;status:string;approved:boolean;asset?:string};

async function thumbnailPixels(src:string){
  const image=new Image();
  image.src=src;
  await image.decode();
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=32;
  const context=canvas.getContext('2d',{willReadFrequently:true});
  if(!context)throw new Error('Canvas unavailable.');
  context.drawImage(image,0,0,32,32);
  return context.getImageData(0,0,32,32).data;
}

export function changedPixels(a:Uint8ClampedArray,b:Uint8ClampedArray){
  let changed=0;
  for(let i=0;i<a.length;i+=4)if((Math.abs(a[i]!-b[i]!)+Math.abs(a[i+1]!-b[i+1]!)+Math.abs(a[i+2]!-b[i+2]!))/3>20)changed++;
  return changed/(a.length/4);
}

export function nearDuplicate(a:Uint8ClampedArray,b:Uint8ClampedArray){
  let total=0,changed=0;
  for(let i=0;i<a.length;i+=4){
    const delta=(Math.abs(a[i]!-b[i]!)+Math.abs(a[i+1]!-b[i+1]!)+Math.abs(a[i+2]!-b[i+2]!))/3;
    total+=delta;
    if(delta>20)changed++;
  }
  return total/(a.length/4)<5&&changed/(a.length/4)<.08;
}

export function ShotSimilarity({states,exempt}:{states:ShotPreviewState[];exempt:boolean}){
  const sources=JSON.stringify(states.map(state=>state.src??null));
  const [result,setResult]=useState<{sources:string;pairs:{i:number;share:number}[]}>();
  useEffect(()=>{
    if(exempt)return;
    let current=true;
    const images=JSON.parse(sources) as (string|null)[];
    void Promise.all(images.map(src=>src?thumbnailPixels(src).catch(()=>null):null)).then(pixels=>{
      if(current)setResult({sources,pairs:pixels.flatMap((a,i)=>{
        const b=pixels[i+1];
        return a&&b&&nearDuplicate(a,b)?[{i,share:changedPixels(a,b)}]:[];
      })});
    });
    return ()=>{current=false;};
  },[sources,exempt]);
  const pairs=result?.sources===sources?result.pairs:[];
  if(exempt||!pairs.length)return null;
  return <p role="status" className="reference-gate-message">Potential motion issue. {pairs.map(({i,share})=>states[i]?.title+' and '+states[i+1]?.title+(share<.005?' look nearly identical':' differ in only about '+Math.round(Math.max(share,.01)*100)+'% of the picture')).join(', ')} in a local pixel comparison. Inspect the poses and intended movement in playback.</p>;
}
