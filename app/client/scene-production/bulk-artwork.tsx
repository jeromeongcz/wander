import type {Production} from './use-production.ts';
import {CheckCheck,Wand2} from 'lucide-react';

/** Prepare all and approve all for the current selection. */
export function BulkArtwork({production}:{production:Production}){
  const {setAsking,busy,prepareBusy,scope,rows,act}=production;
  // Every picture in the current selection at once. The server leaves out pictures marked as needing correction.
  const toPrepare=rows.filter(x=>!x.covered&&x.lifecycle.canPrepare).length;
  const toApprove=rows.filter(x=>!x.covered&&x.lifecycle.canApprove&&x.lifecycle.status!=='needs-correction').length;
  const bulkArtwork=<div className="selection-buttons bulk-artwork">
    <button type="button" aria-label={`Prepare All Artwork (${toPrepare})`} disabled={prepareBusy||!toPrepare} onClick={()=>void act('Preparing all artwork','/prepare',scope)}><span className="bulk-icon"><Wand2 size={17} aria-hidden="true"/></span><span><strong>Prepare All Artwork</strong><small>{toPrepare?`${toPrepare} ready to prepare`:'Nothing to prepare'}</small></span></button>
    <button type="button" aria-label={`Approve All Artworks (${toApprove})`} disabled={busy||!toApprove} onClick={()=>setAsking({title:'Approve all artworks?',confirm:'Approve '+toApprove,run:()=>void act('Approving all artwork','/approve-frames',scope),lines:[
      toApprove===1?'1 prepared picture becomes the approved artwork.':toApprove+' prepared pictures become the approved artwork.',
      'Approving records that you accept how each one looks. Pictures marked as needing correction are left out.',
      'Affected shot approvals and previews may need to be reviewed again.',
    ]})}><span className="bulk-icon"><CheckCheck size={17} aria-hidden="true"/></span><span><strong>Approve All Artworks</strong><small>{toApprove?`${toApprove} waiting for approval`:'Nothing to approve'}</small></span></button>
  </div>;
  return bulkArtwork;
}
