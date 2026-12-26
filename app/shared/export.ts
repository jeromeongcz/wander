import type {CaptionStyle,TitleCard} from './export-look.ts';
import type {ExportMark} from './watermark.ts';
export type QualityReport={frameSamples:number;nearBlackSamples:number;longestNearBlackSeconds:number;peakDb:number|null;maxSilence:number|null;captionCount:number;stagedDistinct:number;assetReferences:number;wallSeconds:number;concerns:string[];/** Shots without the watermark, because no place was clear. */unmarked?:string[]};
export const exportSizes=['144p','240p','360p','720p','1080p'] as const;
/** The small sizes are for trying a video out. Such a render is never the finished video and is not posted. */
export const isTestSize=({resolution}:{resolution:string})=>parseInt(resolution)<=360;
export type ExportOptions={resolution:typeof exportSizes[number];fps:24|30;quality:'draft'|'looks'|'delivery';
  captions:'off'|'embedded'|'srt';transition:'Cut'|'Dip to black';sceneId:string|null;
  captionStyle?:CaptionStyle;intro?:TitleCard;outro?:TitleCard;watermark?:ExportMark};
export type ExportRecord={sequenceStale?:boolean;id:string;project_id:string;state:'queued'|'paused'|'running'|'completed'|'failed'|'interrupted'|'cancelled';stage:string;
  options:ExportOptions;priority:number|null;parent_id:string|null;saved_plan:number;done:number|null;total:number|null;created:number;updated:number;detail:string|null;
  result:{width:number;height:number;seconds:number;frames:number;audio:boolean;srt:boolean;bytes:number;timelineVersion?:number;quality?:QualityReport|null}|null};
export const defaultExport:ExportOptions={resolution:'1080p',fps:30,quality:'looks',captions:'embedded',transition:'Cut',sceneId:null,
  captionStyle:{size:'medium',position:'bottom'},intro:{text:'',seconds:2.5},outro:{text:'',seconds:2.5}};
