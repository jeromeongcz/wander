import {compileExternalReferenceImage} from '../../shared/external-prompts/image.ts';
import {externalAppearanceStateOptions,selectExternalAppearanceState} from '../../shared/external-prompts/appearance.ts';
import {isExternalProfileForMedia,profileExternalPrompt} from '../../shared/external-prompts/profiles.ts';
import {validateExternalPrompt} from '../../shared/external-prompts/validation.ts';
import {ImageGenError} from './error.mjs';

export function createExternalReferencePrompt({store,requirements,projectPolicy}){
  const {get}=store;
  const err=(status,message,code)=>new ImageGenError(status,message,code);
  function approvedPicture(row,name=row.name){
    const version=row.versions?.find(item=>item.asset_id===row.chosen_asset_id&&item.library_id===row.library_id);
    const mime=row.chosen_asset_id?get('SELECT mime FROM assets WHERE id=?',row.chosen_asset_id)?.mime:null;
    if(!row.library_id||row.referenceStatus!=='approved'||row.referenceStale||!['image/png','image/jpeg','image/webp'].includes(mime))return [];
    const extension=mime==='image/jpeg'?'jpg':mime==='image/webp'?'webp':'png';
    return [{
      entryId:row.library_id,assetId:row.chosen_asset_id,versionId:String(version?.version??'current'),
      filename:`${name.replace(/[^a-z0-9_-]+/gi,'-').replace(/^-|-$/g,'')||'approved-reference'}.${extension}`,
      label:`Approved reference · ${row.name}`,subject:row.name,role:'approved identity reference',approvalStatus:'approved',
      purpose:'Attach separately to preserve approved identity. Use this image for identity continuity, not as a composition or pose instruction.',
      title:`Approved reference for ${row.name}`,available:true,
    }];
  }
  /** The text to copy into an outside image generator for one reference. Deterministic: no AI request, no ComfyUI, no word budget. */
  function externalPrompt(id,sequenceId=null,stateId=null,generatorProfile='universal'){
    if(!isExternalProfileForMedia(generatorProfile,'image'))throw err(400,'Choose an image prompt profile.');
    const r=requirements.one(id);
    const project=get('SELECT id,format FROM projects WHERE id=?',r.project_id);
    if(!project)throw err(404,'Project not found.');
    const plan=get('SELECT * FROM creative_plans WHERE project_id=?',r.project_id);
    const draft=plan?.draft?JSON.parse(plan.draft):null;
    const visual=projectPolicy(project.id).visual;
    const entries=r.kind==='character'?draft?.characters:r.kind==='background'?draft?.environments:draft?.props;
    const subject=r.face_of?requirements.one(r.face_of):r;
    const profile=entries?.find(x=>x.name.toLowerCase()===subject.name.toLowerCase());
    const identityId=(profile?.identity??profile)?.id;
    const identity=(profile?.identity??profile)??{};
    const identityFields=identity.fields??{};
    const appearanceStates=externalAppearanceStateOptions(draft,identityId,identityFields,r.description??'');
    let appearanceState;
    if(sequenceId||stateId){
      if(typeof sequenceId!=='string'||typeof stateId!=='string')throw err(400,'Choose both an existing sequence and visual-state occurrence.');
      appearanceState=selectExternalAppearanceState(appearanceStates,sequenceId,stateId);
      if(!appearanceState)throw err(409,'That approved shot has no appearance override for this reference identity. Choose an available state or copy without a state selection.');
    }
    const built=compileExternalReferenceImage({
      assetType:r.face_of?'face-reference':r.kind==='character'?'character-reference':r.kind==='background'?'environment-reference':'object-reference',
      name:subject.name,description:r.description??'',fields:identityFields,renderingStyle:visual.renderingStyle,
      approvedStyleDirection:visual.visualTheme??'',aspectRatio:project.format,promptOverride:r.prompt??null,negativeOverride:r.negative??null,appearanceState,
    });
    built.warnings.push(...validateExternalPrompt({assetType:built.assetType,positive:built.positive,negative:built.negative}));
    const formatted=profileExternalPrompt(built,generatorProfile);
    // A face is made from the approved character picture, so that picture travels with its prompt, ahead of any approved face.
    const attachments=[...(r.face_of?approvedPicture(subject):[]),...approvedPicture(r,r.face_of?subject.name+'-face':subject.name)];
    return {id:r.id,name:r.name,kind:r.kind,profile:'external',positive:formatted.positive,negative:formatted.negative,
      prompt:formatted.prompt,negativeInstructions:formatted.negativeInstructions,assetType:formatted.assetType,generatorProfile:formatted.generatorProfile,
      aspectRatio:formatted.aspectRatio,warnings:formatted.warnings,manualOverride:formatted.manualOverride,attachments,compilerVersion:built.compilerVersion,
      provenance:formatted.manualOverride?'Saved manual prompt override':'Deterministic external prompt compiled from the current approved reference plan',
      words:built.positive.split(/\s+/).filter(Boolean).length,omitted:[],renderingStyle:built.renderingStyle,
      // False when the project authored nothing about this reference, so the prompt would be its name alone.
      authored:!!(r.prompt?.trim()||r.description?.trim()||Object.values(identityFields).some(value=>String(value??'').trim())),
      compiler:{version:built.compilerVersion,wordBudget:null,profile:'external'},appearanceStates:appearanceStates.map(({sequenceId,stateId,state,appearance,clothing})=>({sequenceId,stateId,state,
        appearanceDetails:[appearance&&`Appearance: ${appearance}`,clothing&&`Clothing: ${clothing}`].filter(Boolean).join(' · ')}))};
  }
  return externalPrompt;
}
