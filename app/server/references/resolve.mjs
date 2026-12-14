import {anonymousImportance} from '../../shared/sequences.ts';
import {generationPreset,migrateVisualConfig,selectShotReference,wantsFace} from '../../shared/image-generation-v2.ts';

/** Which approved reference belongs to a picture, and the project's style policy. */
export function createReferenceResolver({store,requirements=null}){
  const {get}=store;
  function referenceCompatibility(projectId,id,kind,renderingStyle){
    if(!id)return {ok:false,reason:'No approved reference'};
    const entry=get(`SELECT a.id,a.mime,a.bytes,l.role,r.meta FROM library_entries l JOIN assets a ON a.id=l.asset_id LEFT JOIN imagegen_results r ON r.id=a.id WHERE l.id=? AND l.approved IS NOT NULL`,id);
    const roles=kind==='character'?['Character','Reference sheet','Expression sheet','Action sheet','Other']:kind==='object'?['Object','Reference sheet','Other']:kind==='style'?null:kind==='full-frame'?['Background','Character','Object','Reference sheet','Expression sheet','Action sheet','Other']:['Background','Reference sheet','Other'];
    if(!entry||!['image/png','image/jpeg','image/webp'].includes(entry.mime)||entry.bytes>16*1024*1024||roles&&!roles.includes(entry.role))return {ok:false,reason:'Reference is unavailable or incompatible with this asset role'};
    if(requirements?.staleLibrary(projectId,id))return {ok:false,reason:'Reference is outdated'};
    const meta=entry.meta?JSON.parse(entry.meta):null;
    if(meta?.renderingStyle&&renderingStyle&&meta.renderingStyle!==renderingStyle)return {ok:false,reason:'Reference uses a different rendering style'};
    return {ok:true,entry};
  }
  function resolveFrameReference(projectId,context,primaryId,visual,guided=false){
    const prefs=visual.generation,renderingStyle=visual.renderingStyle;
    let referenceSelection=null;
        const candidates=context.identities.flatMap(identity=>{
          // Close framings follow the approved face, when there is one; wider ones follow the body and clothing.
          const face=identity.kind==='character'&&wantsFace(context)?requirements?.faceFor(projectId,identity.name):null;
          const current=face??requirements?.referenceFor(projectId,identity.kind,identity.name);
          const ids=[...new Set([...(identity.referenceIds??[]),...(current?.library_id?[current.library_id]:[])])];
          const enabled=identity.kind==='character'?prefs.characterConsistency:identity.kind==='background'?prefs.environmentConsistency:true;
          // Anonymous extras and crowds are described in the prompt but never get an individual reference.
          const anonymous=anonymousImportance.includes(identity.importance);
          return (ids.length?ids:[null]).map(id=>{
            const suitability=referenceCompatibility(projectId,id,identity.kind,renderingStyle);
            return {id:id??identity.kind+':'+identity.name,name:identity.name,kind:identity.kind,identityId:identity.id,current:!!id&&id===current?.library_id,enabled:!anonymous&&(context.primaryConditioningId?identity.id===context.primaryConditioningId:enabled&&(!guided||primaryId===identity.id)),importance:identity.importance,acting:identity.acting,
              available:suitability.ok,unavailableReason:suitability.reason};
          });
        });
        referenceSelection=selectShotReference(candidates,context.framing,context.focus);
        referenceSelection={...referenceSelection,references:referenceSelection.references.map((r,i)=>candidates[i]?.enabled&&!candidates[i]?.available?{...r,reason:candidates[i].unavailableReason??r.reason}:r)};
        if(guided||context.primaryConditioningId)referenceSelection={...referenceSelection,limitation:'Guided production conditions the primary visible identity. Other identities remain textual guidance.',references:referenceSelection.references.map((r,i)=>candidates[i]?.identityId!==primaryId?{...r,reason:'Not the primary conditioning identity for this state; textual guidance remains'}:r)};

    return {candidates,selection:referenceSelection};
  }
  function projectPolicy(id){
    const row=get('SELECT config,draft,approved FROM creative_plans WHERE project_id=?',id);
    const config=row?JSON.parse(row.config):null;
    const draft=row?.draft?JSON.parse(row.draft):null;
    const visual=migrateVisualConfig(config??{},row?.approved||draft?.artDirection?.approved?draft?.artDirection?.fields:undefined);
    return {config,visual,preset:generationPreset(config?.quality??'Draft',visual.generation)};
  }
  return {referenceCompatibility,resolveFrameReference,projectPolicy};
}
