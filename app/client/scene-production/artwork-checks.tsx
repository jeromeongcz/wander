import {media} from './production-types.ts';
import type {Production} from './use-production.ts';
import {ArtworkThumbnail} from '../frame-viewer.tsx';

/** Shot readiness and the frame consistency check under the gallery. */
export function ArtworkChecks({production}:{production:Production}){
  const {reviewOnly,sheet,sequence,view,tab,isSceneAssets,scopedShots,rows,scopeReady}=production;
  if(!sheet)return null;
  return <>
      {!reviewOnly&&view==='Visuals'&&<>
        {view==='Visuals'&&isSceneAssets&&<>
          <p className="muted">These are image assets, not rendered video frames.</p>
          <details><summary>Inspect shot readiness</summary>
            {scopeReady.map(q=><p key={q.id}>{scopedShots.find(s=>s.id===q.id)?.title} · {q.ready?'Ready':q.reason}</p>)}
          </details>
        </>}
      </>}
      {!reviewOnly&&((view==='Visuals'&&tab!=='References')||isSceneAssets)&&<>
        {sequence&&<details><summary>Frame consistency check</summary>
          {(()=>{
            const compared=rows.map(row=>row.candidates.find(c=>c.id===row.binding?.original_id&&c.prepared)?.prepared??row.candidates.find(c=>c.prepared)?.prepared).filter(x=>x!==null&&x!==undefined);
            const sizes=compared.map(p=>p.geometry.height/p.geometry.h);
            const repeats=compared.length-new Set(compared.map(p=>p.digest)).size;
            return <><p>{compared.length} of {rows.length} frames available for technical comparison. {repeats>0?repeats+' duplicate prepared frame(s).':'No duplicate prepared frames found.'}
              {sizes.length>1&&Math.max(...sizes)-Math.min(...sizes)>.22?' Large change in subject height across prepared frames; inspect before approving.':''}</p>
              <div className="sequence-gallery">{compared.map((p,i)=><ArtworkThumbnail key={p.asset_id+':'+i} frame={{key:p.asset_id+':'+i,src:media(p.asset_id),title:'Prepared comparison '+(i+1),note:'Prepared artwork',alpha:false}}/>)}</div>
              <small>Technical checks cannot judge artistic or character consistency.</small></>;
          })()}
        </details>}
      </>}
    </>;
}
