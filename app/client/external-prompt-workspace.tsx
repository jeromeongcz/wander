import {useEffect,useRef,useState} from 'react';
import {COPIED,copyArmed,copyText,dropArmedCopy} from './copy-text.ts';
import {CircleCheck,Copy,Crop,Download,Eye,FileText,Images,Palette,Settings,Timer,TriangleAlert} from 'lucide-react';
import {PromptHeader,PromptStat,PromptColumns,PromptTabs,PromptHow,PromptFooter,type PromptTab} from './prompt-dialog-layout.tsx';
import {request} from './api.ts';
import {zipFiles,type ZipFile} from './zip.ts';
import {externalClipboardText,externalProfileHasSeparateNegative,externalProfileOptions,isExternalProfileForMedia,referencePromptProfile} from '../shared/external-prompts/profiles.ts';
import {validateExternalPrompt} from '../shared/external-prompts/validation.ts';
import {dedupeExternalWarnings,isRevalidatedPromptWarning} from '../shared/external-prompts/warnings.ts';
import type {ExternalAssetType} from '../shared/external-prompts/types.ts';

export type ExternalWorkspaceAttachment={entryId:string;assetId:string;versionId:string;filename:string;label:string;subject:string;role:string;approvalStatus:string;purpose:string;title:string;available:boolean};
export type ExternalWorkspaceWarning={code?:string;level:string;message:string;action?:string};
export type ExternalAppearanceChoice={sequenceId:string;stateId:string;state:string;appearanceDetails?:string};
export type ExternalWorkspaceResult={positive:string;negative:string;seconds?:number;warnings?:ExternalWorkspaceWarning[];attachments?:ExternalWorkspaceAttachment[];appearanceStates?:ExternalAppearanceChoice[];assetType?:ExternalAssetType;compilerVersion?:string;renderingStyle?:string;aspectRatio?:string|null;provenance?:string;note?:string};

