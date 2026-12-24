import { CreativeError } from './creative/providers.mjs';
import { platforms, limits, blankKit, watermarkOf } from '../shared/publish.ts';
import { watermarkInput } from './watermark-input.mjs';
import { thumbChoice, thumbSize } from '../shared/thumbnail.ts';
import { CREDITS_MAX, tones } from '../shared/publish.ts';
import { languages } from '../shared/creative.ts';
import { validatePng } from './images/png.mjs';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
const err=(status,message)=>new CreativeError(status,message);
const str=(v,max,field)=>{
  if(typeof v!=='string'||v.length>max||v.includes('\x00'))throw err(400,`${field} must be text of at most ${max} characters.`);
  return v.trim();
};
/** Facebook's limit for a thumbnail. */
export const THUMB_MAX=10*1024*1024;
/** Publishing kit per project: the words, the thumbnail and the choices of a post. Posting itself is in facebook.mjs. */
export function createPublish({store,publish,dir}){
  const {get,all,run}=store;
  store.exec(`CREATE TABLE IF NOT EXISTS publish_kits (
    project_id TEXT PRIMARY KEY REFERENCES projects(id), kit TEXT NOT NULL, version INTEGER NOT NULL, updated INTEGER NOT NULL)`);
  const parse=row=>{try{return {...blankKit,...JSON.parse(row.kit),version:row.version,updated:row.updated};}catch{return {...blankKit,version:row.version,updated:row.updated};}};
  /** A thumbnail counts as drawn only while its picture is here. Packages and backups leave the picture out. */
  const list=()=>Object.fromEntries(all('SELECT * FROM publish_kits').map(r=>{const k=parse(r);return [r.project_id,k.thumbnail?.drawn&&!existsSync(picture(r.project_id))?{...k,thumbnail:{...k.thumbnail,drawn:null}}:k];}));
  function save(id,body){
    if(!get('SELECT id FROM projects WHERE id=?',id))throw err(404,'Project not found.');
    const current=get('SELECT * FROM publish_kits WHERE project_id=?',id);
    if((body.version??0)!==(current?.version??0))throw err(409,'This kit changed in another action. Reload before saving.');
    const k=body.kit;
    if(!k||typeof k!=='object')throw err(400,'Invalid publishing kit.');
    if(!Array.isArray(k.hashtags)||k.hashtags.length>limits.hashtags)throw err(400,`Use at most ${limits.hashtags} hashtags.`);
    const hashtags=k.hashtags.map(h=>{
      const t=str(h,41,'Hashtag');if(!/^#[\p{L}\p{N}_]{1,40}$/u.test(t))throw err(400,'Hashtags use letters, numbers and underscores.');return t;});
    let thumbnailAssetId=null;
    if(k.thumbnailAssetId!=null){
      thumbnailAssetId=str(k.thumbnailAssetId,64,'Thumbnail');
      const ok=get(`SELECT assets.id FROM assets JOIN scenes ON scenes.id=assets.scene_id WHERE assets.id=? AND scenes.project_id=? AND assets.mime LIKE 'image/%'`,thumbnailAssetId,id);
      if(!ok)throw err(400,'Choose an image from this project as the thumbnail.');
    }
    let thumbnail;
    if(k.thumbnail){
      try{thumbnail={choice:thumbChoice(k.thumbnail.choice),drawn:k.thumbnail.drawn===null?null:str(k.thumbnail.drawn,40,'Thumbnail'),stamp:Number.isSafeInteger(k.thumbnail.stamp)?k.thumbnail.stamp:0};}
      catch(e){throw e instanceof CreativeError?e:err(400,e.message);}
    }
    if(k.tone!==undefined&&!Object.hasOwn(tones,k.tone))throw err(400,'Choose a tone from the list.');
    if(k.language&&!languages.includes(k.language))throw err(400,'Choose a language from the list.');
    if(![undefined,null,'yes','no'].includes(k.aiMade))throw err(400,'Answer yes or no for AI-made content.');
    const meta={};
    for(const p of platforms){
      const m=k.platforms?.[p];
      const max=p==='tiktok'||p==='instagram'?limits.tiktok:p==='facebook'?limits.facebook:limits.youtubeText;
      meta[p]={title:str(m?.title??'',limits.title,'Platform title'),text:str(m?.text??'',max,'Platform text')};
    }
    const kit={title:str(k.title??'',limits.title,'Title'),description:str(k.description??'',limits.description,'Description'),hashtags,thumbnailAssetId,platforms:meta,
      ...(k.watermark===undefined?{}:{watermark:{on:k.watermark?.on===true,...watermarkInput(k.watermark)}}),
      ...(thumbnail?{thumbnail}:{}),...(k.tone?{tone:k.tone}:{}),...(k.language?{language:k.language}:{}),...(k.aiMade?{aiMade:k.aiMade}:{}),...(k.credits?{credits:str(k.credits,CREDITS_MAX,'Credits')}:{})};
    const version=(current?.version??0)+1;
    run(`INSERT INTO publish_kits VALUES (?,?,?,?) ON CONFLICT(project_id) DO UPDATE SET kit=excluded.kit,version=excluded.version,updated=excluded.updated`,
      id,JSON.stringify(kit),version,Date.now());
    publish();
    return {...kit,version};
  }
  // The finished picture. It can always be drawn again from the saved choices, so packages leave it out.
  const folder=join(dir,'post-pictures'),picture=id=>join(folder,id+'.png');
  async function savePicture(id,bytes){
    const project=get('SELECT format FROM projects WHERE id=?',id);
    if(!project)throw err(404,'Project not found.');
    const [width,height]=thumbSize(project.format);
    try{validatePng(bytes,{maxBytes:THUMB_MAX,expect:{width,height}});}catch(e){throw err(415,e.message);}
    await mkdir(folder,{recursive:true,mode:0o700});
    const staged=join(folder,randomUUID()+'.incoming');
    try{await writeFile(staged,bytes,{mode:0o600,flag:'wx'});await rename(staged,picture(id));}finally{await rm(staged,{force:true});}
    return {stamp:Date.now()};
  }
  const pictureFile=id=>{if(!existsSync(picture(id)))throw err(404,'The thumbnail was not saved yet.');return picture(id);};
  const removePicture=id=>rm(picture(id),{force:true});
  return {list,save,savePicture,pictureFile,removePicture,watermark:id=>watermarkOf(list(),id)};
}
