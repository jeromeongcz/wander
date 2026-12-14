import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {ChevronDown,ChevronRight,ChevronUp,CircleCheck,Clapperboard,Code2,Copy,Crop,Download,Eye,FileText,Images,Info,Layers,LayoutList,Palette,Settings,Timer,TriangleAlert,X} from 'lucide-react';
import {request} from './api.ts';
import {Popup} from './popup.tsx';
import {zipFiles,type ZipFile} from './zip.ts';
import {externalClipboardText} from '../shared/external-prompts/profiles.ts';
import {referenceFileName,type ShotReference} from '../shared/shot-references.ts';
import {SHOT_PROMPT_HEADINGS} from '../shared/shot-batch-prompt.ts';

export type ShotRequest={title:string;time:string;lines:string[]};
type Props={title:string;seconds:number;aspectRatio:string;style:string;prompt:string;requests:ShotRequest[];references:ShotReference[];close:()=>void};

const KIND={opening:'Shot picture',character:'Character',object:'Object',background:'Environment'} as const;
const HEADINGS=new Set<string>(SHOT_PROMPT_HEADINGS);
const media=(id:string)=>'/api/assets/'+encodeURIComponent(id);
const count=(n:number,word:string)=>`${n} ${word}${n===1?'':'s'}`;

async function pictureFile(reference:ShotReference):Promise<ZipFile>{
  const response=await fetch(media(reference.assetId??''));
  if(!response.ok)throw new Error(`${reference.name}: download failed (${response.status}).`);
  return {name:referenceFileName(reference.name,response.headers.get('content-type')),bytes:new Uint8Array(await response.arrayBuffer())};
}
function save(blob:Blob,name:string){
  const url=URL.createObjectURL(blob),anchor=document.createElement('a');
  anchor.href=url;anchor.download=name;document.body.append(anchor);anchor.click();anchor.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),60_000);
}

/** True on a phone-width screen, where the popup follows the phone layout. */
function usePhone(){
  const query='(max-width: 560px)';
  const [phone,setPhone]=useState(()=>window.matchMedia(query).matches);
  useEffect(()=>{const list=window.matchMedia(query),change=()=>setPhone(list.matches);list.addEventListener('change',change);return()=>list.removeEventListener('change',change);},[]);
  return phone;
}

