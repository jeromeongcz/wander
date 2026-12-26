import {defaultWatermark,type Watermark} from './watermark.ts';
import type {SavedThumb} from './thumbnail.ts';

export const platforms=['youtube','tiktok','facebook','instagram'] as const;
export type Platform=typeof platforms[number];
export const platformNames:Record<Platform,string>={youtube:'YouTube',tiktok:'TikTok',facebook:'Facebook',instagram:'Instagram'};
// Documented per-platform text limits; WanderHub only checks length, it does not publish.
export const limits={title:100,description:5000,hashtags:30,youtubeTitle:100,youtubeText:5000,tiktok:2200,facebook:5000,instagram:2200} as const;
export type PlatformMeta={title:string;text:string};
export type PublishKit={version:number;title:string;description:string;hashtags:string[];thumbnailAssetId:string|null;platforms:Record<Platform,PlatformMeta>;
  /** Missing until the project's first save; then see watermarkOf. */watermark?:Watermark;updated?:number;
  thumbnail?:SavedThumb|null;tone?:Tone;/** Empty means the project's language. */language?:string;
  /** Is this video made with AI? Asked before posting. */aiMade?:'yes'|'no'|null;/** A line for music or voices that must be named. */credits?:string};
export const tones={story:'Storytelling',short:'Short and punchy',friendly:'Friendly'} as const;
export type Tone=keyof typeof tones;
export const CREDITS_MAX=300,FOOTER_MAX=500;
export const blankKit:PublishKit={version:0,title:'',description:'',hashtags:[],thumbnailAssetId:null,
  platforms:{youtube:{title:'',text:''},tiktok:{title:'',text:''},facebook:{title:'',text:''},instagram:{title:'',text:''}}};
/** A project's watermark; a new project starts with the text used last. */
export function watermarkOf(kits:Record<string,PublishKit>,id:string):Watermark{
  const last=Object.values(kits).filter(k=>k.watermark).sort((a,b)=>(b.updated??0)-(a.updated??0))[0]?.watermark;
  return kits[id]?.watermark??(last?{...last,shuffle:0}:defaultWatermark);
}
export const tag=(raw:string)=>{const t=raw.trim().replace(/^#+/,'').replace(/[^\p{L}\p{N}_]/gu,'');return t?'#'+t.slice(0,40):'';};
export function parseTags(text:string):string[]{
  return [...new Set(text.split(/[\s,]+/).map(tag).filter(Boolean))].slice(0,limits.hashtags);
}
/** Platform text = base description plus hashtags, trimmed to that platform's limit. Deterministic, no AI. */
export function platformText(kit:Pick<PublishKit,'description'|'hashtags'>,platform:Platform){
  const max=platform==='tiktok'?limits.tiktok:platform==='instagram'?limits.instagram:platform==='facebook'?limits.facebook:limits.youtubeText;
  const tags=kit.hashtags.slice(0,platform==='instagram'?limits.hashtags:platform==='tiktok'?8:12).join(' ');
  const body=kit.description.trim();
  const room=Math.max(0,max-(tags?tags.length+2:0));
  return (body.slice(0,room)+(tags?'\n\n'+tags:'')).trim();
}
/** Platform titles and texts follow the main ones until someone writes their own. */
export function follow(old:PublishKit,next:PublishKit):PublishKit{
  return {...next,platforms:Object.fromEntries(platforms.map(p=>{
    const meta=next.platforms[p];
    return [p,{title:meta.title===old.title?next.title:meta.title,text:meta.text===platformText(old,p)?platformText(next,p):meta.text}];
  })) as Record<Platform,PlatformMeta>};
}
/** The makers of the sounds in a video, without those the text already names. */
export function missingCredits(text:string,credits:string[]){const left=credits.filter(c=>!text.includes(c));return left.length?'Sounds: '+left.join('\n'):'';}
/** The exact text a Facebook post gets: the Facebook text, the Page's usual footer, credits and an AI note, with the hashtags last. */
export function facebookPost(kit:PublishKit,{footer='',aiNote=false,extraTags=[],soundCredits=[]}:{footer?:string;aiNote?:boolean;extraTags?:string[];soundCredits?:string[]}={}){
  // Only lines of nothing but hashtags at the end are the hashtags. "part #2" at the end of a sentence stays there.
  const lines=kit.platforms.facebook.text.trim().split('\n');let end=lines.length;while(end&&/^\s*(?:#[\p{L}\p{N}_]+\s*)*$/u.test(lines[end-1]!))end--;
  const body=lines.slice(0,end).join('\n'),used:string[]=body.match(/#[\p{L}\p{N}_]+/gu)??[];
  const tags=[...new Set([...lines.slice(end).join(' ').split(/\s+/),...extraTags.filter(x=>!used.includes(x))].filter(Boolean))].join(' ');
  return [body.trim(),footer.trim(),missingCredits([body,footer,kit.credits??''].join('\n'),soundCredits),kit.credits?.trim(),aiNote?'Made with AI':'',tags].filter(Boolean).join('\n\n');
}
export function localDraft(title:string,logline:string,kind:string,genre:string[],more:string[]=[]):PublishKit{
  const joined=(phrase:string)=>phrase.split(/\s+/).map(w=>w.charAt(0).toUpperCase()+w.slice(1)).join('');
  const hashtags=parseTags([kind,...genre,...more,'Animation','AIVideo'].filter(x=>x!=='AI decides').map(joined).join(' '));
  const base:PublishKit={...blankKit,title:title.slice(0,limits.title),description:logline,hashtags};
  const platformsMeta=Object.fromEntries(platforms.map(p=>[p,{title:p==='youtube'?title.slice(0,limits.youtubeTitle):title.slice(0,limits.title),text:platformText(base,p)}])) as Record<Platform,PlatformMeta>;
  return {...base,platforms:platformsMeta};
}
