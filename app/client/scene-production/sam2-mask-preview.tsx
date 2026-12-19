import {useState} from 'react';

type MaskPreviewSource={sourceAssetId:string;maskAssetId:string;sourceVideoId?:string|null};
const assetUrl=(id:string)=>'/api/assets/'+encodeURIComponent(id);

/** Inspect the actual mask against its source without changing either asset. */
export function Sam2MaskPreview({mask}:{mask:MaskPreviewSource}){
  const [open,setOpen]=useState(false);
  const [view,setView]=useState<'overlay'|'source'|'mask'>('overlay');
  return <div className="sam2-inspector">
    <button type="button" aria-expanded={open} onClick={()=>setOpen(!open)}>{open?'Close mask inspector':'Inspect mask'}</button>
    {open&&<div className="sam2-inspector-body">
      {mask.sourceVideoId?<><p className="muted">This mask belongs to a video frame. The mask is shown on its own here.</p>
        <img className="sam2-inspector-mask" src={assetUrl(mask.maskAssetId)} alt="Video frame subject mask"/></>
      :<>
        <div className="sam2-view-switch" role="group" aria-label="Mask preview view">
          {(['overlay','source','mask'] as const).map(option=><button type="button" key={option} aria-pressed={view===option} onClick={()=>setView(option)}>{option==='overlay'?'Overlay':option==='source'?'Original':'Mask only'}</button>)}
        </div>
        {view==='mask'?<img className="sam2-inspector-mask" src={assetUrl(mask.maskAssetId)} alt="Subject mask only"/>
          :<div className="sam2-inspector-image">
            <img src={assetUrl(mask.sourceAssetId)} alt="Original artwork"/>
            {view==='overlay'&&<span aria-hidden="true" className="sam2-inspector-tint" style={{maskImage:'url("'+assetUrl(mask.maskAssetId)+'")',WebkitMaskImage:'url("'+assetUrl(mask.maskAssetId)+'")'}}/>}
          </div>}
        {view==='overlay'&&<small className="muted">Purple shows the selected area. Check the edges before approving.</small>}
      </>}
    </div>}
  </div>;
}