export function ShotPromptDialog({title,seconds,aspectRatio,style,prompt,requests,references,close}:Props){
  const dialog=useRef<HTMLDialogElement>(null);
  const [tab,setTab]=useState<'overview'|'full'|'raw'>('overview');
  const [open,setOpen]=useState<number|null>(null);
  const phone=usePhone();
  const [refsOpen,setRefsOpen]=useState(true),[requestsOpen,setRequestsOpen]=useState(false);
  const showRefs=!phone||refsOpen;
  const [preview,setPreview]=useState<ShotReference|null>(null);
  const [status,setStatus]=useState('');
  const [busy,setBusy]=useState(false);
  // Fetched when the popup opens, so copying happens inside the click that asked for it.
  const [fetched,setPrompts]=useState<Record<string,string>>({});
  const prompts:Record<string,string>={...fetched};
  for(const item of references)if(item.prompt)prompts[item.id]=item.prompt;
  useEffect(()=>{const el=dialog.current;el?.showModal();return()=>el?.close();},[]);
  const ids=references.map(item=>item.id).join('|');
  useEffect(()=>{
    let live=true;
    for(const reference of references)if(!reference.prompt)void request<{positive:string;negative:string}>('/asset-list/'+reference.id+'/external-prompt?profile=universal')
      .then(result=>{if(live)setPrompts(old=>({...old,[reference.id]:externalClipboardText(result.positive,result.negative,'universal')}));})
      .catch(()=>{});
    return()=>{live=false;};
  },[ids]);

  const ready=references.filter(item=>item.ready);
  const written=references.filter(item=>!item.prompt&&prompts[item.id]);
  const copy=async(text:string,done:string)=>{
    try{await navigator.clipboard.writeText(text);setStatus(done);}
    catch{setStatus('The clipboard is not available here. Use Raw Text and copy it by hand.');setTab('raw');}
  };
  const download=async(items:ShotReference[],zip:boolean)=>{
    setBusy(true);setStatus('Preparing download…');
    try{
      const files:ZipFile[]=[];
      for(const item of items)files.push(await pictureFile(item));
      if(zip)save(zipFiles(files),'shot-references.zip');
      else for(const file of files)save(new Blob([file.bytes]),file.name);
      setStatus(`Downloaded ${count(files.length,'reference image')}${zip?' in one ZIP':''}.`);
    }catch(error){setStatus((error as Error).message);}
    finally{setBusy(false);}
  };
  const stat=(icon:React.ReactNode,label:string,value:string)=><div className="shot-stat">{icon}<span><small>{label}</small><strong>{value}</strong></span></div>;

  const requestList=<ol className="shot-request-list">
    {requests.map((item,index)=><li key={index}>
      <button type="button" aria-expanded={open===index} onClick={()=>setOpen(open===index?null:index)}>
        <b>{index+1}</b><span><strong>{item.title}</strong> — {item.time}</span>{open===index?<ChevronDown aria-hidden="true"/>:<ChevronRight aria-hidden="true"/>}
      </button>
      {open===index&&<div>{item.lines.map((line,at)=><p key={at}>{line}</p>)}</div>}
    </li>)}
  </ol>;
  const readyPill=<span className={'shot-ready'+(ready.length===references.length?'':' warn')}>{ready.length===references.length?<CircleCheck aria-hidden="true"/>:<TriangleAlert aria-hidden="true"/>}{ready.length} / {references.length} Ready</span>;

  return createPortal(<dialog ref={dialog} className="shot-prompt-dialog" aria-labelledby="shot-prompt-title" onCancel={event=>{event.preventDefault();if(event.target===event.currentTarget)close();}}>
    <header className="shot-prompt-head">
      <Clapperboard aria-hidden="true"/>
      <div><h2 id="shot-prompt-title">Copy Entire Shot</h2><p>{title}</p></div>
      <button type="button" className="icon" aria-label="Close" onClick={close}><X/></button>
    </header>
    <div className="shot-stats">
      {stat(<Timer aria-hidden="true"/>,'Duration',`${seconds.toFixed(2)}s`)}
      {stat(<Images aria-hidden="true"/>,'Images',String(requests.length))}
      {stat(<Crop aria-hidden="true"/>,'Aspect Ratio',aspectRatio)}
      {stat(<Palette aria-hidden="true"/>,'Style',style)}
    </div>
    <div className="shot-prompt-body">
    <div className="shot-prompt-columns">
      <section className="shot-prompt-panel" aria-label="Required references">
        {phone?<button type="button" className="shot-refs-toggle" aria-expanded={refsOpen} onClick={()=>setRefsOpen(!refsOpen)}>
            {!refsOpen&&<Layers aria-hidden="true"/>}<span>Required References ({references.length})</span>{readyPill}{!refsOpen&&<ChevronDown aria-hidden="true"/>}{refsOpen&&<ChevronUp aria-hidden="true"/>}
          </button>
          :<div className="shot-panel-head"><h3>Required References ({references.length})</h3>{readyPill}</div>}
        {showRefs&&<>
        <p className="muted">Download and attach these images to your external AI provider.</p>
        {ready.length<references.length&&<p role="alert" className="warn-text">Not approved, so left out of the prompt: {references.filter(item=>!item.ready).map(item=>item.name).join(', ')}.</p>}
        {!references.length&&<p className="muted">This shot needs no reference images.</p>}
        <ul className="shot-references">
          {references.map(item=><li key={item.id}>
            {item.assetId?<img src={media(item.assetId)} alt="" loading="lazy"/>:<span className="shot-reference-empty"><Images aria-hidden="true"/></span>}
            <div className="shot-reference-name"><strong>{item.name}</strong><small>{KIND[item.kind]}</small><span className={'shot-ready'+(item.ready?'':' warn')}>{item.ready?<CircleCheck aria-hidden="true"/>:<TriangleAlert aria-hidden="true"/>}{item.ready?'Approved':item.assetId?item.status:'No image'}</span></div>
            <div className="shot-reference-actions">
              <button type="button" disabled={!item.assetId} aria-label={'Preview '+item.name} title="Preview" onClick={()=>setPreview(item)}><Eye aria-hidden="true"/></button>
              <button type="button" disabled={!item.assetId||busy} aria-label={'Download '+item.name} title="Download" onClick={()=>void download([item],false)}><Download aria-hidden="true"/></button>
              <button type="button" disabled={!prompts[item.id]} aria-label={'Copy prompt for '+item.name} title="Copy prompt" onClick={()=>void copy(prompts[item.id]??'',`Copied the reference prompt for ${item.name}.`)}><Copy aria-hidden="true"/></button>
            </div>
          </li>)}
        </ul>
        {!!references.length&&<div className="shot-reference-all">
          <button type="button" className="primary" disabled={!ready.length||busy} onClick={()=>void download(ready,true)}><Download aria-hidden="true"/><span>Download All References<small>{count(ready.length,'image')} • ZIP</small></span></button>
          <button type="button" disabled={!written.length} onClick={()=>void copy(written.map(item=>`${item.name} (${KIND[item.kind]})\n${prompts[item.id]}`).join('\n\n'),`Copied ${count(written.length,'reference prompt')}.`)}><Copy aria-hidden="true"/><span>Copy All Reference Prompts<small>{count(written.length,'prompt')}</small></span></button>
        </div>}
        </>}
      </section>
      <section className="shot-prompt-panel" aria-label="Generation prompt">
        <div className="shot-panel-head"><h3>Generation Prompt</h3><span className="shot-requests-count">{count(requests.length,'request')}</span></div>
        <div className="shot-prompt-tabs" role="tablist">
          {([['overview','Overview',<LayoutList aria-hidden="true"/>],['full','Full Prompt',<FileText aria-hidden="true"/>],['raw','Raw Text',<Code2 aria-hidden="true"/>]] as const).map(([id,label,icon])=>
            <button key={id} type="button" role="tab" aria-selected={tab===id} onClick={()=>setTab(id)}>{icon}{label}</button>)}
        </div>
        {tab==='overview'&&phone&&<div className="shot-compact">
          <button type="button" className="shot-compact-card" onClick={()=>setTab('full')}>
            <span><strong>Entire Shot — Sequential Image Generation</strong><small>Generate the opening frame first, followed by each keyframe in chronological order. Use the opening frame as the permanent visual foundation.</small></span><ChevronRight aria-hidden="true"/>
          </button>
          <button type="button" className="shot-compact-requests" aria-expanded={requestsOpen} onClick={()=>setRequestsOpen(!requestsOpen)}>
            <Images aria-hidden="true"/><span>Image Requests ({requests.length})</span>{requestsOpen?<ChevronUp aria-hidden="true"/>:<ChevronDown aria-hidden="true"/>}
          </button>
          {requestsOpen&&requestList}
        </div>}
        {(tab==='overview'&&!phone||tab==='full'&&phone)&&<div className="shot-overview">
          <h4>Entire Shot — Sequential Image Generation</h4>
          <div className="shot-overview-block"><FileText aria-hidden="true"/><div><strong>Execution Rules</strong>
            {phone?<ul><li>Generate all requested images individually, starting with the opening frame, followed by each keyframe in chronological order.</li><li>Generate exactly one standalone image per request.</li><li>Do not combine images into a storyboard or grid.</li><li>Maintain the order and do not skip or merge requests.</li><li>If a required reference is missing, stop and ask for it.</li></ul>
              :<p>Generate all requested images individually, starting with the opening frame, followed by each keyframe in chronological order. Use the opening frame as the permanent visual foundation.</p>}</div></div>
          <div className="shot-overview-block"><Settings aria-hidden="true"/><div><strong>Global Output Requirements</strong>
            {phone?<ul><li>Aspect ratio: {aspectRatio}</li><li>Rendering style: {style}</li><li>Preserve character identities, environment, lighting and costumes.</li><li>Complete, full-frame composition.</li><li>No storyboards, panels, grids, borders, text or watermarks.</li></ul>
              :<p>Aspect ratio: {aspectRatio}. Style: {style}. Single, full-frame image per request. Preserve character identities, environment, lighting and costumes. No storyboards, panels, or text.</p>}</div></div>
          <div className="shot-overview-block"><Images aria-hidden="true"/><div><strong>Image Requests ({requests.length})</strong></div></div>
          {requestList}
          <button type="button" className="shot-view-full" onClick={()=>setTab(phone?'overview':'full')}>{phone?<>Hide full prompt<ChevronUp aria-hidden="true"/></>:<>View Full Prompt<ChevronDown aria-hidden="true"/></>}</button>
        </div>}
        {tab==='full'&&!phone&&<div className="shot-full">{prompt.split('\n').map((line,at)=>HEADINGS.has(line)?<h4 key={at}>{line}</h4>:line?<p key={at}>{line}</p>:<br key={at}/>)}</div>}
        {tab==='raw'&&<textarea className="shot-raw" readOnly aria-label="Raw prompt text" value={prompt} onFocus={event=>event.currentTarget.select()}/>}
      </section>
    </div>
    <div className="shot-how">
      <span><Info aria-hidden="true"/><strong>How it works</strong></span>
      <ol><li>Attach all required reference images to ChatGPT or Gemini.</li><li>Generate the opening frame first.</li><li>Continue with each keyframe using the opening frame as the foundation.</li><li>Download the ZIP and add it with Upload Images to This Shot.</li></ol>
    </div>
    </div>
    <footer className="shot-prompt-foot">
      <button type="button" className="shot-cancel" onClick={close}>Cancel</button>
      <p role="status">{status}</p>
      <button type="button" className="primary" onClick={()=>void copy(prompt,`Copied the prompt for ${count(requests.length,'picture')}.`)}><Copy aria-hidden="true"/>Copy Entire Prompt</button>
    </footer>
    {preview?.assetId&&<Popup title={preview.name} className="shot-reference-preview" onClose={()=>setPreview(null)}><img src={media(preview.assetId)} alt={preview.name}/></Popup>}
  </dialog>,document.body);
}
