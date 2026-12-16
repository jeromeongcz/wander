import type {Production} from './use-production.ts';
import {ReferenceWorkspace} from '../reference-workspace.tsx';
import {ExternalGenerationPanel} from '../external-generation-panel.tsx';
import {missingApproval} from '../reference-prompt-dialog.tsx';
import {ArtworkReview} from '../artwork-review.tsx';

/** The reference cards, with the external generation routes. */
export function SceneReferences({production}:{production:Production}){
  const {project,jobs,refresh,reviewOnly,onWorkChange,planning,referenceFocus,setReferenceFocus,showAllReferences,setShowAllReferences,sheet,setStatus,scene,view,tab,setReferenceAction,savedReviews,reload,busy,reviewBusy,scopedShots,externalPick,setExternalPick,setReferencePrompt,setReferenceUploadOpen,referenceRows,openExternalShot,externalShots,setBatchUploadOpen,setShotPromptOpen,displayRefNeeds,galleryReferences}=production;
  if(!sheet)return null;
  return <>
      {!reviewOnly&&view==='Visuals'&&<>
        {tab==='References'&&<>
          {!reviewOnly&&(externalShots.length>0||referenceRows.length>0)&&<ExternalGenerationPanel busy={busy}
            shots={externalShots} shotId={externalShots.find(q=>q.id===externalPick)?.id??externalShots[0]?.id??''} pickShot={setExternalPick}
            copyShot={()=>openExternalShot(setShotPromptOpen)} uploadShot={()=>openExternalShot(setBatchUploadOpen)}
            references={{total:referenceRows.length,missing:referenceRows.filter(missingApproval).length}}
            copyMissing={()=>setReferencePrompt({mode:'missing',group:'all'})} copyAll={()=>setReferencePrompt({mode:'all',group:'all'})} uploadReferences={()=>setReferenceUploadOpen(true)}/>}
          <div className="reference-workflow-banner">
            <div><strong>{showAllReferences||!scene?'Project reference artwork':(planning?.scenes.find(s=>s.id===scene)?.title??scopedShots[0]?.sceneTitle??'Selected scene')+' · Reference artwork'}</strong>
              <p>{displayRefNeeds.length?'Add a picture for each required reference below, then approve it.':'Review reference artwork, then open Scene Keyframes when you are ready.'}</p></div>
            {(!!referenceFocus.length||!!scene&&!showAllReferences)&&<button type="button" onClick={()=>{setReferenceFocus([]);setShowAllReferences(true);}}>Show all references</button>}
            {scene&&showAllReferences&&<button type="button" onClick={()=>{setReferenceFocus([]);setShowAllReferences(false);}}>Show only scene references</button>}
            {scene&&!showAllReferences&&!galleryReferences.length&&<small>No linked reference images in this scene. Check any unresolved requirements above.</small>}
            <ArtworkReview projectId={project.id} scene="" jobs={jobs} busy={reviewBusy} version={sheet} only="references" toolbarOnly labels={false}/>
          </div>
          <ReferenceWorkspace brief={{name:project.title,aspectRatio:project.format,renderingStyle:sheet.renderingStyle,artisticDirection:sheet.artisticDirection}} projectId={project.id} rows={galleryReferences} focusIds={referenceFocus} results={sheet.referenceCandidates} busy={busy} reviewBusy={reviewBusy} saved={savedReviews} onWorkChange={onWorkChange?setReferenceAction:undefined} onChange={async()=>{setStatus('');await reload();refresh();}}/>
        </>}
      </>}
    </>;
}
