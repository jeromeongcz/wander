import {useEffect,useMemo,useRef,useState} from 'react';
import {Check,ChevronDown,Download,Image as ImageIcon} from 'lucide-react';
import {request} from './api.ts';
import {Progress} from './progress.tsx';
import {AiMark} from './ai-confirm.tsx';
import {drawStage} from '../shared/stick/draw.ts';
import {drawThumb,tooDark} from './thumbnail-draw.ts';
import {THUMB_TEXT,spokenHooks,suggestThumbs,thumbChoice,thumbColors,thumbFeelings,thumbLayouts,thumbMark,thumbMoments,thumbSize,type Moment,type ThumbChoice,type ThumbLayout,type ThumbShot} from '../shared/thumbnail.ts';
import {facesOnScreen} from '../shared/stick/faces.mjs';
import type {KitEditor} from './publish-kit.ts';
import type {PostWords} from './post-words.tsx';
import './thumbnail-maker.css';

const canvasOf=(w:number,h:number)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
const rest=()=>new Promise<void>(done=>setTimeout(done));
export type ThumbState='none'|'ready'|'old';

/** One suggestion, drawn small. The pictures are drawn one after another so the page stays usable. */
function Suggestion({shot,choice,format,chosen,index,onPick}:{shot:ThumbShot;choice:ThumbChoice;format:string;chosen:boolean;index:number;onPick:()=>void}){
  const ref=useRef<HTMLCanvasElement>(null),[w,h]=thumbSize(format),small=400/Math.max(w,h);
  useEffect(()=>{const timer=setTimeout(()=>{try{if(ref.current)drawThumb(ref.current,shot,choice,format);}catch{/* The large picture reports the reason. */}},30+index*40);return()=>clearTimeout(timer);},[shot,choice,format,index]);
  return <button type="button" className="thumb-tile" aria-pressed={chosen} aria-label={'Suggestion '+(index+1)+': '+thumbLayouts[choice.layout]} onClick={onPick}>
    <canvas ref={ref} width={Math.round(w*small)} height={Math.round(h*small)} aria-hidden="true"/><small>{chosen&&<Check size={13} aria-hidden="true"/>}{thumbLayouts[choice.layout]}</small></button>;
}

