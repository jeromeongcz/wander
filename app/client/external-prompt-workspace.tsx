import {useEffect,useRef,useState} from 'react';
import {X} from 'lucide-react';
import {externalProfileOptions} from '../shared/external-prompts/profiles.ts';

export type ExternalWorkspaceAttachment={entryId:string;assetId:string;versionId:string;filename:string;label:string;subject:string;role:string;approvalStatus:string;purpose:string;title:string;available:boolean};
export type ExternalWorkspaceWarning={code?:string;level:string;message:string;action?:string};
export type ExternalAppearanceChoice={sequenceId:string;stateId:string;state:string};
export type ExternalWorkspaceResult={positive:string;negative:string;seconds?:number;warnings?:ExternalWorkspaceWarning[];attachments?:ExternalWorkspaceAttachment[];appearanceStates?:ExternalAppearanceChoice[]};
export function ExternalPromptWorkspace({title,kind,profile='universal',positive,negative,seconds,warnings=[],attachments=[],appearanceStates=[],selectedAppearance='',initialNotice='',reload,onClose,onCopied,media}:{
 title:string;kind:'image'|'video';profile?:string;positive:string;negative:string;seconds?:number;warnings?:ExternalWorkspaceWarning[];attachments?:ExternalWorkspaceAttachment[];
 appearanceStates?:ExternalAppearanceChoice[];selectedAppearance?:string;initialNotice?:string;reload?:(profile:string,appearance:string)=>Promise<ExternalWorkspaceResult>;onClose:()=>void;onCopied?:()=>void;media:(id:string)=>string;
}){
 const dialog=useRef<HTMLDialogElement>(null),[selectedProfile,setSelectedProfile]=useState(profile),[appearance,setAppearance]=useState(selectedAppearance),[compiled,setCompiled]=useState<ExternalWorkspaceResult>({positive,negative,warnings,attachments,appearanceStates,seconds}),[text,setText]=useState(positive),[negativeText,setNegativeText]=useState(negative),[busy,setBusy]=useState(false),[copyStatus,setCopyStatus]=useState(initialNotice);
 const warningsKey=JSON.stringify(warnings),attachmentsKey=JSON.stringify(attachments),appearanceStatesKey=JSON.stringify(appearanceStates);
 useEffect(()=>{dialog.current?.showModal();return()=>dialog.current?.close();},[]);
 useEffect(()=>{setSelectedProfile(profile);setAppearance(selectedAppearance);setCompiled({positive,negative,warnings,attachments,appearanceStates,seconds});setText(positive);setNegativeText(negative);setCopyStatus(initialNotice);},[profile,positive,negative,seconds,warningsKey,attachmentsKey,appearanceStatesKey,selectedAppearance,initialNotice]);
 const load=async(nextProfile:string,nextAppearance:string)=>{setSelectedProfile(nextProfile);setAppearance(nextAppearance);try{localStorage.setItem('wanderer.external-profile.'+kind,nextProfile);}catch{}if(!reload)return;setBusy(true);setCopyStatus('');try{const result=await reload(nextProfile,nextAppearance);setCompiled(result);setText(result.positive);setNegativeText(result.negative);}catch(error){setCompiled(old=>({...old,warnings:[{code:'prompt-reload',level:'review',message:(error as Error).message}]}));}finally{setBusy(false);}};
 const textToCopy=text+(negativeText?'\n\nNegative prompt: '+negativeText:'');
 const downloadAll=()=>{for(const item of compiled.attachments??[]){const anchor=document.createElement('a');anchor.href=media(item.assetId);anchor.download=item.filename;anchor.rel='noreferrer';document.body.append(anchor);anchor.click();anchor.remove();}};
 const copy=async()=>{try{await navigator.clipboard.writeText(textToCopy);setCopyStatus('Prompt copied. Attach listed images separately.');onCopied?.();}catch{setCopyStatus('Clipboard unavailable. The prompt remains visible; select and copy it manually.');}};
 return <dialog className="external-prompt-dialog" ref={dialog} aria-label={title} onCancel={event=>{event.preventDefault();onClose();}}>
  <div className="dialog-title"><h2>{title}</h2><button type="button" className="icon" aria-label="Close" onClick={onClose}><X/></button></div>
  <div className="form dialog-form">
   <small>Prompt type: {kind}{compiled.seconds!==undefined?` · Target duration: ${compiled.seconds} seconds`:''}</small>
   <label>Target generator<select value={selectedProfile} disabled={busy} onChange={event=>void load(event.target.value,appearance)}>{externalProfileOptions(kind).map(option=><option key={option.id} value={option.id}>{option.label}</option>)}</select></label>
   {!!compiled.appearanceStates?.length&&<label>Character appearance state<select value={appearance} disabled={busy} onChange={event=>void load(selectedProfile,event.target.value)}><option value="">Use approved reference description</option>{compiled.appearanceStates.map(state=><option key={state.sequenceId+'|'+state.stateId} value={state.sequenceId+'|'+state.stateId}>{state.state}</option>)}</select></label>}
   {busy&&<p role="status">Formatting prompt…</p>}{copyStatus&&<p role="status">{copyStatus}</p>}
   {(compiled.warnings??[]).map((warning,index)=><p key={warning.code??index} role="status"><strong>{warning.level==='blocking'?'Needs attention':warning.level==='info'?'Note':'Review'}:</strong> {warning.message}{warning.action?' '+warning.action:''}</p>)}
   <label>Prompt preview<textarea rows={12} aria-label="Complete prompt" value={text} disabled={busy} onChange={event=>setText(event.target.value)}/></label>
   {!!negativeText&&<label>Negative instructions<textarea rows={4} aria-label="Negative instructions" value={negativeText} disabled={busy} onChange={event=>setNegativeText(event.target.value)}/></label>}
   <div className="inline"><button type="button" disabled={busy} onClick={()=>{setText(compiled.positive);setNegativeText(compiled.negative);}}>Restore compiled prompt</button></div>
   {!!compiled.attachments?.length&&<div className="prompt-references" aria-label="Recommended reference images"><div><strong>Recommended reference images</strong> <button type="button" onClick={downloadAll}>Download all</button></div><div className="prompt-reference-grid">{compiled.attachments.map(item=><div key={item.entryId} className="prompt-reference-item"><a href={media(item.assetId)} target="_blank" rel="noreferrer" title={item.title}><img alt={item.title} src={media(item.assetId)}/></a><strong>{item.label}</strong><small>{item.role} · {item.approvalStatus}</small><small>Version {item.versionId}</small><small>{item.purpose}</small><a href={media(item.assetId)} download={item.filename}>Download {item.filename}</a></div>)}</div></div>}
   <div className="dialog-actions"><button type="button" className="primary" disabled={busy} onClick={()=>void copy()}>Copy prompt</button><button type="button" onClick={onClose}>Close</button></div>
  </div>
 </dialog>;
}
