import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {CircleCheck,Copy,Crop,Download,Eye,FileText,Images,Palette,Settings} from 'lucide-react';
import {PromptHeader,PromptStat,PromptColumns,PromptTabs,PromptHow,PromptFooter,type PromptTab} from './prompt-dialog-layout.tsx';
import {COPIED,copyArmed,copyText,dropArmedCopy} from './copy-text.ts';
import {request} from './api.ts';
import {Progress} from './progress.tsx';
import {zipFiles} from './zip.ts';
import {externalClipboardText} from '../shared/external-prompts/profiles.ts';
import {referenceFileName} from '../shared/shot-references.ts';
import {referenceRequestFile,referenceSetPrompt,referenceType,type ReferenceRequest,type ReferenceType} from '../shared/reference-request.ts';
import {projectSuffix} from '../shared/shot-file-names.ts';
import type {ImageGenRequirement} from '../shared/model.ts';

/** 'counted' is exactly the references named in `ids`: what the button that opened the dialog counted. */
export type ReferencePromptScope={mode:'all'|'missing'|'counted';group:'all'|ReferenceType;id?:string;ids?:string[]};
type Props={project:{id:string;title:string;format?:string};rows:ImageGenRequirement[];renderingStyle?:string;artisticDirection?:string;scope:ReferencePromptScope;close:()=>void};
type Fetched={prompt:string;aspectRatio?:string;authored?:boolean;failed?:boolean};

const GROUPS=[['all','All types'],['environment','Environments'],['character','Characters'],['object','Objects'],['face','Faces']] as const;
/** References that own their picture; an identity shared with another has nothing of its own to make. */
export const ownReferences=(rows:readonly ImageGenRequirement[])=>rows.filter(row=>!row.identity_source);
export const missingApproval=(row:ImageGenRequirement)=>row.referenceStatus!=='approved';
/** Where an uploaded picture can go: one target per reference that owns its picture. */
export const referenceTargets=(rows:readonly ImageGenRequirement[])=>ownReferences(rows).map(row=>{const type=referenceType(row);
  return {key:'ref:'+row.id,label:`${type[0]!.toUpperCase()+type.slice(1)} · ${row.name}`,keep:true,approved:row.referenceStatus==='approved',reference:{id:row.id,type,name:row.name}};});

