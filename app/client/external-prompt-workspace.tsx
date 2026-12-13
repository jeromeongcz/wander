import {useEffect,useRef,useState} from 'react';
import {X} from 'lucide-react';
import {externalClipboardText,externalProfileHasSeparateNegative,externalProfileOptions,isExternalProfileForMedia} from '../shared/external-prompts/profiles.ts';
import {validateExternalPrompt} from '../shared/external-prompts/validation.ts';
import {dedupeExternalWarnings,isRevalidatedPromptWarning} from '../shared/external-prompts/warnings.ts';
import type {ExternalAssetType} from '../shared/external-prompts/types.ts';

export type ExternalWorkspaceAttachment={entryId:string;assetId:string;versionId:string;filename:string;label:string;subject:string;role:string;approvalStatus:string;purpose:string;title:string;available:boolean};
export type ExternalWorkspaceWarning={code?:string;level:string;message:string;action?:string};
export type ExternalAppearanceChoice={sequenceId:string;stateId:string;state:string;appearanceDetails?:string};
export type ExternalWorkspaceResult={positive:string;negative:string;seconds?:number;warnings?:ExternalWorkspaceWarning[];attachments?:ExternalWorkspaceAttachment[];appearanceStates?:ExternalAppearanceChoice[];assetType?:ExternalAssetType;compilerVersion?:string;renderingStyle?:string;aspectRatio?:string|null;provenance?:string;note?:string;actualComfyUI?:{settings:{label:string;value:string}[];warnings?:string[];blockingErrors?:string[]}};

function savedProfile(kind:'image'|'video',fallback:string){
 try{const value=localStorage.getItem('wanderer.external-profile.'+kind);if(value&&(isExternalProfileForMedia(value,kind)||kind==='image'&&value==='actual-comfyui'))return value;}catch{}
 return fallback;
}
const attachmentAvailable=(item:ExternalWorkspaceAttachment)=>item.available!==false&&!!item.assetId;
type ZipFile={name:string;bytes:Uint8Array<ArrayBuffer>};
const crcTable=(()=>{const table=new Uint32Array(256);for(let n=0;n<256;n++){let value=n;for(let bit=0;bit<8;bit++)value=value&1?0xedb88320^(value>>>1):value>>>1;table[n]=value>>>0;}return table;})();
function crc32(bytes:Uint8Array){let value=0xffffffff;for(const byte of bytes)value=(crcTable[(value^byte)&255]??0)^(value>>>8);return (value^0xffffffff)>>>0;}
function zipFiles(files:ZipFile[]){
 const encoder=new TextEncoder(),parts:Uint8Array[]=[],central:Uint8Array[]=[];let offset=0;
 const header=(signature:number,size:number)=>{const out=new Uint8Array(size),view=new DataView(out.buffer);view.setUint32(0,signature,true);return {out,view};};
 for(const file of files){
  const name=encoder.encode(file.name),crc=crc32(file.bytes),{out:local,view:lv}=header(0x04034b50,30);
  lv.setUint16(4,20,true);lv.setUint16(6,0x0800,true);lv.setUint16(8,0,true);lv.setUint32(14,crc,true);lv.setUint32(18,file.bytes.length,true);lv.setUint32(22,file.bytes.length,true);lv.setUint16(26,name.length,true);
  parts.push(local,name,file.bytes);
  const {out:directory,view:dv}=header(0x02014b50,46);dv.setUint16(4,20,true);dv.setUint16(6,20,true);dv.setUint16(8,0x0800,true);dv.setUint16(10,0,true);dv.setUint32(16,crc,true);dv.setUint32(20,file.bytes.length,true);dv.setUint32(24,file.bytes.length,true);dv.setUint16(28,name.length,true);dv.setUint32(42,offset,true);
  central.push(directory,name);offset+=local.length+name.length+file.bytes.length;
 }
 const centralBytes=central.reduce((size,part)=>size+part.length,0),{out:end,view:ev}=header(0x06054b50,22);ev.setUint16(8,files.length,true);ev.setUint16(10,files.length,true);ev.setUint32(12,centralBytes,true);ev.setUint32(16,offset,true);
 const blobParts=[...parts,...central,end].map(part=>part.buffer.slice(part.byteOffset,part.byteOffset+part.byteLength) as ArrayBuffer);
 return new Blob(blobParts,{type:'application/zip'});
}

