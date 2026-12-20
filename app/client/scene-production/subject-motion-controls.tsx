import {useEffect,useRef,useState} from 'react';
import {defaultSubjectMotion,isSubjectMotion,type SubjectMotionOptions} from '../../shared/subject-motion.ts';
import {subjectMotionFrame} from '../../shared/subject-motion-render.ts';
import {maskTopPivot} from '../../shared/mask-pivot.ts';
import {motionEffectCatalog,isSubjectMotionPreset,type MotionEffectPreset} from '../../shared/motion-effects.ts';

type PreviewImages={source:HTMLCanvasElement;mask:HTMLCanvasElement};
function loadImage(id:string):Promise<HTMLImageElement>{
  return new Promise((resolve,reject)=>{
    const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(new Error('The approved artwork or mask could not be loaded.'));
    image.src='/api/assets/'+encodeURIComponent(id);
  });
}
export function SubjectMotionControls({sourceId,maskAssetId,disabled,onApply}:{sourceId:string;maskAssetId:string;disabled:boolean;
  onApply:(preset:MotionEffectPreset['id'],options:SubjectMotionOptions)=>void}){
  const [preset,setPreset]=useState<MotionEffectPreset['id']>('subject.swing');
  const [options,setOptions]=useState<SubjectMotionOptions>(defaultSubjectMotion);
  const [open,setOpen]=useState(false),[images,setImages]=useState<PreviewImages|null>(null),[error,setError]=useState('');
  const canvasRef=useRef<HTMLCanvasElement>(null);
  const [replay,setReplay]=useState(0);
  useEffect(()=>{
    setImages(null);setError('');
    if(!open)return;
    let cancelled=false;
    void Promise.all([loadImage(sourceId),loadImage(maskAssetId)]).then(([source,mask])=>{
      if(cancelled)return;
      if(source.naturalWidth!==mask.naturalWidth||source.naturalHeight!==mask.naturalHeight)throw new Error('The mask does not match its source artwork.');
      const scale=Math.min(1,768/Math.max(source.naturalWidth,source.naturalHeight));
      const width=Math.max(1,Math.round(source.naturalWidth*scale)),height=Math.max(1,Math.round(source.naturalHeight*scale));
      const make=(image:HTMLImageElement)=>{
        const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
        const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw new Error('Canvas preview is unavailable.');
        ctx.drawImage(image,0,0,width,height);return {canvas,ctx};
      };
      const art=make(source),cut=make(mask),pivot=maskTopPivot(cut.ctx.getImageData(0,0,width,height).data,width,height);
      if(!pivot)throw new Error('This approved mask is empty. Create and approve a new mask.');
      setOptions(old=>({...old,...pivot}));setImages({source:art.canvas,mask:cut.canvas});
    }).catch(e=>{if(!cancelled)setError(e instanceof Error?e.message:'Could not prepare subject preview.');});
    return()=>{cancelled=true;};
  },[open,sourceId,maskAssetId]);
  useEffect(()=>{
    if(!open||!images||!canvasRef.current)return;
    const canvas=canvasRef.current,ctx=canvas.getContext('2d');if(!ctx)return;
    const kind=motionEffectCatalog.find(p=>p.id===preset)?.kind;if(!kind||!isSubjectMotion(kind))return;
    let raf=0,last=0;const start=performance.now();
    canvas.width=images.source.width;canvas.height=images.source.height;
    const render=(now:number)=>{
      if(now-last>=50){
        try{
          const elapsed=(now-start)/1000;
          const frame=subjectMotionFrame(images.source,images.mask,kind,options,options.loop?elapsed%60:elapsed,options.loop?61:4,canvas.width,canvas.height);
          ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(frame,0,0);last=now;
        }catch(e){setError(e instanceof Error?e.message:'Could not render subject preview.');return;}
      }
      raf=requestAnimationFrame(render);
    };
    raf=requestAnimationFrame(render);return()=>cancelAnimationFrame(raf);
  },[open,images,options,preset,replay]);
  const update=(key:keyof SubjectMotionOptions,value:number|boolean)=>setOptions(old=>({...old,[key]:value}));
  return <details className="panel subject-motion-controls" onToggle={event=>setOpen(event.currentTarget.open)}>
    <summary><strong>Move this subject</strong></summary>
    <p className="muted">Motion uses the approved mask automatically. The pivot is placed at the top center of that mask.</p>
    {open&&<canvas ref={canvasRef} aria-label="Live motion preview of the approved mask" style={{display:images?'block':'none',width:'100%',maxWidth:520,height:'auto'}}/>}
    {open&&!images&&!error&&<small role="status">Preparing mask preview…</small>}
    {open&&images&&<button type="button" className="subtle" onClick={()=>setReplay(n=>n+1)}>Replay preview</button>}
    {error&&<p role="alert" className="error">{error}</p>}
    <label>Motion<select value={preset} onChange={e=>setPreset(e.target.value as MotionEffectPreset['id'])}>
      {motionEffectCatalog.filter(p=>isSubjectMotionPreset(p.id)).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
    </select></label>
    <label>Amount · {Math.round(options.amount*100)}%<input type="range" min="0" max="1" step=".05" value={options.amount} onChange={e=>update('amount',Number(e.target.value))}/></label>
    <label>Cycles per second · {options.rate.toFixed(2)}<input type="range" min=".25" max="2" step=".25" value={options.rate} onChange={e=>update('rate',Number(e.target.value))}/></label>
    <label>Damping · {Math.round(options.damping*100)}%<input type="range" min="0" max="1" step=".05" value={options.damping} onChange={e=>update('damping',Number(e.target.value))}/></label>
    <label><input type="checkbox" checked={options.loop} onChange={e=>update('loop',e.target.checked)}/> Loop motion</label>
    <small className="muted">Still-image masks only. Motion plays during the longest continuous display of the masked artwork. One subject motion per shot.</small>
    <button type="button" className="primary" disabled={disabled||!images||!!error||options.amount===0} onClick={()=>onApply(preset,options)}>Apply subject motion</button>
  </details>;
}
