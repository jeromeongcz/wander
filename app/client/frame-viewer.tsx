import {useEffect,useRef,useState,type ReactNode} from 'react';
import {ChevronLeft,ChevronRight,Maximize2,X} from 'lucide-react';

export type FrameShot={key:string;src:string;title:string;note:string;alpha:boolean;originalSrc?:string;preparedSrc?:string};

/** Full-size view of a sequence frame. Arrows (or the arrow keys) step through the other frames; Esc or a click outside closes. */
export function FrameViewer({frames,at,change,label='Full size frame',children}:{frames:FrameShot[];at:string;change:(key:string)=>void;label?:string;children?:ReactNode}){
  const ref=useRef<HTMLDialogElement>(null);
  const i=frames.findIndex(f=>f.key===at),frame=frames[i];
  const [display,setDisplay]=useState<'original'|'prepared'|null>(null);
  useEffect(()=>setDisplay(null),[at]);
  // Closer looks for checking faces and hands. Zoomed pictures scroll; the view starts at the top centre, where a head usually is.
  const [zoom,setZoom]=useState(1),view=useRef<HTMLDivElement>(null);
  useEffect(()=>setZoom(1),[at]);
  useEffect(()=>{const el=view.current;if(el){el.scrollLeft=(el.scrollWidth-el.clientWidth)/2;el.scrollTop=0;}},[zoom]);
  useEffect(()=>{const el=ref.current;if(el&&!el.open)el.showModal();return()=>el?.close();},[]);
  if(!frame)return null;
  const src=(display==='original'?frame.originalSrc:display==='prepared'?frame.preparedSrc:frame.src)??frame.src;
  const step=(d:number)=>{const next=frames[(i+d+frames.length)%frames.length];if(next)change(next.key);};
  return <dialog ref={ref} className="ai-confirm big-image" aria-label={label} onCancel={e=>{e.preventDefault();change('');}}
    onClick={e=>{if(e.target===ref.current)change('');}} onKeyDown={e=>{if(e.key==='ArrowLeft')step(-1);if(e.key==='ArrowRight')step(1);}}>
    <div className="dialog-title"><strong>{frame.title}</strong><button type="button" className="icon" aria-label="Close" onClick={()=>change('')}><X aria-hidden="true"/></button></div>
    <div ref={view} className={'big-frame'+(frame.alpha?' checker':'')+(zoom>1?' zoomed':'')} tabIndex={zoom>1?0:undefined} onKeyDown={e=>{if(zoom>1&&e.key.startsWith('Arrow'))e.stopPropagation();}}>{src?<img src={src} alt={frame.title} style={zoom>1?{width:zoom*100+'%'}:undefined}/>:<p className="muted">No picture or video yet.</p>}</div>
    <div className="viewer-version-toggle" role="group" aria-label="Zoom">{[1,2,4].map(x=><button type="button" key={x} aria-pressed={zoom===x} onClick={()=>setZoom(x)}>{x===1?'Fit':x+'×'}</button>)}</div>
    {frame.originalSrc&&frame.preparedSrc&&frame.originalSrc!==frame.preparedSrc&&<div className="viewer-version-toggle" role="group" aria-label="Artwork version display"><button type="button" aria-pressed={src===frame.originalSrc} onClick={()=>setDisplay('original')}>Original artwork</button><button type="button" aria-pressed={src===frame.preparedSrc} onClick={()=>setDisplay('prepared')}>Prepared artwork</button></div>}
    <div className="viewer-nav">
      <button type="button" aria-label="Previous frame" disabled={frames.length<2} onClick={()=>step(-1)}><ChevronLeft size={18} aria-hidden="true"/></button>
      <p className="muted">{frame.note} · {i+1} of {frames.length}</p>
      <button type="button" aria-label="Next frame" disabled={frames.length<2} onClick={()=>step(1)}><ChevronRight size={18} aria-hidden="true"/></button>
    </div>
    {children}
  </dialog>;
}

/** Compact, aspect-preserving thumbnail opening the original asset (not a screenshot
 * or a regenerated image). Shared by reference history and comparison views. */
export function ArtworkThumbnail({frame,className=''}:{frame:FrameShot;className?:string}){
 const [open,setOpen]=useState('');
 return <><button type="button" className={'artwork-thumbnail '+className} aria-label={'View '+frame.title+' full size'} onClick={()=>setOpen(frame.key)}>
   <img loading="lazy" decoding="async" src={frame.src} alt=""/><span className="frame-zoom"><Maximize2 size={14} aria-hidden="true"/></span>
 </button>{open&&<FrameViewer frames={[frame]} at={open} change={setOpen}/>}</>;
}
