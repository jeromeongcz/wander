import {useEffect,useRef,useState} from 'react';
import {copyArmed,copyIsArmed,copyText,dropArmedCopy} from './copy-text.ts';
import {createPortal} from 'react-dom';
import {ChevronDown,ChevronRight,ChevronUp,CircleCheck,Clapperboard,Code2,Copy,Crop,Download,Eye,FileText,Images,Info,Layers,LayoutList,Palette,Settings,Timer,TriangleAlert,X} from 'lucide-react';
import {request} from './api.ts';
import {Popup} from './popup.tsx';
import {zipFiles,type ZipFile} from './zip.ts';
import {externalClipboardText} from '../shared/external-prompts/profiles.ts';
import {referenceRequestFile,referenceType} from '../shared/reference-request.ts';
import {type ShotReference} from '../shared/shot-references.ts';
import {requestedImages,shotBatchPrompt,shotImageBlock,shotPromptTitle,SHOT_PROMPT_HEADINGS,type ShotBatchOptions,type ShotBatchState,type ShotPromptMode} from '../shared/shot-batch-prompt.ts';
import {shotFileStem,type ShotFileId} from '../shared/shot-file-names.ts';

type Props={title:string;seconds:number;aspectRatio:string;style:string;states:ShotBatchState[];options:ShotBatchOptions&{files:ShotFileId};
  /** Positions of the pictures that have no artwork yet. */
  missing:number[];openingApproved:boolean;references:ShotReference[];unlisted:string[];close:()=>void;
  /** The whole prompt is on the clipboard: the popup has done its job. */
  onCopied:(message:string)=>void;
  /** The states of a whole scene's shots rather than one shot's. */
  scene?:boolean};

const KIND={opening:'Shot picture',character:'Character',object:'Object',background:'Environment'} as const;
const HEADINGS=new Set<string>(SHOT_PROMPT_HEADINGS);
const media=(id:string)=>'/api/assets/'+encodeURIComponent(id);
const count=(n:number,word:string)=>`${n} ${word}${n===1?'':'s'}`;

