import {type Use,type Frame,media,modelLabel,frameVersions,isApprovedVersion,reviewLabel,versionStatus} from './production-types.ts';
import {OpeningVideos} from './opening-videos.tsx';
import type {Production} from './use-production.ts';
import {VersionHistoryPopup} from './version-history-popup.tsx';
import {StyleLine} from '../style-line.tsx';
import {currentCandidate,artworkStatusText} from '../../shared/artwork-lifecycle.ts';
import {ArtworkReview,AiAssessment} from '../artwork-review.tsx';
import {requiredText} from '../../shared/text-layer.ts';
import {ArtworkThumbnail} from '../frame-viewer.tsx';
import {ChevronDown,Image as ImageIcon,Images,Maximize2} from 'lucide-react';
import type {ReactNode} from 'react';

function FrameCardActions({uploadImage,uploadVideo,copyPrompt}:{uploadImage:ReactNode;uploadVideo:ReactNode;copyPrompt:ReactNode}){
  return <div className="frame-card-actions">
    <div className="reference-secondary-actions frame-card-secondary-actions">
      {uploadImage}{uploadVideo}{copyPrompt}
    </div>
  </div>;
}

/** Saved versions of every frame in the selection. */
export function ArtworkGallery({production}:{production:Production}){
  const {project,jobs,refresh,sheet,setWork,assetStatus,setAssetStatus,selectedCandidates,contactSheet,setContactSheet,showOriginal,setShowOriginal,scene,shot,sequence,view,isSceneAssets,history,setViewing,setLookReview,setLettering,savedReviews,closeMenu,viewPrompt,upload,setImageDialogFor,setVideoDialogFor,videoRefresh,setVideoRefresh,reload,setVersions,openVersionHistory,busy,reviewBusy,prepareBusy,scope,scopedShots,rows,chosenShot,selectedAction,selectedActionStatus,covered,waitingKeys,approved,scopeTitle,assetEntries,stateSeconds,frameTime,videoPreviews,setVideoPreviews,openingRow,openingCurrent,openingApproved,shownAssets,galleryEntries,selectedNeedPreparation,hiddenVersionRows,selectCandidate,prepareSelected,retryPreparation,previewSelectedMovement,inspectShotComposition,refNeeds,act,approveArtwork}=production;
  if(!sheet)return null;
  function galleryFrameActions(row:Frame,use:Use,name:string){
    const isOpeningRow=!!sheet?.openingFrameApproval?.openings?.some(item=>item.fingerprint===row.fingerprint);
    const isKeyframeRow=!isOpeningRow&&!!row.fullFrame;
    const shown=row.candidates.length>0;
    const drafts=frameVersions(row,history[row.fingerprint]?.items).filter(c=>currentCandidate(c)&&!isApprovedVersion(row,c)&&!row.referenceOutdated);
    return <>
              {!shown&&!videoPreviews[row.fingerprint]&&<div className="popup-toggle">AI review <span className="pill neutral">No picture yet</span></div>}
              {!!drafts.length&&!videoPreviews[row.fingerprint]&&<button type="button" className="primary" onClick={()=>setVersions({row,use,title:name+' · Review drafts ('+drafts.length+')',items:drafts,next:null})}>Review {drafts.length===1?'draft':'drafts'} ({drafts.length})</button>}
              {/* Every frame, layered ones included, can take an uploaded picture and give its prompt. */}
              <FrameCardActions
                uploadImage={<button type="button" className={!shown?'primary':undefined} disabled={busy||!!upload} onClick={()=>setImageDialogFor(row.fingerprint)}>Upload Image</button>}
                uploadVideo={(isOpeningRow||isKeyframeRow)&&<button type="button" disabled={busy||!!upload} onClick={()=>setVideoDialogFor(row.fingerprint)}>Upload Video</button>}
                copyPrompt={<details className="copy-menu frame-copy-menu">
                  <summary aria-haspopup="menu"><Images size={15}/> Copy Prompt <ChevronDown size={15}/></summary>
                  <div className="copy-menu-items" role="menu">
                    <button type="button" role="menuitem" disabled={busy||!!upload} onClick={e=>{closeMenu(e);void viewPrompt(name,row.fingerprint,'image');}}>Copy Image Prompt</button>
                    {isOpeningRow&&<button type="button" role="menuitem" disabled={busy||!!upload} onClick={e=>{closeMenu(e);void viewPrompt(name,row.fingerprint,'video','opening');}}>Copy Video Prompt · Opening Interval</button>}
                    {isOpeningRow&&<button type="button" role="menuitem" disabled={busy||!!upload} onClick={e=>{closeMenu(e);void viewPrompt(name,row.fingerprint,'video','shot');}}>Copy Video Prompt · Entire Shot</button>}
                    {isKeyframeRow&&<button type="button" role="menuitem" disabled={busy||!!upload} onClick={e=>{closeMenu(e);void viewPrompt(name,row.fingerprint,'video','keyframe');}}>Copy Video Prompt · Keyframe Interval</button>}
                  </div>
                </details>}
              />

      <button type="button" aria-haspopup="dialog" onClick={()=>openVersionHistory(row,use,name)}>Version history{row.candidateCount?` (${row.candidateCount})`:""}</button>
    </>;
  }
  function frameMediaPreview(row:Frame,use:Use,fallback:ReactNode){
    const isOpeningRow=!!sheet?.openingFrameApproval?.openings?.some(item=>item.fingerprint===row.fingerprint);
    const isKeyframeRow=!isOpeningRow&&!!row.fullFrame;
    return (isOpeningRow||isKeyframeRow)?<OpeningVideos pictureApproved={row.lifecycle.approved} onCoverageWork={working=>setWork(working?'Switching video coverage':'')} compact fallback={fallback} onPreviewChange={video=>setVideoPreviews(prior=>prior[row.fingerprint]===video?prior:{...prior,[row.fingerprint]:video})} frameLabel={(isOpeningRow?'Opening Frame':'Keyframe')+' · '+frameTime(use,row).toFixed(2)+' s'} project={project.id} fingerprint={row.fingerprint} kind={isOpeningRow?'opening':'keyframe'} shotId={use.shotId} animated={!!row.fullFrame} hasDialogue={scopedShots.find(shot=>shot.id===use.shotId)?.sequences.some(sequence=>(sequence.kind==='dialogue'||sequence.kind==='narration')&&sequence.method==='audio')??false} refreshSignal={videoRefresh[row.fingerprint]??0} busy={busy||!!upload} onChanged={()=>{setVideoRefresh(prior=>({...prior,...Object.fromEntries((sheet?.assets??[]).filter(frame=>frame.uses.some(item=>item.shotId===use.shotId)).map(frame=>[frame.fingerprint,(prior[frame.fingerprint]??0)+1]))}));void reload();refresh();}}/>:fallback;
  }
  return <>
      {isSceneAssets&&<section className="scene-assets-gallery" aria-label="Scene Assets gallery">
        <header className="scene-assets-head">
          <span className="frame-shelf-icon"><Images size={20} aria-hidden="true"/></span>
          <div><h3>Artwork &amp; Keyframes</h3><p className="muted">{scopeTitle} · {covered?`${covered} frames covered by video · ${approved} saved images approved`:`${approved} of ${rows.length} required frames approved`} · {shownAssets.length} saved {shownAssets.length===1?'version':'versions'}</p></div>
        </header>
        <div className="scene-assets-toolbar">
          <div className="segments" role="group" aria-label="Asset status">
            {(['all','approved','draft','prepare','review','correction','outdated','redo'] as const).map(state=><button type="button" key={state} aria-pressed={assetStatus===state} onClick={()=>{setAssetStatus(state);setViewing('');}}>
              {({all:'All',approved:'Approved',draft:'Drafts',prepare:'Needs preparation',review:'Needs review',correction:'Needs correction',outdated:'Outdated',redo:'Redo'})[state]}
            </button>)}
          </div>
          <small className="muted">Status filters apply to saved versions. Batch actions use the Scene, Shot and Sequence selection above.</small>
          <div className="inline scene-assets-batch" aria-label="Batch artwork actions">
            <ArtworkReview projectId={project.id} scene={scene} jobs={jobs} busy={reviewBusy} version={sheet} only="frames" toolbarOnly inline/>
            <button type="button" disabled={busy||!rows.some(a=>a.lifecycle.canPrepare)} onClick={()=>void act('Preparing frames','/prepare',scope)}>Prepare frames</button>
            <button type="button" disabled={!selectedNeedPreparation.length||busy} onClick={()=>prepareSelected()}>Prepare selected ({selectedNeedPreparation.length})</button>
            <button type="button" disabled={!shownAssets.length} aria-pressed={contactSheet} onClick={()=>setContactSheet(v=>!v)}>{contactSheet?'Hide contact sheet':'Contact sheet'}</button>
            <button type="button" disabled={!shownAssets.some(e=>e.candidate.prepared)} aria-pressed={showOriginal} onClick={()=>setShowOriginal(v=>!v)}>{showOriginal?'Show prepared':'Compare original / prepared'}</button>
            {!!sheet.failedPreparation?.items.length&&<button type="button" disabled={busy} onClick={()=>retryPreparation()}>
              Retry failed preparation ({sheet.failedPreparation.items.length})
            </button>}
            {selectedAction&&chosenShot&&<button type="button" disabled={busy} onClick={previewSelectedMovement}>Preview action in shot</button>}
            {(chosenShot||scopedShots.length===1)&&<button type="button" disabled={busy} onClick={inspectShotComposition}>Inspect shot composition</button>}
          </div>
        </div>
        {contactSheet&&<div className="scene-contact-sheet" role="region" aria-label="Artwork contact sheet">
          {shownAssets.map(({row,candidate:c,name,key},i)=><figure key={row.fingerprint+':'+c.id}>
            <button type="button" className="artwork-thumbnail" aria-label={`View ${name} contact sheet image ${i+1} full size`} onClick={()=>setViewing(key)}><img loading="lazy" decoding="async" src={media(showOriginal?c.id:c.prepared?.asset_id??c.id)} alt=""/><span className="frame-zoom"><Maximize2 size={14} aria-hidden="true"/></span></button>
            <figcaption>{i+1}. {name}{c.prepared?' · Prepared':''}</figcaption>
          </figure>)}
        </div>}
        {selectedAction&&<div className="soft-details" role="region" aria-label="Selected action production">
          <strong>{selectedAction.name}</strong> · {selectedAction.productionMethod}
          <p className="muted">Planned {selectedAction.visualStates?.length??selectedActionStatus?.artworks??0} · With a picture {new Set(sheet.assets.flatMap(row=>row.candidates.length?row.uses.filter(use=>use.actionId===selectedAction.id).map(use=>use.actionFrame):[])).size} · Approved {new Set(sheet.assets.flatMap(row=>row.lifecycle.approved?row.uses.filter(use=>use.actionId===selectedAction.id).map(use=>use.actionFrame):[])).size}</p>
          {selectedAction.visualStates?.map((state,index)=>{
            const artwork=sheet.assets.find(row=>row.uses.some(use=>use.actionId===selectedAction.id&&use.actionFrame===index));
            const status=artwork?artworkStatusText(artwork.lifecycle):'Planned';
            const candidate=artwork?.candidates.find(c=>isApprovedVersion(artwork,c))??artwork?.candidates.find(currentCandidate)??artwork?.candidates[0];
            return <div key={state.id} className="soft-details">
              <strong>State {index+1} · {state.at}s</strong><p>{state.description}</p>
              {candidate&&<ArtworkThumbnail frame={{key:candidate.id,src:media(candidate.prepared?.asset_id??candidate.id),originalSrc:media(candidate.id),preparedSrc:candidate.prepared?media(candidate.prepared.asset_id):undefined,title:selectedAction.name+' state '+(index+1),note:status,alpha:candidate.alpha}}/>}
              <small>{status}</small>{state.prompt&&<p className="muted">Image prompt · {state.prompt}</p>}
            </div>;
          })}
          {selectedActionStatus?.reason&&<p className="warn-text" role="status">{selectedActionStatus.reason}</p>}
        </div>}
        {sheet.preparationResults&&<p className="muted" role="status">
          Latest preparation batch: {sheet.preparationResults.items.filter(x=>x.state==='completed').length}/{sheet.preparationResults.items.length} prepared, {sheet.preparationResults.items.filter(x=>x.state==='failed').length} failed.
          {sheet.preparationResults.items.find(x=>x.state==='failed')?.detail?' '+sheet.preparationResults.items.find(x=>x.state==='failed')?.detail:''}
        </p>}
        {!!sheet.failedPreparation?.items.length&&<p className="muted" role="status">
          {sheet.failedPreparation.items.length} preparation item(s) failed. {sheet.failedPreparation.items[0]?.detail??'See job details.'}
        </p>}
        {!shownAssets.length&&<p className="frame-shelf-empty"><ImageIcon size={21} aria-hidden="true"/> {assetEntries.length?'No images match these filters.':'No saved artwork in this selection yet.'}</p>}
        {scene&&sheet&&<p className="scene-gallery-head"><strong>{sheet.shots.find(q=>q.sceneId===scene)?.sceneTitle}</strong><small>{sheet.shots.filter(q=>q.sceneId===scene).reduce((n,q)=>n+q.seconds,0)}s · {sheet.shots.filter(q=>q.sceneId===scene).length} shots</small></p>}
        <div className="sequence-gallery frame-grid scene-assets-grid" data-format={project.format}>
          {galleryEntries.map(entry=>{
            const {row,use}=entry;
            const frameId='gallery-frame-'+row.fingerprint;
            if(!entry.candidate){
            const parent=scopedShots.find(q=>q.id===use.shotId);
            const at=stateSeconds(use,row,false),waiting=waitingKeys.has(row.fingerprint),referenceBlocked=refNeeds.some(r=>r.frames.includes(row.fingerprint));
            return <article id={frameId} tabIndex={-1} key={'missing:'+row.fingerprint} className="frame-card v2-missing-frame" aria-label={parent?.title+' · missing keyframe '+(use.frame+1)}>
              {frameMediaPreview(row,use,<div className="frame-thumb"><div className="v2-missing-picture"><ImageIcon size={26}/><span>{row.covered?'Covered by active video':'Missing artwork'}</span></div><span className="frame-n">Frame {use.frame+1}{at!=null&&<> · {at} s</>}</span></div> )}
              <div className="frame-info"><strong>{parent?.title??row.role}</strong></div>
              {galleryFrameActions(row,use,parent?.title??row.role)}
              {(waiting||referenceBlocked)&&<small role="status">{waiting?'Approve the opening artwork first.':'Resolve required references first.'}</small>}
            </article>;
            }
            const {candidate:c,key,parent,name,approved:isApproved}=entry;
            return <article id={frameId} tabIndex={-1} key={key} className={'frame-card'+(isApproved?' is-approved':'')} aria-label={`${name} frame ${use.frame+1} · ${isApproved?'Approved':c.outdated?'Earlier reference':c.sourceOutdated||row.referenceOutdated?'Outdated':'Draft'}`}>
          {frameMediaPreview(row,use,<div className={'frame-thumb'+(c.alpha?' checker':'')}>
            <button type="button" className="frame-open" aria-label={`View ${name} frame ${use.frame+1} full size`} onClick={()=>setViewing(key)}>
              <img loading="lazy" src={media(showOriginal?c.id:c.prepared?.asset_id??c.id)} alt=""/><span className="frame-zoom"><Maximize2 size={14} aria-hidden="true"/></span>
            </button>
            <span className="frame-n">Frame {use.frame+1}{stateSeconds(use,row,false)!=null&&<> · {stateSeconds(use,row,false)} s</>}</span>
          </div> )}
          {!videoPreviews[row.fingerprint]&&<label className="scene-asset-select"><input type="checkbox" checked={selectedCandidates[row.fingerprint]===c.id} disabled={busy||!currentCandidate(c)||row.referenceOutdated} onChange={e=>selectCandidate(row,c,e.target.checked)}/> Select version for batch preparation</label>}
          <div className="frame-info"><strong>{name}</strong>
            {!videoPreviews[row.fingerprint]&&<div className="frame-tags">
              <span className={'vi-pill '+(isApproved?'approved':c.outdated?'':'locked')}>{isApproved?'Approved':c.outdated?'Earlier reference':c.sourceOutdated||row.referenceOutdated?'Outdated':'Draft'}</span>
              <small>{modelLabel(c.model)}{!isApproved&&!c.outdated?' · '+versionStatus(row,c):''}</small><StyleLine meta={c.meta} selected={sheet.renderingStyle}/>{c.visualReviewBasis&&<small>{reviewLabel(c)}</small>}
            </div>}
          </div>
          <div className="scene-asset-actions">
            {/* Lettering: a word or sign the plan asks for can be checked and placed on any saved full picture. */}
            {!videoPreviews[row.fingerprint]&&!row.alpha&&!c.outdated&&!c.sourceOutdated&&!row.referenceOutdated&&<>
              {c.meta?.textLayer?<small>Text added: {c.meta.textLayer.boxes.map(b=>'“'+b.text+'”').join(', ')}</small>:requiredText(row.compiler?.visibleText)&&<small className="warn-text">Must show “{requiredText(row.compiler?.visibleText)}”. Check the lettering before approval.</small>}
              <button type="button" disabled={busy||!!upload} onClick={()=>setLettering({fingerprint:row.fingerprint,source:c.meta?.textLayer?.source??c.id,boxes:c.meta?.textLayer?.boxes,wording:requiredText(row.compiler?.visibleText),title:`${name} frame ${use.frame+1}`})}>{c.meta?.textLayer?'Edit text':'Add text'}</button>
            </>}
            {!videoPreviews[row.fingerprint]&&row.fullFrame&&!c.outdated&&!c.sourceOutdated&&!row.referenceOutdated&&c.visualReviewBasis&&<button type="button" disabled={busy} onClick={()=>setLookReview({fingerprint:row.fingerprint,candidateId:c.id,basis:c.visualReviewBasis!,required:c.requiredVisualCriteria??[],initial:c.visualReview?.checks})}>Review look</button>}
            {!videoPreviews[row.fingerprint]&&!c.outdated&&view==='Visuals'&&<AiAssessment saved={savedReviews} busy={reviewBusy} context={row.visualContext?.state&&<p className="asset-state"><strong>State {use.frame+1}</strong> · {row.visualContext.state}</p>} item={{key:'frame:'+row.fingerprint,kind:'frame',name:sheet?.shots.find(q=>q.id===use.shotId)?.title??name,resultId:c.id,frame:use.frame,asked:{direction:row.prompt??'',prompt:c.meta?.positive??'',negative:c.meta?.negative??''}}}/>}
            {!videoPreviews[row.fingerprint]&&(!isApproved||row===openingRow&&!openingApproved&&c.id===openingCurrent?.id)&&currentCandidate(c)&&!row.referenceOutdated&&(c.prepared?<button type="button" className="primary" disabled={busy} onClick={()=>approveArtwork(row,c)}>Approve</button>:<button type="button" disabled={prepareBusy} onClick={()=>void act('Preparing scene asset','/prepare',{fingerprint:row.fingerprint,candidateId:c.id})}>Prepare for approval</button>)}
            {!videoPreviews[row.fingerprint]&&!!sheet.failedPreparation?.items.some(x=>x.fingerprint===row.fingerprint&&x.candidateId===c.id)&&<button type="button" disabled={busy} onClick={()=>retryPreparation([row.fingerprint])}>Retry this item</button>}

            {galleryFrameActions(row,use,name)}
          </div>
        </article>;
          })}</div>
        <VersionHistoryPopup production={production}/>
        {!!hiddenVersionRows.length&&<div className="inline" role="group" aria-label="Earlier versions outside the current filters">
          {hiddenVersionRows.map(row=>{
            const use=row.uses.find(u=>(!scene||scene===u.sceneId)&&(!shot||shot===u.shotId)&&(!sequence||sequence===u.sequenceId));
            const name=scopedShots.find(q=>q.id===use?.shotId)?.sequences.find(q=>q.id===use?.sequenceId)?.name??row.role;
            return use&&<button key={row.fingerprint} type="button" aria-haspopup="dialog" onClick={()=>openVersionHistory(row,use,name)}>Version history · {name} · frame {use.frame+1}</button>;
          })}
        </div>}
      </section>}
    </>;
}