/** The picture people see before the video plays. Drawn here from the project's own shots. */
export function ThumbnailMaker({projectId,format,title,names,editor,words,disabled,onState}:{projectId:string;format:string;title:string;names:Record<string,string>;editor:KitEditor;words:PostWords;disabled:boolean;onState:(state:ThumbState|null)=>void}){
  const saved=editor.kit.thumbnail??null,[shots,setShots]=useState<ThumbShot[]|null>(null),[moments,setMoments]=useState<Moment[]>([]),[local,setLocal]=useState<ThumbChoice|null>(null);
  const [busy,setBusy]=useState('Reading the shots'),[error,setError]=useState(''),[note,setNote]=useState(''),[warnings,setWarnings]=useState<string[]>([]);
  const canvas=useRef<HTMLCanvasElement>(null),phone=useRef<HTMLCanvasElement>(null),[w,h]=thumbSize(format),live=useRef(true);
  useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
  useEffect(()=>{
    let on=true;
    void (async()=>{
      try{
        const [data,teaser]=await Promise.all([request<{shots:ThumbShot[]}>('/projects/'+projectId+'/sequences/preview',{all:true,fps:30,visualOnly:true}),request<{shotId:string|null}>('/projects/'+projectId+'/teaser').catch(()=>({shotId:null}))]);
        const drawn=data.shots.filter(q=>q.stick);if(!on)return;setBusy('Looking for good moments');await rest();
        const found:Moment[]=[];
        for(const m of thumbMoments(drawn,format,teaser.shotId)){
          if(!on)return;if(found.length===8)break;
          // A picture that is nearly black says nothing in a list of videos.
          const look=canvasOf(Math.round(w/15),Math.round(h/15)),shot=drawn.find(q=>q.id===m.shotId)!;drawStage(look.getContext('2d')!,look.width,look.height,shot,m.at);if(!tooDark(look))found.push(m);await rest();
        }
        if(on){setMoments(found);setShots(drawn);}
      }catch(e){if(on)setError(e instanceof Error?e.message:'The shots could not be drawn.');}
      finally{if(on)setBusy('');}
    })();
    return()=>{on=false;};
  },[projectId,format]);
  const hooks=useMemo(()=>words.hooks??spokenHooks(shots??[]),[words.hooks,shots]);
  const suggestions=useMemo(()=>suggestThumbs(moments,hooks.length?hooks:[title],title),[moments,hooks,title]);
  const choice=saved?.choice??local??suggestions[0]??null,shot=shots?.find(q=>q.id===choice?.shotId);
  const mark=useMemo(()=>shot&&choice?thumbMark(shot,choice):null,[shot,choice]);
  const state:ThumbState|null=!shots?null:!saved?.drawn?'none':saved.drawn===mark?'ready':'old';
  useEffect(()=>{onState(state);},[state]);
  useEffect(()=>{
    if(!canvas.current||!shot||!choice)return;
    // One drawing after the last change, not one for every step of a slider.
    const timer=requestAnimationFrame(()=>{
      try{
        setWarnings(drawThumb(canvas.current!,shot,choice,format));setError('');
        const p=phone.current?.getContext('2d');if(p){p.imageSmoothingQuality='high';p.drawImage(canvas.current!,0,0,p.canvas.width,p.canvas.height);}
      }catch(e){setError(e instanceof Error?e.message:'The thumbnail could not be drawn.');}
    });
    return()=>cancelAnimationFrame(timer);
  },[shot,choice,format]);
  if(shots&&!shots.length)return null;
  const pick=(next:ThumbChoice)=>{setNote('');setLocal(next);editor.patch({thumbnail:{choice:next,drawn:saved?.drawn??null,stamp:saved?.stamp??0}});};
  const change=(v:Partial<ThumbChoice>)=>{if(choice)pick({...choice,...v});};
  const full=async()=>{
    const c=canvasOf(w,h);drawThumb(c,shot!,choice!,format);
    const blob=await new Promise<Blob|null>(done=>c.toBlob(done,'image/png'));if(!blob)throw new Error('The picture could not be made.');return blob;
  };
  const use=async()=>{
    if(!choice||!mark)return;setBusy('Saving the thumbnail');setError('');
    try{
      const r=await request<{stamp:number}>('/projects/'+projectId+'/publish/thumbnail',await full());
      editor.patch({thumbnail:{choice,drawn:mark,stamp:r.stamp}});if(live.current)setNote('This picture goes with your post.');
    }catch(e){if(live.current)setError(e instanceof Error?e.message:'The thumbnail could not be saved.');}
    finally{if(live.current)setBusy('');}
  };
  const download=async()=>{
    try{
      const link=document.createElement('a');link.href=URL.createObjectURL(await full());link.download='WanderHub-thumbnail.png';link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),1000);
    }catch(e){setError(e instanceof Error?e.message:'The picture could not be saved.');}
  };
  const people=shot&&choice?facesOnScreen(shot.stick,shot.seconds,Math.min(choice.at,shot.seconds),w,h,shot.camera).map(f=>f.id):[];
  const parts=choice?.text.trim().split(/\s+/).filter(Boolean)??[],off=disabled||!!busy;
  return <section className="panel form publish-card thumb-maker" id="publish-thumb" tabIndex={-1} aria-label="Thumbnail" data-tall={format==='9:16'||undefined}>
    <header className="publish-card-head"><span className="shots-head-icon" aria-hidden="true"><ImageIcon size={18}/></span><div><h2>Thumbnail</h2></div>
      {state==='ready'&&<small role="status" className="muted"><Check size={13} aria-hidden="true"/> Used for this post</small>}{state==='old'&&<small role="status" className="error">Out of date</small>}</header>
    {!shots&&!error&&<Progress label={busy}/>}
    {choice&&shot&&<>
      <div className="thumb-look"><canvas ref={canvas} width={w/2} height={h/2} role="img" aria-label="Thumbnail preview"/>
        <figure><canvas ref={phone} width={format==='16:9'?336:220} height={Math.round((format==='16:9'?336:220)*h/w)} aria-hidden="true"/><figcaption>On a phone</figcaption></figure></div>
      {!!warnings.length&&<ul className="thumb-warnings" role="status">{warnings.map(x=><li key={x}>{x}</li>)}</ul>}
      {state==='old'&&<p className="message">The saved picture is different from this one. Use it again to update your post.</p>}
      <div className="inline thumb-actions"><button type="button" className={state==='ready'?'':'primary'} disabled={off||state==='ready'} onClick={()=>void use()}><Check size={16}/> Use for this post</button>
        <button type="button" disabled={!!busy} onClick={()=>void download()}><Download size={15}/> Download</button></div>
      {busy&&<Progress label={busy}/>}
    </>}
    {!!suggestions.length&&<><h3>Suggestions</h3><div className="thumb-tiles">{suggestions.map((s,i)=>{const from=shots!.find(q=>q.id===s.shotId)!;return <Suggestion key={i} index={i} shot={from} choice={s} format={format} chosen={!!choice&&JSON.stringify(thumbChoice(s))===JSON.stringify(thumbChoice(choice))} onPick={()=>{if(!off)pick(s);}}/>;})}</div></>}
    {choice&&shots&&!shot&&<p className="message">The shot of this thumbnail is no longer in the video. Pick another one.</p>}
    {choice&&shots&&<fieldset className="form" disabled={disabled}>
      <label><span>Large words <small className="muted">{choice.text.length}/{THUMB_TEXT}</small></span><input value={choice.text} maxLength={THUMB_TEXT} placeholder="2 to 5 words work best" onChange={e=>change({text:e.target.value,highlight:-1})}/></label>
      {!!hooks.length&&<div className="thumb-hooks" role="group" aria-label="Suggested words">{hooks.map(x=><button key={x} type="button" aria-pressed={x===choice.text} onClick={()=>change({text:x,highlight:-1})}>{x}</button>)}</div>}
      <div className="inline"><button type="button" disabled={!!words.running||words.sending} onClick={()=>words.ask({kind:'hooks'})}><AiMark/> Suggest words with AI</button></div>
      {words.running==='hooks'&&<Progress label={words.stage??'Asking the AI'}/>}
      {words.problem('hooks')&&<p role="alert" className="error">{words.problem('hooks')}</p>}
      <div className="thumb-fields">
        <label>Layout<select value={choice.layout} onChange={e=>change({layout:e.target.value as ThumbLayout,zoom:1,x:0,y:0})}>{Object.entries(thumbLayouts).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
        <label>Expression<select value={choice.feeling} onChange={e=>change({feeling:e.target.value as ThumbChoice['feeling']})}>{Object.entries(thumbFeelings).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
      </div>
      <details className="thumb-more"><summary>Adjust the picture <ChevronDown size={17} aria-hidden="true"/></summary>
        <div className="thumb-fields">
          <label>Shot<select value={shot?choice.shotId:''} onChange={e=>{const q=shots.find(x=>x.id===e.target.value)!,m=moments.find(x=>x.shotId===q.id);change({shotId:q.id,at:m?.at??Math.round(q.seconds*5)/10,focus:m?.focus??(q.stick.stage as {actors?:{id:string}[]}).actors?.[0]?.id??''});}}>
            {!shot&&<option value="">Choose a shot</option>}{shots.map((q,i)=><option key={q.id} value={q.id}>{i+1}. {q.title}</option>)}</select></label>
          {people.length>1&&<label>Who<select value={choice.focus} onChange={e=>change({focus:e.target.value})}>{!people.includes(choice.focus)&&<option value={choice.focus}>Choose</option>}{people.map((id,i)=><option key={id} value={id}>{names[id]??'Person '+(i+1)}</option>)}</select></label>}
          <label className="thumb-wide">Moment {shot&&'('+Math.min(choice.at,shot.seconds).toFixed(1)+'s of '+shot.seconds+'s)'}<input type="range" min={0} max={shot?.seconds??1} step={.1} value={choice.at} onChange={e=>change({at:Number(e.target.value)})}/></label>
          <label>Closer or farther<input type="range" min={.5} max={2} step={.05} value={choice.zoom} onChange={e=>change({zoom:Number(e.target.value)})}/></label>
          <label>Left or right<input type="range" min={-.5} max={.5} step={.01} value={choice.x} onChange={e=>change({x:Number(e.target.value)})}/></label>
          <label>Up or down<input type="range" min={-.5} max={.5} step={.01} value={choice.y} onChange={e=>change({y:Number(e.target.value)})}/></label>
          <label>Words at the<select value={choice.place} onChange={e=>change({place:e.target.value as 'start'|'end'})}>{(format==='16:9'&&['poster','face'].includes(choice.layout)?['Left','Right']:['Top','Bottom']).map((x,i)=><option key={x} value={i?'end':'start'}>{x}</option>)}</select></label>
          <label>Word colour<select value={choice.color} onChange={e=>change({color:e.target.value as ThumbChoice['color']})}>{Object.entries(thumbColors).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
          <label>Highlighted word<select value={choice.highlight} onChange={e=>change({highlight:Number(e.target.value)})}><option value={-1}>None</option>{parts.map((x,i)=><option key={i} value={i}>{x}</option>)}</select></label>
          {choice.layout!=='title'&&<label className="thumb-wide">Small title<input value={choice.subtitle} maxLength={THUMB_TEXT} onChange={e=>change({subtitle:e.target.value})}/></label>}
          <label className="checkline"><input type="checkbox" checked={choice.pop} onChange={e=>change({pop:e.target.checked})}/> Warm light and dark edges</label>
        </div></details>
    </fieldset>}
    {error&&<p className="error" role="alert">{error}</p>}
    {note&&<p role="status">{note}</p>}
  </section>;
}