async function pictureFile(reference:ShotReference):Promise<ZipFile>{
  const response=await fetch(media(reference.assetId??''));
  if(!response.ok)throw new Error(`${reference.name}: download failed (${response.status}).`);
  return {name:reference.file,bytes:new Uint8Array(await response.arrayBuffer())};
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

export function ShotPromptDialog({title,seconds,aspectRatio,style,states,options,missing,openingApproved,references,unlisted,close,onCopied,scene=false}:Props){
  const [mode,setMode]=useState<ShotPromptMode>('interactive');
  const interactive=mode==='interactive';
  const [selected,setSelected]=useState<number[]>(()=>states.map((_,index)=>index));
  const wanted=requestedImages(states,openingApproved,selected);
  const reused=(state:ShotBatchState)=>state.opening&&(state.reused??openingApproved);
  const approvedOpenings=states.filter(reused).length,openingCount=states.filter(state=>state.opening).length;
  const requests=states.map((state,index)=>({opening:state.opening,reused:reused(state),title:(state.shot?`Shot ${state.shot.number} · `:'')+(state.opening?'Opening Frame':`Keyframe ${(state.number??index+1)-1}`),time:`${state.at.toFixed(2)}s`,
    lines:shotImageBlock(state,index,`${shotFileStem(options.files)}-img-${index+1}.png`).slice(1),wanted:wanted.includes(index)}));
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
  const [details,setDetails]=useState<Record<string,{aspectRatio?:string;authored?:boolean;failed?:boolean}>>({});
  const prompts:Record<string,string>={...fetched};
  for(const item of references)if(item.prompt)prompts[item.id]=item.prompt;
  const [quiet,setQuiet]=useState(copyIsArmed);
  useEffect(()=>{const el=dialog.current;return()=>el?.close();},[]);
  useEffect(()=>{if(!quiet&&dialog.current&&!dialog.current.open)dialog.current.showModal();},[quiet]);
  const ids=references.map(item=>item.id).join('|');
  useEffect(()=>{
    let live=true;
    for(const reference of references)if(!reference.prompt)void request<{positive:string;negative:string;aspectRatio?:string;authored?:boolean}>('/asset-list/'+reference.id+'/external-prompt?profile=universal')
      .then(result=>{if(!live)return;
        setPrompts(old=>({...old,[reference.id]:externalClipboardText(result.positive,result.negative,'universal')}));
        setDetails(old=>({...old,[reference.id]:{aspectRatio:result.aspectRatio,authored:result.authored}}));})
      .catch(()=>{if(live)setDetails(old=>({...old,[reference.id]:{failed:true}}));});
    return()=>{live=false;};
  },[ids]);

  const ready=references.filter(item=>item.ready);
  // The queue: references to make, approved ones that cannot be attached, and what the project never wrote.
  const toMake=references.filter(item=>item.need==='generate');
  const unavailable=references.filter(item=>item.need==='request');
  const usable=(item:ShotReference)=>!!prompts[item.id]&&details[item.id]?.authored!==false&&!details[item.id]?.failed;
  const loading=interactive&&toMake.some(item=>!prompts[item.id]&&!details[item.id]?.failed);
  const unknown=[
    ...toMake.flatMap(item=>details[item.id]?.failed?[`${item.name}: its reference prompt could not be loaded`]:details[item.id]?.authored===false?[`${item.name}: no authored reference description`]:[]),
    ...unlisted.map(name=>`${name}: no reference entry in the project`),
  ];
  const missingReferences=toMake.filter(usable).map(item=>{const reference={id:item.id,name:item.name,type:referenceType({kind:item.kind})};
    return {...reference,file:referenceRequestFile(options.files.projectId,reference),prompt:prompts[item.id]!,aspectRatio:details[item.id]?.aspectRatio};});
  // Only approved pictures are named as attachments; a background is the shot's environment.
  const attached=references.filter(item=>item.ready).map(item=>({file:item.file,name:item.name.replace(/ · Opening Frame$/,''),kind:item.kind==='background'?'environment':item.kind}));
  const prompt=loading?'':shotBatchPrompt(states,{...options,scope:scene?'scene':'shot',references:attached,openingApproved,mode,selected,missingReferences,missingInformation:unknown,
    unavailableReferences:unavailable.map(item=>({name:item.name,kind:KIND[item.kind].toLowerCase()}))});
  const making=interactive?missingReferences.length:0;
  const total=wanted.length+making;
  const keyframes=wanted.filter(index=>!states[index]?.opening).length;
  const written=references.filter(item=>!item.prompt&&prompts[item.id]);
  useEffect(()=>dropArmedCopy,[]);
  useEffect(()=>{
    if(!prompt)return;
    void copyArmed(prompt)?.then(copied=>{
      if(copied){close();return;}
      setQuiet(false);setStatus('Tap Copy Entire Prompt to copy it.');
    });
  },[prompt]);
  const copy=async(text:string,done:string)=>{
    try{await copyText(text);setStatus(done);}
    catch{setStatus('The clipboard is not available here. Use Raw Text and copy it by hand.');setTab('raw');}
  };
  // Only the whole prompt closes the popup; single references are copied one after another.
  const copyEntire=async()=>{
    try{await copyText(prompt);}
    catch{setStatus('The clipboard is not available here. Use Raw Text and copy it by hand.');setTab('raw');return;}
    onCopied(`Copied the ${interactive?'interactive':'batch'} prompt for ${count(total,'picture')}.`);close();
  };
  const download=async(items:ShotReference[],zip:boolean)=>{
    setBusy(true);setStatus('Preparing download…');
    try{
      const files:ZipFile[]=[];
      for(const item of items)files.push(await pictureFile(item));
      if(zip)save(zipFiles(files),scene?'scene-references.zip':'shot-references.zip');
      else for(const file of files)save(new Blob([file.bytes]),file.name);
      setStatus(`Downloaded ${count(files.length,'reference image')}${zip?' in one ZIP':''}.`);
    }catch(error){setStatus((error as Error).message);}
    finally{setBusy(false);}
  };
  const stat=(icon:React.ReactNode,label:string,value:string)=><div className="shot-stat">{icon}<span><small>{label}</small><strong>{value}</strong></span></div>;

  const requestList=<>
    {interactive&&toMake.length>0&&<ul className="shot-reference-queue" aria-label="References generated first">
      {toMake.map((item,index)=><li key={item.id}><b>R{index+1}</b><span><strong>{item.name}</strong> — {KIND[item.kind].toLowerCase()} reference{usable(item)?'':details[item.id]?.authored===false?', no authored description':''}</span></li>)}
    </ul>}
    <div className="shot-scope">
      <button type="button" onClick={()=>setSelected(states.map((_,index)=>index))}>All</button>
      <button type="button" disabled={!missing.length} onClick={()=>setSelected(missing)}>Missing only ({missing.length})</button>
    </div>
    <ol className="shot-request-list">
      {requests.map((item,index)=><li key={index} className={item.wanted?undefined:'skipped'}>
        {/* The opening frame is decided by its approval, not by choice. */}
        <input type="checkbox" aria-label={`Request image ${index+1}`} checked={item.wanted} disabled={item.opening}
          onChange={event=>setSelected(old=>event.target.checked?[...old,index]:old.filter(other=>other!==index))}/>
        <button type="button" aria-expanded={open===index} onClick={()=>setOpen(open===index?null:index)}>
          <b>{index+1}</b><span><strong>{item.title}</strong> — {item.time}{item.reused?' · reused':''}</span>{open===index?<ChevronDown aria-hidden="true"/>:<ChevronRight aria-hidden="true"/>}
        </button>
        {open===index&&<div>{item.lines.map((line,at)=><p key={at}>{line}</p>)}</div>}
      </li>)}
    </ol>
  </>;
  const readyPill=<span className={'shot-ready'+(ready.length===references.length?'':' warn')}>{ready.length===references.length?<CircleCheck aria-hidden="true"/>:<TriangleAlert aria-hidden="true"/>}{ready.length} / {references.length} Ready</span>;

  return createPortal(<dialog ref={dialog} style={quiet?{display:'none'}:undefined} className="shot-prompt-dialog" aria-labelledby="shot-prompt-title" onCancel={event=>{event.preventDefault();if(event.target===event.currentTarget)close();}}>
    <header className="shot-prompt-head">
      <Clapperboard aria-hidden="true"/>
      <div><h2 id="shot-prompt-title">{scene?'Copy Entire Scene':'Copy Entire Shot'}</h2><p>{title}</p></div>
      <button type="button" className="icon" aria-label="Close" onClick={close}><X/></button>
    </header>
    <div className="shot-prompt-body">
    <div className="shot-stats">
      {stat(<Timer aria-hidden="true"/>,'Duration',`${seconds.toFixed(2)}s`)}
      {stat(<Images aria-hidden="true"/>,'References',`${ready.filter(item=>item.kind!=='opening').length} approved · ${toMake.length+unlisted.length} missing`)}
      {stat(<Images aria-hidden="true"/>,'Keyframes',String(keyframes))}
      {stat(<Images aria-hidden="true"/>,'To generate',loading?'…':String(total))}
      {stat(<Clapperboard aria-hidden="true"/>,scene?'Opening frames':'Opening frame',scene?`${approvedOpenings} of ${openingCount} approved`:openingApproved?'Approved, reused':'Will be generated')}
      {stat(<Crop aria-hidden="true"/>,'Aspect Ratio',aspectRatio)}
      {stat(<Palette aria-hidden="true"/>,'Style',style)}
    </div>
    <div className="shot-prompt-columns">
      <section className="shot-prompt-panel" aria-label="Required references">
        {phone?<button type="button" className="shot-refs-toggle" aria-expanded={refsOpen} onClick={()=>setRefsOpen(!refsOpen)}>
            {!refsOpen&&<Layers aria-hidden="true"/>}<span>Required References ({references.length})</span>{readyPill}{!refsOpen&&<ChevronDown aria-hidden="true"/>}{refsOpen&&<ChevronUp aria-hidden="true"/>}
          </button>
          :<div className="shot-panel-head"><h3>Required References ({references.length})</h3>{readyPill}</div>}
        {showRefs&&<>
        {ready.length===references.length&&<p className="muted">Download and attach these images to your external AI provider.</p>}
        {interactive&&toMake.length>0&&<p className="warn-text">Generated first: {toMake.map(item=>item.name).join(', ')}.</p>}
        {!interactive&&toMake.length>0&&<p role="alert" className="warn-text">Not approved, so left out of the prompt: {toMake.map(item=>item.name).join(', ')}. Interactive Sequential generates them.</p>}
        {unavailable.length>0&&<p role="alert" className="warn-text">Approved but not downloadable: {unavailable.map(item=>item.name).join(', ')}. Attach it yourself; it is not regenerated.</p>}
        {unknown.length>0&&<p role="alert" className="warn-text">Missing information. {unknown.join('; ')}.</p>}
        {(scene?references.some(item=>item.kind==='opening'&&!item.ready):!openingApproved&&references.some(item=>item.kind==='opening'))&&<p className="muted">{scene?'Unapproved opening frames are generated again, not attached.':'The unapproved opening frame is generated again, not attached.'}</p>}
        {!references.length&&<p className="muted">This shot needs no reference images.</p>}
        <ul className="shot-references">
          {references.map(item=><li key={item.id}>
            {item.assetId?<img src={media(item.assetId)} alt="" loading="lazy"/>:<span className="shot-reference-empty"><Images aria-hidden="true"/></span>}
            <div className="shot-reference-name"><strong>{item.name}</strong><small>{KIND[item.kind]}</small><span className={'shot-ready'+(item.ready?'':' warn')}>{item.ready?<CircleCheck aria-hidden="true"/>:<TriangleAlert aria-hidden="true"/>}{item.ready?'Approved':item.need==='generate'||item.assetId?item.status:'No image'}</span></div>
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
        <div className="shot-panel-head"><h3>Generation Prompt</h3><span className="shot-requests-count">{count(total,'request')}</span></div>
        <div className="shot-mode" role="radiogroup" aria-label="Generation mode">
          {([['interactive','Interactive Sequential'],['batch','Automatic Batch']] as const).map(([id,label])=>
            <label key={id}><input type="radio" name="shot-mode" checked={mode===id} onChange={()=>setMode(id)}/>{label}</label>)}
        </div>
        <div className="shot-prompt-tabs" role="tablist">
          {([['overview','Overview',<LayoutList aria-hidden="true"/>],['full','Full Prompt',<FileText aria-hidden="true"/>],['raw','Raw Text',<Code2 aria-hidden="true"/>]] as const).map(([id,label,icon])=>
            <button key={id} type="button" role="tab" aria-selected={tab===id} onClick={()=>setTab(id)}>{icon}{label}</button>)}
        </div>
        {tab==='overview'&&phone&&<div className="shot-compact">
          <button type="button" className="shot-compact-card" onClick={()=>setTab('full')}>
            <span><strong>{shotPromptTitle(interactive,scene)}</strong><small>{interactive?'One image at a time. It waits for your reply before making the next one.':'All requested images in one run, then a ZIP.'}</small></span><ChevronRight aria-hidden="true"/>
          </button>
          <button type="button" className="shot-compact-requests" aria-expanded={requestsOpen} onClick={()=>setRequestsOpen(!requestsOpen)}>
            <Images aria-hidden="true"/><span>Image Requests ({wanted.length})</span>{requestsOpen?<ChevronUp aria-hidden="true"/>:<ChevronDown aria-hidden="true"/>}
          </button>
          {requestsOpen&&requestList}
        </div>}
        {(tab==='overview'&&!phone||tab==='full'&&phone)&&<div className="shot-overview">
          <h4>{shotPromptTitle(interactive,scene)}</h4>
          <div className="shot-overview-block"><FileText aria-hidden="true"/><div><strong>Generation Rules</strong>
            <p>{interactive?'One image at a time, waiting for your reply. NEXT or 👍 accepts and continues, RETRY redoes it, CORRECT: changes it, EXPORT makes the ZIP.':'All requested images in one run, in chronological order, then packaged as a ZIP.'}</p></div></div>
          <div className="shot-overview-block"><Settings aria-hidden="true"/><div><strong>Global Output Requirements</strong>
            <p>Aspect ratio: {aspectRatio}. Style: {style}. One standalone, full-frame picture per request. No storyboards, grids, borders or text.</p></div></div>
          <div className="shot-overview-block"><Images aria-hidden="true"/><div><strong>Image Requests ({wanted.length})</strong></div></div>
          {requestList}
          <button type="button" className="shot-view-full" onClick={()=>setTab(phone?'overview':'full')}>{phone?<>Hide full prompt<ChevronUp aria-hidden="true"/></>:<>View Full Prompt<ChevronDown aria-hidden="true"/></>}</button>
        </div>}
        {tab==='full'&&!phone&&<div className="shot-full">{prompt.split('\n').map((line,at)=>HEADINGS.has(line)||at===0?<h4 key={at}>{line}</h4>:line?<p key={at}>{line}</p>:<br key={at}/>)}</div>}
        {tab==='raw'&&<textarea className="shot-raw" readOnly aria-label="Raw prompt text" value={prompt} onFocus={event=>event.currentTarget.select()}/>}
      </section>
    </div>
    <div className="shot-how">
      <span><Info aria-hidden="true"/><strong>How it works</strong></span>
      <ol><li>Attach references, paste the prompt.</li><li>{interactive?'Reply NEXT 👍, RETRY or CORRECT:.':'Let it make every image.'}</li><li>{making?'Download both ZIPs.':'Download the ZIP.'}</li><li>{scene?'Upload Scene Artwork.':'Upload Images to This Shot.'}</li></ol>
    </div>
    </div>
    <footer className="shot-prompt-foot">
      <button type="button" className="shot-cancel" onClick={close}>Cancel</button>
      <p role="status">{status}</p>
      <button type="button" className="primary" disabled={!prompt} onClick={()=>void copyEntire()}><Copy aria-hidden="true"/>Copy Entire Prompt</button>
    </footer>
    {preview?.assetId&&<Popup title={preview.name} className="shot-reference-preview" onClose={()=>setPreview(null)}><img src={media(preview.assetId)} alt={preview.name}/></Popup>}
  </dialog>,document.body);
}