function savedProfile(kind:'image'|'video',fallback:string){
 try{const value=localStorage.getItem('wanderer.external-profile.'+kind);if(value&&isExternalProfileForMedia(value,kind))return value;}catch{}
 return fallback;
}
const attachmentAvailable=(item:ExternalWorkspaceAttachment)=>item.available!==false&&!!item.assetId;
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
 const [loadFailed,setLoadFailed]=useState(false);
 // Keep the editor as the initial view for individual prompts; batch prompts start with their request overview.
 const [tab,setTab]=useState<PromptTab>('full');
 const [referencePrompts,setReferencePrompts]=useState<Record<string,string>>({});
 const pendingSelection=useRef<'positive'|'negative'|null>(null);
 const dialog=useRef<HTMLDialogElement>(null),opening=useRef(false),requestVersion=useRef(0),positiveField=useRef<HTMLTextAreaElement>(null),negativeField=useRef<HTMLTextAreaElement>(null);
 const initial=editorResult({positive,negative,warnings,attachments,appearanceStates,seconds},profile,kind);
 const warningsKey=JSON.stringify(warnings),attachmentsKey=JSON.stringify(attachments),appearanceStatesKey=JSON.stringify(appearanceStates);
 useEffect(()=>{if(dialog.current&&!dialog.current.open)dialog.current.showModal();return()=>{requestVersion.current++;dialog.current?.close();};},[]);
 useEffect(()=>{if(loadOnOpen&&reload&&!opening.current){opening.current=true;void load(savedProfile(kind,profile||defaultProfile),selectedAppearance,false);}},[]);
 useEffect(()=>{if(loadOnOpen)return;setSelectedProfile(savedProfile(kind,profile||defaultProfile));setAppearance(selectedAppearance);requestVersion.current++;setCompiled(initial);setText(initial.positive);setNegativeText(initial.negative);setCopyStatus(initialNotice);},[profile,positive,negative,seconds,warningsKey,attachmentsKey,appearanceStatesKey,selectedAppearance,initialNotice,loadOnOpen,kind,defaultProfile]);
 const isEdited=()=>text!==compiled.positive||negativeText!==compiled.negative;
 async function load(nextProfile:string,nextAppearance:string,confirmEdits=true){
  if(!isExternalProfileForMedia(nextProfile,kind)||!reload)return;
  if(confirmEdits&&isEdited()&&!window.confirm('Discard your temporary prompt edits and load the selected profile/state?'))return;
  const version=++requestVersion.current;
  setBusy(true);setLoadFailed(false);setCopyStatus('');setDownloadStatus('');
  try{
   const loaded=await reload(nextProfile,nextAppearance);
   if(version!==requestVersion.current)return;
   const result=editorResult(loaded,nextProfile,kind);
   setSelectedProfile(nextProfile);setAppearance(nextAppearance);setCompiled({...result,attachments:result.attachments??compiled.attachments,appearanceStates:result.appearanceStates??compiled.appearanceStates});setText(result.positive);setNegativeText(result.negative);setCopyStatus('');
   try{localStorage.setItem('wanderer.external-profile.'+kind,nextProfile);}catch{}
  }catch(error){
   if(version!==requestVersion.current)return;
   setCompiled(old=>({...old,warnings:[...(old.warnings??[]),{code:'prompt-reload',level:'review',message:(error as Error).message,action:'The previous compiled prompt and attachments are still available.'}]}));
   setLoadFailed(true);
   setCopyStatus(text.trim()?'Could not reload this prompt. Your previous prompt and edits are preserved.':'Could not load this prompt. Check the connection to WanderHub and try again.');
  }finally{if(version===requestVersion.current)setBusy(false);}
 }
 const currentAttachments=compiled.attachments??[];
 const availableAttachments=currentAttachments.filter(attachmentAvailable);
 // The attachment manifest uses library IDs for identity/style references, not for shot-picture attachments.
 const referenceEntries=availableAttachments.filter(item=>['character identity','object appearance','environment design','visual style','approved identity reference'].includes(item.role));
 const referenceKeys=JSON.stringify(referenceEntries.map(item=>item.entryId));
 // The chosen generator decides each reference's prompt, so the copied text matches the main prompt.
 const referenceProfile=referencePromptProfile(selectedProfile);
 useEffect(()=>{
  let live=true;
  setReferencePrompts({});
  for(const id of new Set(JSON.parse(referenceKeys) as string[]))void request<{positive:string;negative:string;authored?:boolean}>('/asset-list/'+encodeURIComponent(id)+'/external-prompt?profile='+encodeURIComponent(referenceProfile))
   .then(result=>{if(live&&result.authored!==false&&result.positive.trim())setReferencePrompts(old=>({...old,[id]:externalClipboardText(result.positive,result.negative,referenceProfile)}));})
   .catch(()=>{}); // Attachment downloads are still available if a library prompt cannot be resolved.
  return()=>{live=false;};
 },[referenceKeys,referenceProfile]);
 const copyReference=async(value:string,label:string)=>{
  try{await copyText(value);setCopyStatus(label+' copied.');}
  catch{setCopyStatus('Clipboard unavailable. Open the reference’s own Copy Prompt to copy its text manually.');}
 };
 const selectField=(kind:'positive'|'negative')=>{
  const field=kind==='negative'?negativeField.current:positiveField.current;
  field?.scrollIntoView({block:'nearest'});field?.focus({preventScroll:true});field?.setSelectionRange(0,field.value.length);
 };
 useEffect(()=>{if(tab==='full'&&pendingSelection.current){selectField(pendingSelection.current);pendingSelection.current=null;}},[tab]);
 const promptAssetType=compiled.assetType??(kind==='video'?'video':'character-reference');
 const separatePromptFields=externalProfileHasSeparateNegative(selectedProfile);
 const clipboardText=separatePromptFields&&isExternalProfileForMedia(selectedProfile,kind)?externalClipboardText(text,negativeText,selectedProfile):text;
 const editedFindings=busy?[]:validateExternalPrompt({assetType:promptAssetType,positive:text,negative:negativeText,attachments:(compiled.attachments??[]).filter(attachmentAvailable),...(compiled.seconds!==undefined?{durationSeconds:compiled.seconds,requiredDurationSeconds:compiled.seconds}:{})});
 const edited=isEdited();
 const retainedWarnings=(compiled.warnings??[]).filter(warning=>!edited||!isRevalidatedPromptWarning(warning));
 const findings=dedupeExternalWarnings([...retainedWarnings,...editedFindings]);
 const reviewFindings=findings.filter(warning=>warning.level==='review'||warning.level==='blocking');
 const reviewCount=reviewFindings.filter(warning=>warning.level==='review').length;
 const blockingFindings=findings.filter(warning=>warning.level==='blocking');
 const informationalFindings=findings.filter(warning=>warning.level==='info');
 const blockingKey=blockingFindings.map(warning=>warning.code??warning.message).join('|');
 useEffect(()=>{if(blockingFindings.length)setReviewOpen(true);},[blockingKey]);
 useEffect(()=>dropArmedCopy,[]);
 useEffect(()=>{
  if(busy)return;
  if(loadFailed||blockingFindings.length||!text.trim()){dropArmedCopy();return;}
  void copyArmed(clipboardText)?.then(copied=>{
   if(copied)onCopied?.();
   setCopyStatus(copied?COPIED:'Tap Copy Prompt to copy it.');
  });
 },[busy,loadFailed,blockingKey,clipboardText]);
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
  try{await copyText(value);setCopyStatus(label==='Prompt'?'Copied. Attach references separately.':label+' copied. Attach references separately.');onCopied?.();}
  catch{
   // Nothing can be put on the clipboard for them, so leave the text one tap from the phone’s own Copy.
   const which=label==='Negative prompt'?'negative':'positive';
   if(tab==='full')selectField(which);else{pendingSelection.current=which;setTab('full');}
   setCopyStatus('Your browser didn’t allow copying. The text is selected: tap Copy in the menu, or copy it by hand.');
  }
 };
 return <dialog className="external-prompt-dialog shot-prompt-dialog unified-prompt-dialog" ref={dialog} aria-label={title} aria-modal="true" onCancel={event=>{event.preventDefault();if(event.target===event.currentTarget)onClose();}}>
  <PromptHeader title={kind==='video'?'Copy Video Prompt':'Copy Image Prompt'} subtitle={title.replace(/^External prompt · /,'')} close={onClose} className="dialog-title"/>
  <div className="form dialog-form external-prompt-content shot-prompt-body">
   <div className="shot-stats">
    {compiled.seconds!==undefined&&<PromptStat icon={<Timer aria-hidden="true"/>} label="Duration" value={compiled.seconds.toFixed(2)+'s'}/>}
    <PromptStat icon={<Images aria-hidden="true"/>} label="References" value={availableAttachments.length+' available'}/>
    {compiled.aspectRatio&&<PromptStat icon={<Crop aria-hidden="true"/>} label="Aspect Ratio" value={compiled.aspectRatio}/>}
    {compiled.renderingStyle&&<PromptStat icon={<Palette aria-hidden="true"/>} label="Style" value={compiled.renderingStyle}/>}
   </div>
   <PromptColumns>
    <section className="shot-prompt-panel" aria-label="Required references">
     <div className="shot-panel-head"><h3>Required References ({currentAttachments.length})</h3><span className={'shot-ready'+(availableAttachments.length===currentAttachments.length?'':' warn')}>{availableAttachments.length===currentAttachments.length?<CircleCheck aria-hidden="true"/>:<TriangleAlert aria-hidden="true"/>}{availableAttachments.length} / {currentAttachments.length} Ready</span></div>
     <p className="muted">{busy?'Reading reference requirements…':currentAttachments.length?'Download and attach these images to your external AI provider.':'No reference attachments were supplied for this prompt.'}</p>
     {downloadStatus&&<p role="status">{downloadStatus}</p>}
     {!!currentAttachments.length&&<div aria-label="Recommended reference images">
      <ul className="shot-references">{currentAttachments.map(item=><li key={item.entryId} className="prompt-reference-item">
       {attachmentAvailable(item)?<img alt={item.title} src={media(item.assetId)} loading="lazy"/>:<span className="shot-reference-empty"><Images aria-hidden="true"/></span>}
       <div className="shot-reference-name"><strong>{item.label}</strong><small>{item.role}</small><span className={'shot-ready'+(attachmentAvailable(item)?'':' warn')}>{item.approvalStatus}</span><small>Version {item.versionId}</small><small className="unified-reference-purpose">{item.purpose}</small>{attachmentAvailable(item)&&<a className="unified-reference-file" href={media(item.assetId)} download={item.filename}>{item.filename}</a>}</div>
       <div className="shot-reference-actions">
        {attachmentAvailable(item)&&<><a className="unified-reference-action" aria-label={'Preview '+item.label} title={item.title} href={media(item.assetId)} target="_blank" rel="noreferrer"><Eye aria-hidden="true"/></a><a className="unified-reference-action" aria-label={'Download '+item.filename} title="Download" href={media(item.assetId)} download={item.filename}><Download aria-hidden="true"/></a></>}
        {referenceEntries.some(entry=>entry.entryId===item.entryId)&&<button type="button" title="Copy reference prompt" aria-label={'Copy prompt for '+item.label} disabled={!referencePrompts[item.entryId]||busy} onClick={()=>void copyReference(referencePrompts[item.entryId]!,item.label+' reference prompt')}><Copy aria-hidden="true"/></button>}
       </div>
      </li>)}</ul>
      <div className="shot-reference-all">
       <button type="button" className="primary" aria-label="Download all (ZIP)" disabled={busy||downloading||!availableAttachments.length} onClick={()=>void downloadAll()}><Download aria-hidden="true"/><span>{downloading?'Preparing ZIP…':'Download All References'}<small>{availableAttachments.length} images · ZIP</small></span></button>
       {!!referenceEntries.length&&<button type="button" disabled={busy||!referenceEntries.some(item=>referencePrompts[item.entryId])} onClick={()=>void copyReference(referenceEntries.filter(item=>referencePrompts[item.entryId]).map(item=>item.label+'\n'+referencePrompts[item.entryId]).join('\n\n'),'Reference prompts')}><Copy aria-hidden="true"/><span>Copy All Reference Prompts<small>{referenceEntries.filter(item=>referencePrompts[item.entryId]).length} prompts</small></span></button>}
      </div>
     </div>}
    </section>
    <section className="shot-prompt-panel unified-generation-panel" aria-label="Generation prompt">
     <div className="shot-panel-head"><h3>Generation Prompt</h3><span className="shot-requests-count">1 request</span></div>
     <PromptTabs tab={tab} onChange={setTab}/>
     <div className="unified-prompt-controls">
   {promptTypes&&onPromptTypeChange&&<label>Prompt type<select aria-label="Prompt type" value={promptType} onChange={event=>{if(isEdited()&&!window.confirm('Discard your temporary prompt edits and load the selected prompt type?'))return;onPromptTypeChange(event.target.value);}}>{promptTypes.map(type=><option key={type.id} value={type.id}>{type.label}</option>)}</select></label>}
   <small>Prompt type: {kind}{compiled.seconds!==undefined?` · Target duration: ${compiled.seconds} seconds`:''}</small>
   <label>Target generator<select value={selectedProfile} disabled={busy} onChange={event=>void load(event.target.value,appearance)}>{externalProfileOptions(kind).map(option=><option key={option.id} value={option.id}>{option.label}</option>)}</select></label>
   {!!compiled.appearanceStates?.length&&<><label>Character appearance state<select value={appearance} disabled={busy} onChange={event=>void load(selectedProfile,event.target.value)}><option value="">Approved reference appearance</option>{compiled.appearanceStates.map(state=><option key={state.sequenceId+'|'+state.stateId} value={state.sequenceId+'|'+state.stateId}>{state.state}</option>)}</select></label>{appearance&&compiled.appearanceStates.find(state=>state.sequenceId+'|'+state.stateId===appearance)?.appearanceDetails&&<small className="external-appearance-details">{compiled.appearanceStates.find(state=>state.sequenceId+'|'+state.stateId===appearance)?.appearanceDetails}</small>}</>}
     </div>
   {reviewFindings.length>0&&<details className="external-review" open={reviewOpen?true:undefined} onToggle={event=>setReviewOpen(event.currentTarget.open)}><summary>Review ({reviewCount})</summary><div className="external-review-items">{reviewFindings.map(warning=><p key={warning.code??warning.message} role={warning.level==='blocking'?'alert':'status'}><strong>{warning.level==='blocking'?'Needs attention':'Review'}:</strong> {warning.message}{warning.action?' '+warning.action:''}</p>)}</div></details>}
     {tab==='overview'&&<div className="shot-overview">
      <h4>{kind==='video'?'Continuous Video Generation':'Image Generation'}</h4>
      <div className="shot-overview-block"><FileText aria-hidden="true"/><div><strong>Generation Rules</strong><p>{kind==='video'?'Follow the approved motion and timing instructions in the prompt. Keep one continuous shot unless the plan says otherwise.':'Follow the approved visual-state instructions. Generate one standalone image for this request.'}</p></div></div>
      <div className="shot-overview-block"><Settings aria-hidden="true"/><div><strong>Global Output Requirements</strong><p>{[compiled.aspectRatio,compiled.renderingStyle,compiled.seconds!==undefined?compiled.seconds+' seconds':undefined].filter(Boolean).join(' · ')||'See the full compiled prompt for exact requirements.'}</p></div></div>
      <button type="button" className="shot-view-full" onClick={()=>setTab('full')}>View Full Prompt</button>
     </div>}
     <div className="unified-prompt-editor" hidden={tab!=='full'}>
   <label>Prompt instructions<textarea ref={positiveField} rows={12} aria-label="Complete prompt instructions" value={text} disabled={busy} onChange={event=>setText(event.target.value)}/></label>
   {separatePromptFields&&<label>Negative instructions<textarea ref={negativeField} rows={4} aria-label="Negative instructions" value={negativeText} disabled={busy} onChange={event=>setNegativeText(event.target.value)}/></label>}
     </div>
     {tab==='raw'&&<textarea className="shot-raw" readOnly aria-label="Raw prompt text" value={clipboardText} onFocus={event=>event.currentTarget.select()}/>}
   <details className="external-final-preview"><summary>Exact text copied</summary><pre>{clipboardText}</pre></details>
   <details className="external-prompt-details"><summary>Details</summary><dl>{compiled.renderingStyle&&<div><dt>Rendering style</dt><dd>{compiled.renderingStyle}</dd></div>}{compiled.aspectRatio&&<div><dt>Aspect ratio</dt><dd>{compiled.aspectRatio}</dd></div>}{compiled.seconds!==undefined&&<div><dt>Resolved duration</dt><dd>{compiled.seconds} seconds</dd></div>}{compiled.compilerVersion&&<div><dt>Compiler</dt><dd>{compiled.compilerVersion}</dd></div>}<div><dt>Profile</dt><dd>{selectedProfile}</dd></div>{(compiled.provenance||compiled.note)&&<div><dt>Prompt source</dt><dd>{compiled.provenance??compiled.note}</dd></div>}{informationalFindings.length>0&&<div><dt>Notes</dt><dd>{informationalFindings.map(warning=><p key={warning.code??warning.message}>{warning.message}{warning.action?' '+warning.action:''}</p>)}</dd></div>}</dl></details>
   <div className="inline"><button type="button" disabled={busy||!isEdited()} onClick={()=>{setText(compiled.positive);setNegativeText(compiled.negative);setCopyStatus('Compiled prompt restored.');}}>Restore compiled prompt</button></div>
    </section>
   </PromptColumns>
   <PromptHow steps={['Attach references.','Copy the prompt into your external AI tool.',kind==='video'?'Generate the video.':'Generate the image.',kind==='video'?'Upload the resulting video.':'Upload the resulting image.']}/>
  </div>
  <PromptFooter close={onClose} status={copyStatus} className="dialog-actions" statusClassName="external-copy-status">
   {busy?<button type="button" className="primary" disabled>Loading prompt…</button>:loadFailed&&!text.trim()?<button type="button" className="primary" onClick={()=>void load(selectedProfile,appearance,false)}>Try again</button>:separatePromptFields?<><button type="button" className="primary" disabled={busy||blockingFindings.length>0} onClick={()=>void copy(text,'Positive prompt')}>Copy Positive</button><button type="button" disabled={busy||blockingFindings.length>0||!negativeText} onClick={()=>void copy(negativeText,'Negative prompt')}>Copy Negative</button><button type="button" disabled={busy||blockingFindings.length>0} onClick={()=>void copy(clipboardText,'Both prompts')}>Copy Both</button></>:<button type="button" className="primary" disabled={busy||blockingFindings.length>0} onClick={()=>void copy()}>Copy Prompt</button>}  </PromptFooter>
 </dialog>;
}