type WorkspaceProps=Parameters<typeof PromptWorkspace>[0];
/** A different artwork/scope owns a fresh editor and async request lifetime. */
export function ExternalPromptWorkspace(props:WorkspaceProps){
 return <PromptWorkspace key={props.contentKey??props.title+':'+props.kind} {...props}/>;
}
function editorResult(result:ExternalWorkspaceResult,profile:string,kind:'image'|'video'){
 return isExternalProfileForMedia(profile,kind)&&!externalProfileHasSeparateNegative(profile)
  ?{...result,positive:externalClipboardText(result.positive,result.negative,profile),negative:''}:result;
}
function PromptWorkspace({title,kind,contentKey,promptTypes,promptType,onPromptTypeChange,profile='universal',positive,negative,seconds,warnings=[],attachments=[],appearanceStates=[],selectedAppearance='',initialNotice='',reload,loadOnOpen=false,onClose,onCopied,media}:{
 title:string;kind:'image'|'video';contentKey?:string;promptTypes?:{id:string;label:string}[];promptType?:string;onPromptTypeChange?:(type:string)=>void;profile?:string;positive:string;negative:string;seconds?:number;warnings?:ExternalWorkspaceWarning[];attachments?:ExternalWorkspaceAttachment[];
 appearanceStates?:ExternalAppearanceChoice[];selectedAppearance?:string;initialNotice?:string;reload?:(profile:string,appearance:string)=>Promise<ExternalWorkspaceResult>;loadOnOpen?:boolean;onClose:()=>void;onCopied?:()=>void;media:(id:string)=>string;
}){
 const defaultProfile=kind==='image'?'universal':'universal-video';
 const [selectedProfile,setSelectedProfile]=useState(()=>savedProfile(kind,profile||defaultProfile)),[appearance,setAppearance]=useState(selectedAppearance),[compiled,setCompiled]=useState<ExternalWorkspaceResult>(()=>editorResult({positive,negative,warnings,attachments,appearanceStates,seconds},profile,kind)),[text,setText]=useState(()=>editorResult({positive,negative},profile,kind).positive),[negativeText,setNegativeText]=useState(()=>editorResult({positive,negative},profile,kind).negative),[busy,setBusy]=useState(loadOnOpen),[copyStatus,setCopyStatus]=useState(initialNotice),[downloadStatus,setDownloadStatus]=useState(''),[downloading,setDownloading]=useState(false),[reviewOpen,setReviewOpen]=useState(false);
 const dialog=useRef<HTMLDialogElement>(null),opening=useRef(false),requestVersion=useRef(0);
 const initial=editorResult({positive,negative,warnings,attachments,appearanceStates,seconds},profile,kind);
 const warningsKey=JSON.stringify(warnings),attachmentsKey=JSON.stringify(attachments),appearanceStatesKey=JSON.stringify(appearanceStates);
 useEffect(()=>{dialog.current?.showModal();return()=>{requestVersion.current++;dialog.current?.close();};},[]);
 useEffect(()=>{if(loadOnOpen&&reload&&!opening.current){opening.current=true;void load(savedProfile(kind,profile||defaultProfile),selectedAppearance,false);}},[]);
 useEffect(()=>{if(loadOnOpen)return;setSelectedProfile(savedProfile(kind,profile||defaultProfile));setAppearance(selectedAppearance);requestVersion.current++;setCompiled(initial);setText(initial.positive);setNegativeText(initial.negative);setCopyStatus(initialNotice);},[profile,positive,negative,seconds,warningsKey,attachmentsKey,appearanceStatesKey,selectedAppearance,initialNotice,loadOnOpen,kind,defaultProfile]);
 const isEdited=()=>text!==compiled.positive||negativeText!==compiled.negative;
 async function load(nextProfile:string,nextAppearance:string,confirmEdits=true){
  if(!(isExternalProfileForMedia(nextProfile,kind)||kind==='image'&&nextProfile==='actual-comfyui')||!reload)return;
  if(confirmEdits&&isEdited()&&!window.confirm('Discard your temporary prompt edits and load the selected profile/state?'))return;
  const version=++requestVersion.current;
  setBusy(true);setCopyStatus('');setDownloadStatus('');
  try{
   const loaded=await reload(nextProfile,nextAppearance);
   if(version!==requestVersion.current)return;
   const result=editorResult(loaded,nextProfile,kind);
   setSelectedProfile(nextProfile);setAppearance(nextAppearance);setCompiled({...result,attachments:result.attachments??compiled.attachments,appearanceStates:result.appearanceStates??compiled.appearanceStates});setText(result.positive);setNegativeText(result.negative);setCopyStatus('');
   try{localStorage.setItem('wanderer.external-profile.'+kind,nextProfile);}catch{}
  }catch(error){
   if(version!==requestVersion.current)return;
   setCompiled(old=>({...old,warnings:[...(old.warnings??[]),{code:'prompt-reload',level:'review',message:(error as Error).message,action:'The previous compiled prompt and attachments are still available.'}]}));
   setCopyStatus('Could not reload this prompt. Your previous prompt and edits are preserved.');
  }finally{if(version===requestVersion.current)setBusy(false);}
 }
 const promptAssetType=compiled.assetType??(kind==='video'?'video':'character-reference');
 const actualMode=selectedProfile==='actual-comfyui'&&kind==='image';
 const separatePromptFields=actualMode||externalProfileHasSeparateNegative(selectedProfile);
 const clipboardText=actualMode
  ?negativeText?`Positive prompt:\n${text}\n\nNegative prompt:\n${negativeText}`:`Positive prompt:\n${text}`
  :separatePromptFields&&isExternalProfileForMedia(selectedProfile,kind)?externalClipboardText(text,negativeText,selectedProfile):text;
 const editedFindings=busy||actualMode?[]:validateExternalPrompt({assetType:promptAssetType,positive:text,negative:negativeText,attachments:(compiled.attachments??[]).filter(attachmentAvailable),...(compiled.seconds!==undefined?{durationSeconds:compiled.seconds,requiredDurationSeconds:compiled.seconds}:{})});
 const edited=isEdited();
 const retainedWarnings=(compiled.warnings??[]).filter(warning=>!edited||!isRevalidatedPromptWarning(warning));
 const nativeFindings:ExternalWorkspaceWarning[]=actualMode?[...(compiled.actualComfyUI?.blockingErrors??[]).map(message=>({code:'native-blocking:'+message,level:'blocking',message,action:'Resolve the native generation issue before copying.'})),...(compiled.actualComfyUI?.warnings??[]).map((message,index)=>({code:'native-warning:'+index+':'+message,level:'review',message}))]:[];
 const findings=dedupeExternalWarnings([...retainedWarnings,...editedFindings,...nativeFindings]);
 const reviewFindings=findings.filter(warning=>warning.level==='review'||warning.level==='blocking');
 const reviewCount=reviewFindings.filter(warning=>warning.level==='review').length;
 const blockingFindings=findings.filter(warning=>warning.level==='blocking');
 const informationalFindings=findings.filter(warning=>warning.level==='info');
 const blockingKey=blockingFindings.map(warning=>warning.code??warning.message).join('|');
 useEffect(()=>{if(blockingFindings.length)setReviewOpen(true);},[blockingKey]);
 const downloadAll=async()=>{
  const available=(compiled.attachments??[]).filter(attachmentAvailable);
  if(!available.length){setDownloadStatus('No available references to download.');return;}
  setDownloading(true);setDownloadStatus('Preparing reference archive…');
  try{
   const files:ZipFile[]=[];
   for(const [index,item] of available.entries()){
    const response=await fetch(media(item.assetId));if(!response.ok)throw new Error(`${item.filename}: download failed (${response.status}).`);
    const safeName=item.filename.replace(/[\\/\0]/g,'-')||`reference-${index+1}.img`;
    const uniqueName=files.some(file=>file.name===safeName)?`${index+1}-${safeName}`:safeName;
    files.push({name:uniqueName,bytes:new Uint8Array(await response.arrayBuffer())});
   }
   const url=URL.createObjectURL(zipFiles(files)),anchor=document.createElement('a');anchor.href=url;anchor.download='wanderhub-prompt-references.zip';anchor.rel='noreferrer';anchor.style.display='none';document.body.append(anchor);anchor.click();anchor.remove();window.setTimeout(()=>URL.revokeObjectURL(url),60_000);
   setDownloadStatus(`Downloaded ${files.length} approved reference${files.length===1?'':'s'} in one ZIP archive.`);
  }catch(error){setDownloadStatus(`Could not prepare the reference archive: ${(error as Error).message} Individual downloads remain available below.`);}
  finally{setDownloading(false);}
 };
 const copy=async(value=clipboardText,label='Prompt')=>{
  if(busy)return;
  if(blockingFindings.length){setReviewOpen(true);setCopyStatus('Resolve the blocking issue before copying.');return;}
  try{await navigator.clipboard.writeText(value);setCopyStatus(label==='Prompt'?'Copied. Attach references separately.':label+' copied. Attach references separately.');onCopied?.();}
  catch{setCopyStatus('Clipboard unavailable. Select and copy the prompt text.');}
 };
 return <dialog className="external-prompt-dialog" ref={dialog} aria-label={title} aria-modal="true" onCancel={event=>{event.preventDefault();onClose();}}>
  <div className="dialog-title"><h2>{title}</h2><button type="button" className="icon" aria-label="Close" onClick={onClose}><X/></button></div>
  <div className="form dialog-form external-prompt-content">
   {promptTypes&&onPromptTypeChange&&<label>Prompt type<select aria-label="Prompt type" value={promptType} onChange={event=>{if(isEdited()&&!window.confirm('Discard your temporary prompt edits and load the selected prompt type?'))return;onPromptTypeChange(event.target.value);}}>{promptTypes.map(type=><option key={type.id} value={type.id}>{type.label}</option>)}</select></label>}
   <small>Prompt type: {kind}{compiled.seconds!==undefined?` · Target duration: ${compiled.seconds} seconds`:''}</small>
   <label>Target generator<select value={selectedProfile} disabled={busy} onChange={event=>void load(event.target.value,appearance)}>{externalProfileOptions(kind).map(option=><option key={option.id} value={option.id}>{option.label}</option>)}{kind==='image'&&<option value="actual-comfyui">Actual ComfyUI Prompt</option>}</select></label>
   {!!compiled.appearanceStates?.length&&<><label>Character appearance state<select value={appearance} disabled={busy} onChange={event=>void load(selectedProfile,event.target.value)}><option value="">Approved reference appearance</option>{compiled.appearanceStates.map(state=><option key={state.sequenceId+'|'+state.stateId} value={state.sequenceId+'|'+state.stateId}>{state.state}</option>)}</select></label>{appearance&&compiled.appearanceStates.find(state=>state.sequenceId+'|'+state.stateId===appearance)?.appearanceDetails&&<small className="external-appearance-details">{compiled.appearanceStates.find(state=>state.sequenceId+'|'+state.stateId===appearance)?.appearanceDetails}</small>}</>}
   {busy&&<p role="status">Loading prompt…</p>}{copyStatus&&<p role="status">{copyStatus}</p>}{downloadStatus&&<p role="status">{downloadStatus}</p>}
   {reviewFindings.length>0&&<details className="external-review" open={reviewOpen?true:undefined} onToggle={event=>setReviewOpen(event.currentTarget.open)}><summary>Review ({reviewCount})</summary><div className="external-review-items">{reviewFindings.map(warning=><p key={warning.code??warning.message} role={warning.level==='blocking'?'alert':'status'}><strong>{warning.level==='blocking'?'Needs attention':'Review'}:</strong> {warning.message}{warning.action?' '+warning.action:''}</p>)}</div></details>}
   <label>{actualMode?'Positive prompt · exact native text':'Prompt instructions'}<textarea rows={12} aria-label={actualMode?'Actual ComfyUI positive prompt':'Complete prompt instructions'} value={text} readOnly={actualMode} disabled={busy} onChange={event=>setText(event.target.value)}/></label>
   {separatePromptFields&&<label>{actualMode?'Negative prompt · exact native text':'Negative instructions'}<textarea rows={4} aria-label={actualMode?'Actual ComfyUI negative prompt':'Negative instructions'} value={negativeText} readOnly={actualMode} disabled={busy} onChange={event=>setNegativeText(event.target.value)}/></label>}
   <details className="external-final-preview"><summary>Exact text copied</summary><pre>{clipboardText}</pre></details>
   <details className="external-prompt-details"><summary>Details</summary><dl>{compiled.renderingStyle&&<div><dt>Rendering style</dt><dd>{compiled.renderingStyle}</dd></div>}{compiled.aspectRatio&&<div><dt>Aspect ratio</dt><dd>{compiled.aspectRatio}</dd></div>}{compiled.seconds!==undefined&&<div><dt>Resolved duration</dt><dd>{compiled.seconds} seconds</dd></div>}{compiled.compilerVersion&&<div><dt>Compiler</dt><dd>{compiled.compilerVersion}</dd></div>}<div><dt>Profile</dt><dd>{actualMode?'Actual ComfyUI Prompt':selectedProfile}</dd></div>{compiled.actualComfyUI?.settings.map(setting=><div key={setting.label}><dt>{setting.label}</dt><dd>{setting.value}</dd></div>)}{actualMode&&!!compiled.appearanceStates?.length&&<div><dt>Appearance state</dt><dd>A selected approved appearance state is resolved into the native reference request. With no selection, the saved reference identity is used.</dd></div>}{(compiled.provenance||compiled.note)&&<div><dt>Prompt source</dt><dd>{compiled.provenance??compiled.note}</dd></div>}{informationalFindings.length>0&&<div><dt>Notes</dt><dd>{informationalFindings.map(warning=><p key={warning.code??warning.message}>{warning.message}{warning.action?' '+warning.action:''}</p>)}</dd></div>}</dl></details>
   {!actualMode&&<div className="inline"><button type="button" disabled={busy||!isEdited()} onClick={()=>{setText(compiled.positive);setNegativeText(compiled.negative);setCopyStatus('Compiled prompt restored.');}}>Restore compiled prompt</button></div>}
   {!!compiled.attachments?.filter(attachmentAvailable).length&&<div className="prompt-references" aria-label="Recommended reference images"><div className="prompt-reference-heading"><strong>Recommended reference images</strong> <button type="button" disabled={busy||downloading} onClick={()=>void downloadAll()}>{downloading?'Preparing ZIP…':'Download all (ZIP)'}</button></div><div className="prompt-reference-grid">{compiled.attachments.filter(attachmentAvailable).map(item=><div key={item.entryId} className="prompt-reference-item"><a href={media(item.assetId)} target="_blank" rel="noreferrer" title={item.title}><img alt={item.title} src={media(item.assetId)}/></a><strong>{item.label}</strong><small>{item.role} · {item.approvalStatus}</small><small>Version {item.versionId}</small><small>{item.purpose}</small><a href={media(item.assetId)} download={item.filename}>Download {item.filename}</a></div>)}</div></div>}
  </div>
  <div className="dialog-actions">{separatePromptFields?<><button type="button" className="primary" disabled={busy||blockingFindings.length>0} onClick={()=>void copy(text,'Positive prompt')}>Copy Positive</button><button type="button" disabled={busy||blockingFindings.length>0||!negativeText} onClick={()=>void copy(negativeText,'Negative prompt')}>Copy Negative</button><button type="button" disabled={busy||blockingFindings.length>0} onClick={()=>void copy(clipboardText,'Both prompts')}>Copy Both</button></>:<button type="button" className="primary" disabled={busy||blockingFindings.length>0} onClick={()=>void copy()}>Copy Prompt</button>}<button type="button" onClick={onClose}>Close</button></div>
 </dialog>;
}
