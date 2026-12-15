import {media,modelLabel,isApprovedVersion,versionStatus} from './production-types.ts';
import {CompareArtworkVersions,ComparePrecedingState} from './version-compare.tsx';
import type {Production} from './use-production.ts';
import {StyleLine} from '../style-line.tsx';
import {RecordedGeneration} from '../visual-review.tsx';
import {Popup} from '../popup.tsx';
import {currentCandidate} from '../../shared/artwork-lifecycle.ts';
import {ArtworkThumbnail} from '../frame-viewer.tsx';

/** Every saved version of one frame. */
export function VersionHistoryPopup({production}:{production:Production}){
  const {sheet,versions,setVersions,loadOlder,keepVersion,useVersion,busy,prepareBusy,act}=production;
  if(!sheet)return null;
  return <>
        {versions&&<Popup title={versions.title} onClose={()=>setVersions(null)} className="version-popup">
          {versions.row.visualContext?.state&&<p>{versions.row.visualContext.state}</p>}
          {versions.items.length?<div className="version-history">{versions.items.map((c,i)=>{
            const {row}=versions,inUse=isApprovedVersion(row,c),stale=c.outdated||c.sourceOutdated||row.referenceOutdated||!currentCandidate(c);
            return <div className="version-item" key={c.id}>
              <ArtworkThumbnail className={c.alpha?'checker':''} frame={{key:c.id,src:media(c.prepared?.asset_id??c.id),title:versions.title+' '+(i+1),note:'Saved frame version',alpha:!!c.alpha}}/>
              <small>{versionStatus(row,c)} · {modelLabel(c.model)}{Number.isInteger(c.meta?.seed)?' · seed '+c.meta!.seed:''}</small>
              <StyleLine meta={c.meta} selected={sheet?.renderingStyle}/>
              <RecordedGeneration meta={c.meta} selectedStyle={sheet?.renderingStyle} approval={inUse?'Approved artwork':c.prepared?'Prepared candidate':'Unapproved candidate'}/>
              {inUse?<button type="button" disabled>Currently used in the shot</button>:stale?<small className="warn-text">Outdated. Kept for comparison.</small>:c.prepared?
                <button type="button" disabled={busy} onClick={()=>useVersion(row,c)}>Restore this artwork</button>:
                <button type="button" disabled={prepareBusy} onClick={()=>{keepVersion(row,c);void act('Preparing scene asset','/prepare',{fingerprint:row.fingerprint,candidateId:c.id});}}>Prepare for approval</button>}
            </div>;
          })}</div>:<p className="muted">No saved versions yet.</p>}
          {versions.items.length>1&&<CompareArtworkVersions row={versions.row} candidates={versions.items}/>}
          <ComparePrecedingState row={versions.row} use={versions.use} frames={sheet?.assets??[]}/>
          {versions.next&&<button type="button" onClick={()=>void loadOlder(versions.row,versions.use,versions.title,versions.items,versions.next)}>Show older versions</button>}
        </Popup>}
    </>;
}
