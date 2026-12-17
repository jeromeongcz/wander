import {media,frameVersions,versionStatus} from './production-types.ts';
import type {Production} from './use-production.ts';
import {Popup} from '../popup.tsx';
import {BatchImageUploadDialog} from '../batch-image-upload.tsx';
import {ShotPromptDialog} from '../shot-prompt-dialog.tsx';
import {unlistedCast} from '../../shared/shot-references.ts';
import {visualReviewCriteria} from '../../shared/visual-review.ts';
import {LookReview} from '../visual-review.tsx';
import {VersionHistoryPopup} from './version-history-popup.tsx';
import {ImageUploadDialog,VideoUploadDialog} from '../upload-dialogs.tsx';
import {referenceTargets,ReferencePromptDialog} from '../reference-prompt-dialog.tsx';
import {TextOverlayDialog} from '../text-overlay.tsx';
import {FrameViewer} from '../frame-viewer.tsx';
import {ComputeConfirmDialog} from '../ai-confirm.tsx';
import {Check} from 'lucide-react';
import {uploadOpeningImage,uploadReference,uploadFrameVideo,request} from '../api.ts';
import {approveUploaded} from '../../shared/approve-uploaded.ts';

/** Upload, prompt, review and picture dialogs opened from any workspace. */
export function ProductionDialogs({production}:{production:Production}){
  const {project,refresh,sheet,setError,setStatus,showOriginal,history,viewing,setViewing,reviewOpening,setReviewOpening,lookReview,setLookReview,asking,setAsking,lettering,setLettering,imageDialogFor,setImageDialogFor,videoDialogFor,setVideoDialogFor,setVideoRefresh,reload,busy,scopedShots,rows,setExternalShot,flash,setFlash,referencePrompt,setReferencePrompt,referenceUploadOpen,setReferenceUploadOpen,workShot,openingRow,batchUploadOpen,setBatchUploadOpen,shotPromptRows,shotPromptStates,shotPromptOpen,setShotPromptOpen,openingCurrent,openingReused,shotFileId,shotReferenceList,uploadTargets,sceneShots,scenePromptOpen,setScenePromptOpen,sceneUploadOpen,setSceneUploadOpen,sceneRun,shownAssets,pictures,act}=production;
  function frameUploadDialog(){
    const row=sheet?.assets.find(row=>row.fingerprint===(imageDialogFor??videoDialogFor));
    if(!row)return null;
    const use=row.uses[0];
    const name=sheet?.shots.find(shot=>shot.id===use?.shotId)?.sequences.find(sequence=>sequence.id===use?.sequenceId)?.name??row.role;
    const isOpeningRow=!!sheet?.openingFrameApproval?.openings?.some(item=>item.fingerprint===row.fingerprint);
    return <>
              {imageDialogFor===row.fingerprint&&<ImageUploadDialog title={'Upload Image · '+name} subtitle={isOpeningRow?'Opening frame':row.fullFrame?'Keyframe':'Frame'}
                upload={(file,onProgress,onXhr)=>uploadOpeningImage(project.id,row.fingerprint,file,onProgress,onXhr)}
                approve={async(candidate,progress)=>{const id=(candidate as {id?:string}|undefined)?.id;if(!id)throw new Error('Upload did not return a candidate ID. Review the saved image before approving.');let detail='Review required.';const outcome=await approveUploaded([{key:row.fingerprint,id}],{projectId:project.id,request,report:(_key,message)=>{detail=message;progress(message);},progress:(_done,_total,label)=>progress(label)});if(outcome.approved!==1)throw new Error(detail);}}
                close={async (uploaded,approved)=>{setImageDialogFor(null);if(uploaded){await reload();refresh();setStatus(approved?'Image uploaded and approved.':isOpeningRow?'Opening image saved as a candidate. Prepare and approve it before use. The original file is kept.':'Frame imported as a candidate. Prepare and approve it before use.');}}}/>}
              {videoDialogFor===row.fingerprint&&<VideoUploadDialog target={{project:project.id,fingerprint:row.fingerprint,kind:isOpeningRow?'opening':'keyframe',coverageChoice:isOpeningRow,
                hasDialogue:scopedShots.find(q=>q.id===row.uses?.[0]?.shotId)?.sequences.some(s=>(s.kind==='dialogue'||s.kind==='narration')&&s.method==='audio')??false,
                upload:(file,coverage,keepAudio,onProgress,onXhr)=>uploadFrameVideo(project.id,row.fingerprint,isOpeningRow?'opening':'keyframe',coverage,file,onProgress,keepAudio,onXhr)}}
                close={(uploaded,approved)=>{setVideoDialogFor(null);if(uploaded){setVideoRefresh(v=>({...v,[row.fingerprint]:(v[row.fingerprint]??0)+1}));setStatus(approved?'Video uploaded and approved. Choose it for production separately.':'Video saved as a candidate. Approve it to record it; approval does not change production.');}}}/>}
    </>;
  }
  return <>
    {frameUploadDialog()}
    <VersionHistoryPopup production={production}/>
    {referencePrompt&&<ReferencePromptDialog project={project} rows={sheet?.references??[]} renderingStyle={sheet?.renderingStyle} artisticDirection={sheet?.artisticDirection} scope={referencePrompt} close={()=>setReferencePrompt(null)}/>}
    {referenceUploadOpen&&<BatchImageUploadDialog frames={referenceTargets(sheet?.references??[])} projectId={project.id} upload={(key,file)=>uploadReference(key.slice(4),file,()=>{})} close={async(uploaded,approved)=>{setReferenceUploadOpen(false);if(uploaded>0){await reload();refresh();setStatus(approved===uploaded?`${approved} ${approved===1?'reference':'references'} uploaded and approved.`:`${uploaded} ${uploaded===1?'reference':'references'} saved as candidates${approved?`, ${approved} approved`:''}. Review and approve the others before use.`);}}}/>}
    {batchUploadOpen&&workShot&&<BatchImageUploadDialog shot={shotFileId} frames={uploadTargets} openingKey={openingRow?.fingerprint} upload={(key,file)=>key.startsWith('ref:')?uploadReference(key.slice(4),file,()=>{}):uploadOpeningImage(project.id,key,file,()=>{},()=>{})} close={async(uploaded,approved)=>{setBatchUploadOpen(false);setExternalShot('');if(uploaded>0){await reload();refresh();setStatus(approved===uploaded?`${approved} ${approved===1?'image':'images'} uploaded and approved.`:`${uploaded} ${uploaded===1?'image':'images'} saved as candidates${approved?`, ${approved} approved`:''}. Prepare and approve the others before use.`);}}}/>}
    {flash&&<div className="job-toasts copy-flash" role="status"><div className="job-toast ok"><Check size={20} aria-hidden="true"/><strong>{flash}</strong></div></div>}
    {sceneUploadOpen&&sceneShots.length>0&&<BatchImageUploadDialog scene={{projectId:project.id,scene:sceneRun.number}} frames={sceneRun.targets} openings={sceneRun.openings} upload={(key,file)=>key.startsWith('ref:')?uploadReference(key.slice(4),file,()=>{}):uploadOpeningImage(project.id,key,file,()=>{},()=>{})} close={async(uploaded,approved)=>{setSceneUploadOpen(false);if(uploaded>0){await reload();refresh();setStatus(approved===uploaded?`${approved} ${approved===1?'image':'images'} uploaded and approved.`:`${uploaded} ${uploaded===1?'image':'images'} saved as candidates${approved?`, ${approved} approved`:''}. Prepare and approve the others before use.`);}}}/>}
    {scenePromptOpen&&sceneShots.length>0&&<ShotPromptDialog scene onCopied={setFlash} title={sceneRun.title} seconds={sceneRun.seconds} aspectRatio={project.format} style={sheet?.renderingStyle??'Not set'} states={sceneRun.states}
      options={{aspectRatio:project.format,renderingStyle:sheet?.renderingStyle??undefined,artisticDirection:sheet?.artisticDirection,projectName:project.title,sceneTitle:sceneRun.title,seconds:sceneRun.seconds,files:{projectId:project.id,scene:sceneRun.number,shot:1}}}
      missing={sceneRun.missing} openingApproved={false} references={sceneRun.references} unlisted={sceneRun.unlisted} close={()=>setScenePromptOpen(false)}/>}
    {shotPromptOpen&&workShot&&<ShotPromptDialog onCopied={setFlash} title={workShot.title} seconds={workShot.seconds} aspectRatio={project.format} style={sheet?.renderingStyle??'Not set'} states={shotPromptStates}
      options={{aspectRatio:project.format,renderingStyle:sheet?.renderingStyle,artisticDirection:sheet?.artisticDirection,projectName:project.title,sceneTitle:workShot.sceneTitle,shotTitle:workShot.title,seconds:workShot.seconds,files:shotFileId}}
      missing={shotPromptRows.flatMap(({row},index)=>row.covered||row.lifecycle.hasArtwork?[]:[index])} openingApproved={openingReused} references={shotReferenceList} unlisted={unlistedCast(workShot.cast??[],sheet?.references??[])}
      close={()=>{setShotPromptOpen(false);setExternalShot('');}}/>}
    {lookReview&&<Popup title="Review look" onClose={()=>setLookReview(null)} className="big-image"><LookReview busy={busy} required={lookReview.required} initial={lookReview.initial} onClose={()=>setLookReview(null)}
      onSave={(checks,notes)=>{const pick=lookReview;setLookReview(null);void act('Saving look review','/visual-review',{fingerprint:pick.fingerprint,candidateId:pick.candidateId,basis:pick.basis,checks,notes,confirm:true});}}
/></Popup>}
    {openingRow&&openingCurrent&&reviewOpening===openingCurrent.id&&<Popup title="Review Opening Frame" onClose={()=>setReviewOpening('')} className="big-image">
      <div className="big-frame"><img src={media(openingCurrent.prepared?.asset_id??openingCurrent.id)} alt="Opening artwork prepared for approval"/></div>
      <p>Check the composition, framing, and visible details against the planned opening.</p>
      {openingRow.visualContext?.state&&<p className="muted">{openingRow.visualContext.state}</p>}
      <button type="button" className="primary" disabled={busy} onClick={()=>{
        const required=openingCurrent.requiredVisualCriteria??[];
        const checks=Object.fromEntries(visualReviewCriteria.map(criterion=>[criterion.id,criterion.optional&&!required.includes(criterion.id)?'not-applicable':'pass']));
        setReviewOpening('');
        void act('Saving opening frame review','/visual-review',{fingerprint:openingRow.fingerprint,candidateId:openingCurrent.id,
          basis:openingCurrent.visualReviewBasis,checks,notes:'Opening artwork reviewed and accepted.',confirm:true});
      }}>Accept Opening Frame</button>
    </Popup>}
    {viewing&&(()=>{
      if(viewing.startsWith('gallery:')){
        const frames=shownAssets.map(({candidate:c,key,name,use,row})=>({key,src:media(showOriginal?c.id:c.prepared?.asset_id??c.id),originalSrc:media(c.id),preparedSrc:c.prepared?media(c.prepared.asset_id):undefined,title:`${name} · frame ${use.frame+1}`,note:versionStatus(row,c),alpha:c.alpha}));
        return <FrameViewer frames={frames} at={viewing} change={setViewing}/>;
      }
      const [fingerprint,version]=viewing.split(':');
      const row=rows.find(r=>r.fingerprint===fingerprint),picture=pictures.find(p=>p.key===fingerprint);
      const versions=version&&row?frameVersions(row,history[row.fingerprint]?.items).map((c,i)=>({
        key:fingerprint+':'+c.id,src:media(c.prepared?.asset_id??c.id),originalSrc:media(c.id),preparedSrc:c.prepared?media(c.prepared.asset_id):undefined,title:(picture?.title??'Frame')+' · saved image '+(i+1),note:versionStatus(row,c),alpha:row.alpha,
      })):pictures;
      return <FrameViewer frames={versions} at={viewing} change={setViewing}/>;
    })()}
    {lettering&&<TextOverlayDialog projectId={project.id} {...lettering} onCancel={()=>setLettering(null)}
      onSaved={()=>{setLettering(null);setStatus('Picture with text saved as a new version. Prepare and approve it before use.');void reload().then(refresh).catch(e=>setError(e.message));}}/>}
    {asking&&<ComputeConfirmDialog title={asking.title} lines={asking.lines} confirm={asking.confirm} onCancel={()=>setAsking(null)} onConfirm={()=>{const run=asking.run;setAsking(null);run();}}/>}
    </>;
}