/** Copy a generation prompt for all, the missing, one group or one reference, and collect the approved pictures to attach with it. */
export function ReferencePromptDialog({project,rows,renderingStyle,artisticDirection,scope,close}:Props){
  const [mode,setMode]=useState(scope.mode),[group,setGroup]=useState(scope.group);
  const [fetched,setFetched]=useState<Record<string,Fetched>>({});
  const [status,setStatus]=useState('');
  const [tab,setTab]=useState<PromptTab>('full');
  const [downloading,setDownloading]=useState(false);
  const dialog=useRef<HTMLDialogElement>(null),rawField=useRef<HTMLTextAreaElement>(null);
  useEffect(()=>{const el=dialog.current;if(el&&!el.open)el.showModal();return()=>el?.close();},[]);
  const own=ownReferences(rows);
  const single=scope.id?own.find(row=>row.id===scope.id):undefined;
  const chosen=single?[single]:own.filter(row=>(group==='all'||referenceType(row)===group)&&(mode==='counted'?!!scope.ids?.includes(row.id):mode==='all'||missingApproval(row)));
  // A face is made from its character, so it comes after everything else.
  chosen.sort((a,b)=>Number(!!a.face_of)-Number(!!b.face_of));
  const approvedRows=own.filter(row=>!missingApproval(row)&&!!row.chosen_asset_id&&!chosen.includes(row));
  const fetchRows=[...chosen,...approvedRows];
  const ids=fetchRows.map(row=>row.id).join('|');
  useEffect(()=>{
    let live=true;
    for(const row of fetchRows)if(!fetched[row.id])void request<{positive:string;negative:string;aspectRatio?:string;authored?:boolean}>('/asset-list/'+row.id+'/external-prompt?profile=universal')
      .then(result=>{if(live)setFetched(old=>({...old,[row.id]:{prompt:externalClipboardText(result.positive,result.negative,'universal'),aspectRatio:result.aspectRatio,authored:result.authored}}));})
      .catch(()=>{if(live)setFetched(old=>({...old,[row.id]:{prompt:'',failed:true}}));});
    return()=>{live=false;};
  },[ids]);

  const loading=chosen.some(row=>!fetched[row.id]);
  const usable=(row:ImageGenRequirement)=>!!fetched[row.id]?.prompt&&fetched[row.id]?.authored!==false;
  const skipped=chosen.filter(row=>fetched[row.id]&&!usable(row)).map(row=>`${row.name}: ${fetched[row.id]?.failed?'its prompt could not be loaded':'no authored reference description'}`);
  const file=(row:ImageGenRequirement)=>referenceRequestFile(project.id,{id:row.id,name:row.name,type:referenceType(row)});
  // Approved pictures that are not being remade are offered as consistency attachments, each under its own filename.
  const used=new Set<string>();
  const approved=approvedRows.map(row=>{
    const base=referenceFileName(row.name,(row as {chosenMime?:string|null}).chosenMime);
    let name=base;for(let n=2;used.has(name.toLowerCase());n++)name=base.replace(/(\.[^.]+)$/,`-${n}$1`);
    used.add(name.toLowerCase());
    return {row,name,type:referenceType(row)};
  });
  const requests:ReferenceRequest[]=chosen.filter(usable).map(row=>{
    const body=row.face_of?own.find(other=>other.id===row.face_of):undefined;
    const after=body?chosen.filter(usable).findIndex(other=>other.id===body.id):-1;
    return {id:row.id,name:row.name,type:referenceType(row),file:file(row),prompt:fetched[row.id]!.prompt,aspectRatio:fetched[row.id]!.aspectRatio,
      dependencies:body?after>=0?`Generate after REFERENCE ${after+1} and match that accepted picture of ${body.name}.`:`Match the approved picture of ${body.name}.`:undefined};
  });
  const prompt=loading?'':referenceSetPrompt(requests,{projectId:project.id,projectName:project.title,aspectRatio:project.format,renderingStyle,artisticDirection,
    approved:approved.map(item=>({file:item.name,name:item.row.name,type:item.type}))});

  useEffect(()=>dropArmedCopy,[]);
  const requested=requests.length;
  useEffect(()=>{
    if(loading)return;
    if(!requested){dropArmedCopy();return;}
    void copyArmed(prompt)?.then(copied=>setStatus(copied?COPIED:'Tap Copy prompt to copy it.'));
  },[loading,requested,prompt]);
  async function copy(){
    try{await copyText(prompt);setStatus(`Copied the prompt for ${requests.length} ${requests.length===1?'reference':'references'}.`);}
    catch{setTab('raw');setStatus('The clipboard is not available here. Select the raw text and copy it by hand.');}
  }
  async function copyReference(text:string,label:string){
    try{await copyText(text);setStatus(label+' copied.');}
    catch{setStatus('Clipboard unavailable. Open the individual reference prompt to copy it manually.');}
  }
  const copyable=approved.filter(item=>usable(item.row));
  async function download(){
    if(downloading)return;
    setDownloading(true);setStatus('Preparing download…');
    try{
      const files=await Promise.all(approved.map(async item=>{
        const response=await fetch('/api/assets/'+encodeURIComponent(item.row.chosen_asset_id!),{headers:{'X-Wanderer':'1'}});
        if(!response.ok)throw new Error(item.row.name+' could not be downloaded.');
        return {name:item.name,bytes:new Uint8Array(await response.arrayBuffer())};
      }));
      const url=URL.createObjectURL(new Blob([zipFiles(files)],{type:'application/zip'})),link=document.createElement('a');
      link.href=url;link.download=projectSuffix(project.id)+'-approved-references.zip';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
      setStatus(`Downloaded ${files.length} approved ${files.length===1?'reference':'references'}.`);
    }catch(e){setStatus((e as Error).message);}
    finally{setDownloading(false);}
  }

  const title=single?'Reference prompt · '+single.name:'Reference prompt';
  const media=(id:string)=>'/api/assets/'+encodeURIComponent(id);
  return createPortal(<dialog ref={dialog} className="shot-prompt-dialog unified-prompt-dialog unified-reference-dialog" aria-label={title} onCancel={event=>{event.preventDefault();if(event.target===event.currentTarget)close();}}>
    <PromptHeader title={single?'Copy Reference Prompt':'Copy Reference Prompts'} subtitle={single?single.name:project.title} close={close}/>
    <div className="shot-prompt-body">
      <div className="shot-stats">
        <PromptStat icon={<Images aria-hidden="true"/>} label="References" value={String(approved.length)+' ready'}/>
        <PromptStat icon={<Images aria-hidden="true"/>} label="To generate" value={loading?'…':String(requested)}/>
        {project.format&&<PromptStat icon={<Crop aria-hidden="true"/>} label="Project aspect ratio" value={project.format}/>}
        {renderingStyle&&<PromptStat icon={<Palette aria-hidden="true"/>} label="Style" value={renderingStyle}/>}
      </div>
      <PromptColumns>
        <section className="shot-prompt-panel" aria-label="Required references">
          <div className="shot-panel-head"><h3>Required References ({approved.length})</h3><span className="shot-ready"><CircleCheck aria-hidden="true"/>{approved.length} / {approved.length} Ready</span></div>
          <p className="muted">{approved.length?'Download and attach these approved consistency references to your external AI provider.':'No approved consistency references are needed for this selection.'}</p>
          {!!approved.length&&<>
            <ul className="shot-references">{approved.map(item=><li key={item.row.id}>
              <img src={media(item.row.chosen_asset_id!)} alt="" loading="lazy"/>
              <div className="shot-reference-name"><strong>{item.row.name}</strong><small>{item.type}</small><span className="shot-ready"><CircleCheck aria-hidden="true"/>Approved</span></div>
              <div className="shot-reference-actions"><a className="unified-reference-action" href={media(item.row.chosen_asset_id!)} target="_blank" rel="noreferrer" aria-label={'Preview '+item.row.name} title="Preview"><Eye aria-hidden="true"/></a><a className="unified-reference-action" href={media(item.row.chosen_asset_id!)} download={item.name} aria-label={'Download '+item.row.name} title="Download"><Download aria-hidden="true"/></a><button type="button" title="Copy reference prompt" aria-label={'Copy prompt for '+item.row.name} disabled={!usable(item.row)} onClick={()=>void copyReference(fetched[item.row.id]!.prompt,item.row.name+' reference prompt')}><Copy aria-hidden="true"/></button></div>
            </li>)}</ul>
            <div className="shot-reference-all"><button type="button" className="primary" disabled={downloading} aria-label={'Download approved references ('+approved.length+')'} onClick={()=>void download()}><Download aria-hidden="true"/><span>{downloading?'Preparing ZIP…':'Download All References'}<small>{approved.length} images · ZIP</small></span></button><button type="button" disabled={!copyable.length} onClick={()=>void copyReference(copyable.map(item=>item.row.name+'\n'+fetched[item.row.id]!.prompt).join('\n\n'),'Reference prompts')}><Copy aria-hidden="true"/><span>Copy All Reference Prompts<small>{copyable.length} prompts</small></span></button></div>
          </>}
        </section>
        <section className="shot-prompt-panel unified-generation-panel" aria-label="Generation prompt">
          <div className="shot-panel-head"><h3>Generation Prompt</h3><span className="shot-requests-count">{requested} {requested===1?'request':'requests'}</span></div>
          <PromptTabs tab={tab} onChange={setTab}/>
      {!single&&<div className="reference-prompt-scope">
        <label>Which<select value={mode} onChange={event=>setMode(event.target.value as ReferencePromptScope['mode'])}>{scope.ids&&<option value="counted">Missing in this view only</option>}<option value="all">All references</option><option value="missing">Missing approval only</option></select></label>
        <label>Type<select value={group} onChange={event=>setGroup(event.target.value as typeof group)}>{GROUPS.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
      </div>}

          {loading?<Progress label="Preparing reference prompts…"/>:<p>{requests.length} {requests.length===1?'reference':'references'} requested.{mode==='all'&&!single?' Approved pictures stay as they are; new versions upload as candidates.':''}</p>}
          {skipped.length>0&&<p role="alert" className="warn-text">Left out. {skipped.join('; ')}.</p>}
          {tab==='overview'&&<div className="shot-overview"><h4>Reference Image Generation</h4>
            <div className="shot-overview-block"><FileText aria-hidden="true"/><div><strong>Generation Rules</strong><p>Generate the requested references in order, preserving identity and matching approved consistency images.</p></div></div>
            <div className="shot-overview-block"><Settings aria-hidden="true"/><div><strong>Global Output Requirements</strong><p>Follow each request’s individual aspect ratio and style instructions.</p></div></div>
            <div className="shot-overview-block"><Images aria-hidden="true"/><div><strong>Image Requests ({requested})</strong></div></div>
            <ol className="unified-reference-requests">{requests.map(item=><li key={item.id}><strong>{item.name}</strong> · {item.type}{item.aspectRatio?' · '+item.aspectRatio:''}{item.dependencies&&<p className="muted">{item.dependencies}</p>}</li>)}</ol>
            <button type="button" className="shot-view-full" onClick={()=>setTab('full')}>View Full Prompt</button>
          </div>}
          {tab==='full'&&<textarea className="unified-reference-text" readOnly aria-label="Reference prompt text" rows={12} value={prompt}/>}
          {tab==='raw'&&<textarea ref={rawField} className="shot-raw" readOnly aria-label="Raw prompt text" rows={12} value={prompt} onFocus={event=>event.currentTarget.select()}/>}
        </section>
      </PromptColumns>
      <PromptHow steps={['Attach approved references.','Paste the prompt into your external AI tool.','Generate the requested references.','Upload reference artwork for review.']}/>
    </div>
    <PromptFooter close={close} status={status}><button type="button" className="primary" disabled={!prompt} onClick={()=>void copy()}><Copy aria-hidden="true"/>Copy prompt</button></PromptFooter>
  </dialog>,document.body);
}
