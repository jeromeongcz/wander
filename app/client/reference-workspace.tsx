import {armCopy} from './copy-text.ts';
import {RecordedGeneration} from './visual-review.tsx';
import {StyleLine} from './style-line.tsx';
import {styleMatch} from '../shared/style-compatibility.ts';
import {useEffect,useState} from 'react';
import {request,uploadReference} from './api.ts';
import {ImageUploadDialog} from './upload-dialogs.tsx';
import {Progress} from './progress.tsx';
import {AiAssessment,useSavedReviews} from './artwork-review.tsx';
import {Popup} from './popup.tsx';
import {ArtworkThumbnail} from './frame-viewer.tsx';
import {ExternalPromptWorkspace,type ExternalAppearanceChoice,type ExternalWorkspaceResult} from './external-prompt-workspace.tsx';
import type {ImageGenRequirement,ImageGenResult} from '../shared/model.ts';
import {referenceRequestFile,referenceSetPrompt,referenceType} from '../shared/reference-request.ts';
import {referenceFileName} from '../shared/shot-references.ts';
type Brief={name:string;aspectRatio:string;renderingStyle?:string;artisticDirection?:string};
/** One reference's prompt: the same interactive prompt as a batch of references, with this one request in it. */
function ReferenceExternalPromptDialog({item,rows,projectId,brief,close,media}:{item:ImageGenRequirement;rows:ImageGenRequirement[];projectId:string;brief:Brief;close:()=>void;media:(id:string)=>string}){
 const interactive=(prompt:string,aspectRatio?:string|null)=>{
  if(!prompt.trim())return prompt;
  const type=referenceType(item),body=item.face_of?rows.find(other=>other.id===item.face_of):undefined;
  return referenceSetPrompt([{id:item.id,name:item.name,type,file:referenceRequestFile(projectId,{id:item.id,name:item.name,type}),prompt,aspectRatio:aspectRatio??undefined,
   dependencies:body?`Match the approved picture of ${body.name}.`:undefined}],{projectId,projectName:brief.name,aspectRatio:brief.aspectRatio,renderingStyle:brief.renderingStyle,artisticDirection:brief.artisticDirection,
   approved:rows.filter(row=>row.id!==item.id&&!row.identity_source&&row.referenceStatus==='approved'&&!!row.chosen_asset_id).map(row=>({file:referenceFileName(row.name,(row as {chosenMime?:string|null}).chosenMime),name:row.name,type:referenceType(row)}))});
 };
 const reload=async(profile:string,appearance:string)=>{
  const params=new URLSearchParams({profile});
  if(appearance){const [sequenceId,stateId]=appearance.split('|');params.set('sequenceId',sequenceId??'');params.set('stateId',stateId??'');}
  const result=await request<ExternalWorkspaceResult&{appearanceStates:ExternalAppearanceChoice[]}>('/asset-list/'+item.id+'/external-prompt?'+params);
  return {...result,positive:interactive(result.positive,result.aspectRatio),appearanceStates:result.appearanceStates};
 };
 return <ExternalPromptWorkspace contentKey={'reference:'+item.id} title={'External prompt · '+item.name} kind="image" positive="" negative="" initialNotice="Preparing prompt…" reload={reload} loadOnOpen onClose={close} media={media}/>;
}
export function ReferenceWorkspace({brief,projectId,rows,focusIds=[],results,onChange,busy,reviewBusy=busy,saved,onWorkChange}:{
 /** What every copied prompt says about the project. */
 brief:Brief;saved:ReturnType<typeof useSavedReviews>;reviewBusy?:boolean;projectId:string;rows:ImageGenRequirement[];focusIds?:string[];results:{id:string;requirement_id?:string|null;meta:{seed:number;positive?:string;negative?:string;model?:string;quality?:string;width?:number;height?:number;steps?:number;cfg?:number;sampler?:string;scheduler?:string;label:string;flags:string[];alpha?:boolean;matteMethod?:string;identityRevision?:string;renderingStyle?:string;inspection?:{blocking?:string[]}}}[];onChange:()=>Promise<void>;busy:boolean;onWorkChange?:(label:string)=>void}){
 const [work,setWork]=useState(''),[error,setError]=useState(''),[note,setNote]=useState('');
 const barLabel=/^(Approving|Restoring approved)/.test(work)?work:'';
 useEffect(()=>{onWorkChange?.(barLabel);},[barLabel,onWorkChange]);
 useEffect(()=>()=>onWorkChange?.(''),[onWorkChange]);
 async function act(name:string,path:string,body:unknown){setWork(name);setError('');setNote('');try{const done=await request<{queued?:boolean;message?:string}>(path,body);await onChange();if(done?.queued)setNote(done.message??'');}catch(e){setError((e as Error).message);}finally{setWork('');}}
 const [popup,setPopup]=useState<{id:string;kind:'review'|'versions'}|null>(null);
 const [promptWorkspace,setPromptWorkspace]=useState<ImageGenRequirement|null>(null);
 // Phase 6.1: the shared image upload dialog, open for at most one reference at a time.
 const [uploadFor,setUploadFor]=useState<string|null>(null);
 const visible=rows.filter(r=>!focusIds.length||focusIds.includes(r.id));
 const media=(id:string)=>'/api/assets/'+encodeURIComponent(id);
 const labels={background:'Environment',character:'Character',object:'Object'};
 return <section className="reference-workspace form" aria-label="Reference review">
  <div className="reference-workspace-intro">
    <div><h3>Identity references</h3><p>1. Copy the prompt and make the picture in your own tool. 2. Upload it. 3. Approve it.</p></div>
    <button type="button" disabled={busy||!!work} onClick={()=>void act('Finding required references','/projects/'+projectId+'/asset-list/sync',{})}>Refresh reference list</button>
  </div>
  {work&&(!barLabel||!onWorkChange)&&<Progress label={work}/>} {error&&<p className="error" role="alert">{error}</p>}
  {!visible.length&&<p className="muted">No references are listed yet. Refresh the list to find the identities in your plan.</p>}
  {note&&<p role="status">{note}</p>}
  <div className="reference-review-grid">{visible.map(r=>{
    const owner=rows.find(x=>x.id===r.identity_source),current=owner??r;
    const variants=results.filter(c=>c.requirement_id===current.id);
    const styleOf=(made?:string)=>styleMatch(made,current.renderingStyle);
    const pending=variants.filter(c=>c.id!==current.chosen_asset_id&&!c.meta.inspection?.blocking?.length&&styleOf(c.meta.renderingStyle)!=='other'&&
      (c.meta.identityRevision?c.meta.identityRevision===current.identityRevision:!current.referenceStale));
    const earlier=variants.filter(c=>c.id!==current.chosen_asset_id&&!pending.some(p=>p.id===c.id));
    const ready=current.referenceStatus==='approved';
    const stage=({approved:'Approved and reusable',review:'Needs approval',outdated:'Outdated reference',missing:'Needs an image',failed:'Failed: retry or replace'} as const)[current.referenceStatus??'missing'];
    // The caveat is its own line: inside the badge it was long enough to squeeze the role label to one letter per line.
    const unverified=ready&&current.referenceStyle==='unverified';
    const candidateCard=(c:(typeof results)[number],canApprove:boolean)=><div className="reference-candidate" key={c.id}>
      <div className="reference-candidate-layout">
        <div className="reference-candidate-preview">
          <ArtworkThumbnail className={c.meta.alpha?'checker':''} frame={{key:c.id,src:media(c.id),title:r.name+' reference candidate',note:'Saved reference candidate',alpha:!!c.meta.alpha}}/>
          <small>{(c.meta as {source?:string}).source==='upload'?'Uploaded image · not generated':Number.isInteger(c.meta.seed)?'Candidate · seed '+c.meta.seed:'Candidate'}</small>
      <StyleLine meta={c.meta} selected={current.renderingStyle}/>
      <RecordedGeneration meta={c.meta as unknown as ImageGenResult['meta']} selectedStyle={current.renderingStyle} approval={c.id===current.chosen_asset_id?'Approved reference':'Not approved'}/>
      {styleOf(c.meta.renderingStyle)==='other'?<small className="warn-text">Made in {c.meta.renderingStyle}; the project now uses {current.renderingStyle}.</small>:styleOf(c.meta.renderingStyle)==='unverified'&&<small className="muted">No recorded style; check it by eye.</small>}
        </div>
        <div className="reference-candidate-content">
          {c.meta.flags?.map((flag,i)=><small key={i}>{flag}</small>)}
          <div className="inline">
            {canApprove&&!owner&&<button className="primary" type="button" disabled={busy||!!work} onClick={()=>void act('Approving reference','/asset-list/'+r.id+'/approve',{resultId:c.id})}>Approve this reference</button>}
          </div>
          <AiAssessment saved={saved} busy={reviewBusy||!!work}
            item={{key:'reference:'+current.id,kind:'reference',name:r.name,resultId:c.id,requirementId:r.id,asked:{direction:r.description??'',prompt:c.meta.positive??'',negative:c.meta.negative??''}}}/>
        </div>
      </div>
    </div>;
    // Main thumbnail: the approved image; otherwise the newest eligible draft (needs approval); otherwise an outdated or invalid image with no approval action.
    const approvedMeta=results.find(c=>c.id===current.chosen_asset_id)?.meta;
    const mainImage=current.chosen_asset_id?{id:current.chosen_asset_id,label:ready?'Approved':'Earlier approved',tone:ready?'good':'neutral',alpha:true}
      :pending[0]?{id:pending[0].id,label:'Draft · Needs approval',tone:'neutral',alpha:!!pending[0].meta.alpha}
      :earlier[0]?{id:earlier[0].id,label:'Outdated or invalid · no approval',tone:'warn',alpha:!!earlier[0].meta.alpha}:null;
    return <article className="reference-review-card" key={r.id}>
      <header><div><small>{r.face_of?'Face reference':labels[r.kind]}</small><h4>{r.name}</h4></div><span className={'pill '+(ready?'good':'neutral')}>{stage}</span></header>
      {unverified&&<small className="warn-text">Style unverified, check it by eye.</small>}
      <p>{owner?'Shares '+owner.name+'’s reference. Changes are approved on '+owner.name+'’s card.':ready?'This approved image can be reused wherever this identity appears.':pending.length?'Review the candidate below, then approve the version you want to use.':r.referenceStale?'The plan’s appearance changed. Keep the old image in history and choose a current reference.':'Copy the prompt, make the picture, then upload it before using this identity in artwork.'}</p>
      {mainImage?<figure className="reference-main-image">
        <ArtworkThumbnail className={mainImage.alpha?'checker':''} frame={{key:mainImage.id,src:media(mainImage.id),title:current.name+' · '+mainImage.label,note:mainImage.label,alpha:mainImage.alpha}}/>
        <figcaption><span className={'pill '+mainImage.tone}>{mainImage.label}</span></figcaption>
        <StyleLine meta={results.find(c=>c.id===mainImage.id)?.meta} selected={current.renderingStyle}/>
      </figure>:<p className="muted reference-no-image">No image yet.</p>}
      {current.chosen_asset_id&&<AiAssessment saved={saved} busy={reviewBusy||!!work}
        item={{key:'reference:'+current.id,kind:'reference',name:r.name,resultId:current.chosen_asset_id,requirementId:r.id,asked:{direction:current.description??'',prompt:approvedMeta?.positive??'',negative:approvedMeta?.negative??''}}}/>}
      {!!pending.length&&<button type="button" className="primary" aria-haspopup="dialog" onClick={()=>setPopup({id:r.id,kind:'review'})}>{pending.length===1?'Review draft (1)':'Review drafts ('+pending.length+')'}</button>}
      {!owner&&<div className="reference-secondary-actions">
        <button type="button" className={!ready&&!pending.length?'primary':undefined} disabled={busy||!!work} onClick={()=>setUploadFor(r.id)}>Upload image</button>
        {uploadFor===r.id&&<ImageUploadDialog title={'Upload Image · '+r.name} subtitle="Character/environment reference"
          upload={(file,onProgress,onXhr)=>uploadReference(r.id,file,onProgress,onXhr)}
          approve={async(candidate,progress)=>{const id=(candidate as {resultId?:string;id?:string}|undefined)?.resultId??(candidate as {id?:string}|undefined)?.id;if(!id)throw new Error('Upload did not return a candidate ID. Review the saved reference before approving.');progress('Approving uploaded reference…');await request('/asset-list/'+r.id+'/approve',{resultId:id});}}
          close={async (uploaded,approved)=>{setUploadFor(null);if(uploaded){await onChange();setNote(r.name+(approved?': uploaded and approved.':': uploaded as a candidate. Review it, then approve the version you want to use.'));}}}/>}
        <button type="button" disabled={busy||!!work} onClick={()=>{armCopy();setPromptWorkspace(r);}}>Copy Prompt</button>
      </div>}
      {ready&&!owner&&r.kind==='character'&&!r.face_of&&!rows.some(x=>x.face_of===r.id)&&<button type="button" disabled={busy||!!work} title="Used for close-up and portrait pictures. Its prompt attaches this approved reference, and it is approved separately." onClick={()=>void act('Adding face reference','/asset-list/'+r.id+'/face',{})}>Add face reference</button>}
      <button type="button" aria-haspopup="dialog" onClick={()=>setPopup({id:r.id,kind:'versions'})}>Version history{r.versions?.length?` (${r.versions.length})`:''}</button>
        {popup?.id===r.id&&popup.kind==='review'&&<Popup title={r.name+' · review draft'} onClose={()=>setPopup(null)}><div className="pending-candidates">{pending.map(c=>candidateCard(c,true))}</div></Popup>}
        {popup?.id===r.id&&popup.kind==='versions'&&<Popup title={r.name+' · version history'} onClose={()=>setPopup(null)}>{r.description&&<p>{r.description}</p>}<label>Share physical identity with<select disabled={busy||!!work} value={r.identity_source??''} onChange={e=>void act('Saving shared identity','/asset-list/'+r.id+'/update',{identitySource:e.target.value||null})}><option value="">Own identity</option>{rows.filter(x=>x.id!==r.id&&x.kind===r.kind&&!x.identity_source&&!x.face_of&&!r.face_of).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label><div className="version-history">{(r.versions??[]).map(v=><div className="version-item" key={v.version}><ArtworkThumbnail frame={{key:v.asset_id,src:media(v.asset_id),title:r.name+' reference version '+v.version,note:'Saved reference version',alpha:false}}/><small>v{v.version}{Number.isInteger(v.metadata.seed)?' · seed '+v.metadata.seed:''}</small><StyleLine meta={v.metadata} selected={r.renderingStyle}/><RecordedGeneration meta={v.metadata} selectedStyle={r.renderingStyle} approval={v.asset_id===r.chosen_asset_id?'Approved reference':'Earlier approval'}/><button type="button" disabled={busy||!!work||!!owner||r.chosen_asset_id===v.asset_id&&!r.referenceStale||styleOf(v.metadata.renderingStyle)==='other'} onClick={()=>void act('Restoring approved reference','/asset-list/'+r.id+'/approve',{resultId:v.asset_id,confirmCurrentIdentity:r.referenceStale===true})}>{r.referenceStale?'Confirm this version matches the current identity':'Restore this reference'}</button></div>)}</div>{!!earlier.length&&<><p className="muted">Identity history: older and invalid candidates</p><div className="pending-candidates">{earlier.map(c=>candidateCard(c,false))}</div></>}</Popup>}
    </article>;
  })}</div>
  {promptWorkspace&&<ReferenceExternalPromptDialog item={promptWorkspace} rows={rows} projectId={projectId} brief={brief} close={()=>setPromptWorkspace(null)} media={media}/>}
 </section>;
}
