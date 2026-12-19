import {motionEffectById,type MotionEffectInstance} from './motion-effects.ts';
import type {Effect} from './sequence-frame.ts';

type SavedEffect=MotionEffectInstance&{
  maskId?:string|null;maskStatus?:string|null;maskAssetId?:string|null;sourceAssetId?:string|null;sourceVideoId?:string|null;
  maskFrames?:{assetId:string;sourceAssetId:string;at:number;status:string}[];
};

/** Build display-only effects for a still preview. Never turn an invalid mask into a full-frame effect. */
export function previewEffects(rows:readonly SavedEffect[]=[]):Effect[]{
  return rows.flatMap(row=>{
    const preset=motionEffectById.get(row.presetId);
    if(!preset||row.maskId&&(row.maskStatus!=='approved'||!row.maskAssetId))return [];
    if(row.maskFrames?.some(frame=>frame.status!=='approved'))return [];
    const effect:Effect={renderVersion:2,id:row.id,presetId:row.presetId,kind:preset.kind,start:row.start,end:row.end,
      intensity:row.intensity,direction:row.direction,speed:row.speed,...(row.motionOptions?{motionOptions:row.motionOptions}:{})};
    if(row.maskId){
      if(row.sourceVideoId)effect.maskVideoId=row.sourceVideoId;
      if(row.maskFrames?.length)effect.maskFrames=row.maskFrames.map(frame=>({src:'/api/assets/'+encodeURIComponent(frame.assetId),at:frame.at,sourceSrc:frame.sourceAssetId}));
      else {effect.maskSrc='/api/assets/'+encodeURIComponent(row.maskAssetId!);effect.maskSourceSrc=row.sourceAssetId??undefined;}
    }
    return [effect];
  });
}
