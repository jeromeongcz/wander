const extensions={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'};
const slug=value=>String(value||'reference').normalize('NFKD').replace(/[^a-zA-Z0-9]+/g,'-').replace(/^-|-$/g,'').toLowerCase().slice(0,48)||'reference';

/** Build an auditable manifest only from the picture planner's selected library IDs. */
export function buildExternalAttachmentManifest({keys=[],rows=[],identities=[],isStale=()=>false}={}){
  const selected=[...new Set(keys)];
  const approved=rows.filter(row=>selected.includes(row.id)&&row.approved&&row.asset_id&&row.mime&&!isStale(row.id));
  const attachments=approved.map(row=>{
    const identity=identities.find(subject=>(subject.referenceIds??[]).includes(row.id));
    const role=row.role==='Character'?'character identity':row.role==='Object'?'object appearance':row.role==='Background'?'environment design':'visual style';
    const purpose=row.role==='Character'?`Preserve ${identity?.name??row.title}’s identity and approved appearance. Do not copy the reference image’s pose or studio background.`:
      row.role==='Object'?`Preserve the referenced object’s shape, construction, materials and distinctive details.`:
      row.role==='Background'?`Preserve the referenced environment’s architecture, layout and environmental identity.`:
      `Use this approved image as the project’s visual-style reference.`;
    const extension=extensions[row.mime]??'img';
    return {assetId:row.asset_id,versionId:row.id,filename:`wanderhub-${slug(row.title)}-${row.asset_id.slice(0,8)}.${extension}`,
      label:identity?.name??row.title,subject:identity?.name??row.title,role,approvalStatus:'approved',purpose,
      title:row.title,entryId:row.id,available:true};
  });
  const excluded=selected.length-attachments.length;
  const warnings=excluded?[{code:'reference-not-current-approved',level:'info',message:`${excluded} selected ${excluded===1?'reference was':'references were'} unavailable, unapproved, or outdated and omitted.`,action:'Review the current approved reference artwork before downloading.'}]:[];
  return {attachments,warnings};
}
