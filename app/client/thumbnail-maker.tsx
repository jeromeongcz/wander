import {useEffect,useRef,useState} from 'react';
import {Download} from 'lucide-react';
import {request} from './api.ts';
import {runLifecycle} from './action-lifecycle.ts';
import {Progress} from './progress.tsx';
import {drawStage} from '../shared/stick/draw.ts';

type Shot=Parameters<typeof drawStage>[3]&{id:string;title?:string;seconds:number};
const sizes:Record<string,[number,number]>={'16:9':[1920,1080],'9:16':[1080,1920],'1:1':[1080,1080]};

function drawTitle(context:CanvasRenderingContext2D,w:number,h:number,text:string,place:string){
  if(!text)return;
  const size=Math.round(Math.min(w,h)*.09),max=w*.86;
  context.font='800 '+size+'px sans-serif';context.textAlign='center';context.textBaseline='middle';context.lineJoin='round';
  const lines:string[]=[''];
  for(const word of text.split(/\s+/)){
    const last=lines.at(-1)!,joined=last?last+' '+word:word;
    if(context.measureText(joined).width<=max||!last)lines[lines.length-1]=joined;else lines.push(word);
  }
  const step=size*1.15,block=step*(lines.length-1),y=place==='top'?h*.08+size/2:place==='bottom'?h*.92-size/2-block:(h-block)/2;
  context.lineWidth=size*.18;context.strokeStyle='#101019';context.fillStyle='#f8f8f5';
  lines.forEach((line,i)=>{context.strokeText(line,w/2,y+i*step,max);context.fillText(line,w/2,y+i*step,max);});
}

/** A cover picture drawn here from any moment of any drawn shot. Nothing is uploaded or sent. */
export function ThumbnailMaker({projectId,format,videoTitle}:{projectId:string;format:string;videoTitle:string}){
  const base='/projects/'+projectId+'/sequences';
  const [shots,setShots]=useState<{id:string;title:string;seconds:number}[]>([]);
  const [chosen,setChosen]=useState(''),[shot,setShot]=useState<Shot|null>(null);
  const [at,setAt]=useState(0),[title,setTitle]=useState(videoTitle.slice(0,100)),[place,setPlace]=useState('bottom');
  const [busy,setBusy]=useState(''),[error,setError]=useState('');
  const canvas=useRef<HTMLCanvasElement>(null);
  const [w,h]=sizes[format]??sizes['16:9']!;
  useEffect(()=>{
    let live=true;
    // A project without an approved drawn plan simply has no thumbnail maker.
    void request<{shots:{id:string;title:string;seconds:number;stage?:unknown}[]}>(base).then(sheet=>{if(live)setShots(sheet.shots.filter(q=>q.stage));}).catch(()=>{});
    return()=>{live=false;};
  },[base]);
  const id=chosen||shots[0]?.id||'';
  useEffect(()=>{
    if(!id)return;
    let live=true;setShot(null);
    void runLifecycle({begin:()=>{setBusy('Drawing the shot');setError('');},fail:message=>{if(live)setError(message);},end:()=>{if(live)setBusy('');}},async()=>{
      const data=await request<{shots:Shot[]}>(base+'/preview',{shotId:id,fps:30,visualOnly:true});
      if(live)setShot(data.shots[0]??null);
    },'The shot could not be drawn.');
    return()=>{live=false;};
  },[base,id]);
  const seconds=shot?.seconds??0;
  useEffect(()=>{
    const context=canvas.current?.getContext('2d');
    if(!context||!shot)return;
    try{drawStage(context,w,h,shot,Math.min(at,seconds));drawTitle(context,w,h,title.trim(),place);setError('');}
    catch(e){setError((e as Error).message);}
  },[shot,at,title,place,w,h]);
  if(!shots.length)return null;
  const download=()=>canvas.current?.toBlob(blob=>{
    if(!blob){setError('The picture could not be saved.');return;}
    const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download='WanderHub-thumbnail.png';link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  },'image/png');
  return <section className="panel form" aria-label="Thumbnail maker">
    <h2>Thumbnail maker</h2>
    <p className="muted">Pick a moment from a shot and add a title. The picture downloads at your video’s size.</p>
    <label>Shot<select value={id} onChange={e=>{setChosen(e.target.value);setAt(0);}}>{shots.map((q,i)=><option key={q.id} value={q.id}>{i+1}. {q.title}</option>)}</select></label>
    <label>Moment ({Math.min(at,seconds).toFixed(1)}s of {seconds}s)<input type="range" min={0} max={seconds} step={.1} value={at} onChange={e=>setAt(Number(e.target.value))}/></label>
    <label>Thumbnail title<input value={title} maxLength={100} onChange={e=>setTitle(e.target.value)}/></label>
    <label>Title position<select value={place} onChange={e=>setPlace(e.target.value)}><option value="top">Top</option><option value="middle">Middle</option><option value="bottom">Bottom</option></select></label>
    {busy&&<Progress label={busy}/>}
    {error&&<p className="error" role="alert">{error}</p>}
    <canvas ref={canvas} width={w} height={h} role="img" aria-label="Thumbnail preview" style={{maxWidth:'100%',maxHeight:420,alignSelf:'flex-start'}}/>
    <button type="button" className="primary" disabled={!shot||!!busy} onClick={download}><Download size={15}/> Download PNG</button>
  </section>;
}
