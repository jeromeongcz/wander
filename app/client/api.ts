import type {TextLayer} from '../shared/text-layer.ts';
export async function request<T>(path:string, body?:unknown, method=body===undefined?'GET':'POST'):Promise<T> {
  const response = await fetch('/api'+path, {method,headers:{'X-Wanderer':'1',...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});
  const value=await response.json();
  if (!response.ok) throw Object.assign(new Error(value.error || 'WanderHub could not complete the request.'),value.choices?{choices:value.choices}:{});
  return value as T;
}
/** A short audio sample from the server, as a playable address. */
export async function requestAudio(path:string,body:unknown):Promise<string>{
  const response=await fetch('/api'+path,{method:'POST',headers:{'X-Wanderer':'1','Content-Type':'application/json'},body:JSON.stringify(body)});
  if(!response.ok)throw new Error((await response.json().catch(()=>({}))).error||'WanderHub could not make the sample.');
  return URL.createObjectURL(await response.blob());
}
export const accepted='image/jpeg,image/png,image/webp,video/mp4,video/webm';
export function upload(scene:string,file:File,retry:string|undefined,onProgress:(done:number,total:number)=>void) {
  return transfer('/scenes/'+scene+'/import'+(retry?'?retry='+encodeURIComponent(retry):''),
    file,file.type,accepted.split(','),'Choose a JPG, PNG, WebP, MP4 or WebM file between 16 bytes and 128 MB.',onProgress);
}
export function uploadSound(scene:string,slot:string,file:File,onProgress:(done:number,total:number)=>void){
  const mime=file.name.toLowerCase().endsWith('.wav')?'audio/wav':file.type;
  return transfer('/scenes/'+scene+'/sound/import/'+slot,file,mime,['audio/wav','audio/mpeg'],
    'Choose a WAV or MP3 file under 128 MB.',onProgress);
}
/** A whole recording for the project or chosen scenes. The server keeps it untouched and analyses it; cues then use windows of it. */
export function uploadAudioSource(project:string,file:File,scope:'project'|'scenes',scenes:string[],onProgress:(done:number,total:number)=>void,onXhr?:(xhr:XMLHttpRequest)=>void){
  const mime=file.name.toLowerCase().endsWith('.wav')?'audio/wav':file.name.toLowerCase().endsWith('.mp3')?'audio/mpeg':file.type;
  return transfer('/projects/'+project+'/audio-sources',file,mime,['audio/wav','audio/mpeg'],'Choose a WAV or MP3 file under 128 MB.',onProgress,
    {'X-Source-Scope':scope,'X-Source-Scenes':encodeURIComponent(JSON.stringify(scenes))},onXhr);
}
/** Phase 2: an externally made reference picture. It becomes a candidate for review; nothing is approved automatically. */
export function uploadReference(asset:string,file:File,onProgress:(done:number,total:number)=>void,onXhr?:(xhr:XMLHttpRequest)=>void){
  if(file.size>16*1024*1024)return Promise.reject(new Error('Choose a reference image under 16 MB.'));
  return transfer('/asset-list/'+asset+'/upload',file,file.type,['image/png','image/jpeg','image/webp'],'Choose a PNG, JPEG or WebP image under 16 MB.',onProgress,{},onXhr);
}
/** Phase 3A: an opening image as PNG, JPEG or WebP. JPEG and WebP are converted on the server to a PNG of the same size; the original is kept. */
export function uploadOpeningImage(project:string,key:string,file:File,onProgress:(done:number,total:number)=>void,onXhr?:(xhr:XMLHttpRequest)=>void){
  if(file.size>32*1024*1024)return Promise.reject(new Error('Choose an opening image under 32 MB.'));
  return transfer('/projects/'+project+'/sequences/import/'+key,file,file.type,['image/png','image/jpeg','image/webp'],'Choose a PNG, JPEG or WebP image under 32 MB.',onProgress,{},onXhr);
}
/** Phase 3B: a video for an opening frame. The coverage is the entire shot or the opening interval; the server resolves it from the plan. */
/** Phase 3B/4: a video for an opening frame (entire shot or opening interval) or for a keyframe (its own interval). */
export function uploadFrameVideo(project:string,key:string,kind:'opening'|'keyframe',coverage:'shot'|'opening'|'keyframe',file:File,onProgress:(done:number,total:number)=>void,keepAudio=false,onXhr?:(xhr:XMLHttpRequest)=>void){
  return transfer('/projects/'+project+'/media-candidates?target='+encodeURIComponent(kind+':'+key)+'&coverage='+coverage+(keepAudio?'&keepAudio=1':''),file,file.type,['video/mp4','video/webm'],'Choose an MP4 or WebM video under 128 MB.',onProgress,{},onXhr) as Promise<OpeningVideo>;
}
export type OpeningVideo={kind?:'image'|'video';id:string;name:string;mime:string;state:string;approved:boolean;outdated:boolean;sha256:string;
  hasAudio?:boolean;duration?:number;provenance?:{source?:string;derivedFrom?:string;coverageChange?:{from:string;to:string};timing?:{startSeconds:number;endSeconds:number;speed:number}};receipt?:{trimStartSeconds:number;requiredSeconds:number;fit:'fits'|'short'|'long'}|null;
  coverage:{coverage:'shot'|'opening'|'keyframe';startSeconds:number;endSeconds:number;requiredSeconds:number;clipSeconds:number;fit:'fits'|'short'|'long';audio:string}|null;};
export function frameVideos(project:string,key:string,kind:'opening'|'keyframe'){
  return request<OpeningVideo[]>('/projects/'+project+'/media-candidates?target='+encodeURIComponent(kind+':'+key));
}
/** Phase 8: the approved clip a shot uses, if any. */
export function shotSourceVideo(project:string,shotId:string){
  return request<{shotId:string;active:boolean;candidateId?:string}>('/projects/'+project+'/shots/'+encodeURIComponent(shotId)+'/source-video');
}
export function useShotSourceVideo(project:string,shotId:string,candidateId:string){
  return request<{shotId:string;active:boolean;candidateId?:string}>('/projects/'+project+'/shots/'+encodeURIComponent(shotId)+'/source-video',{candidateId});
}
/** Phase 8 intervals: the approved clips that own part of a shot, and changing them. */
export type ShotInterval={candidateId:string;fingerprint:string;mime:string;startSeconds:number;endSeconds:number;trimStartSeconds:number;requiredSeconds:number;sha256:string};
export function shotIntervals(project:string,shotId:string){
  return request<{shotId:string;intervals:ShotInterval[]}>('/projects/'+project+'/shots/'+encodeURIComponent(shotId)+'/source-intervals');
}
export function useShotInterval(project:string,shotId:string,candidateId:string){
  return request<{shotId:string;candidateId:string;intervals:ShotInterval[]}>('/projects/'+project+'/shots/'+encodeURIComponent(shotId)+'/source-intervals',{candidateId});
}
/** Phase 8 continuity: where the shot's media changes, with notes from the plan (not a visual comparison). */
export type ContinuityNotes={shotId:string;guidance:string;movement:string|null;
  boundaries:{at:number;from:string;to:string;label:string;guidance:string}[];
  intervals:{candidateId:string;startSeconds:number;endSeconds:number;changes:string[]}[]};
/** Phase 7: the approved reference images used to generate a picture, for the View Prompt & Attachments dialog. */
export function pictureReferences(project:string,fingerprint:string){
  return request<{fingerprint:string;attachments:{entryId:string;assetId:string;versionId:string;filename:string;label:string;subject:string;role:string;approvalStatus:string;purpose:string;title:string;available:boolean}[];warnings:{code:string;level:string;message:string;action?:string}[];references:{id:string;assetId:string;title:string}[]}>('/projects/'+project+'/sequences/references/'+fingerprint);
}
export function shotContinuity(project:string,shotId:string){
  return request<ContinuityNotes>('/projects/'+project+'/shots/'+encodeURIComponent(shotId)+'/continuity');
}
export function removeShotInterval(project:string,shotId:string,candidateId:string){
  return request<{shotId:string;candidateId:string;intervals:ShotInterval[]}>('/projects/'+project+'/shots/'+encodeURIComponent(shotId)+'/source-intervals/remove',{candidateId});
}
export function stopShotSourceVideo(project:string,shotId:string){
  return request<{shotId:string;active:boolean}>('/projects/'+project+'/shots/'+encodeURIComponent(shotId)+'/source-video/remove',{});
}
/** Phase 6: a clip longer than its interval is approved from the second it starts at. */
/** Phase 6: a timed copy of an uploaded clip at a playback speed, as a new candidate. The source stays unchanged. */
export type SavedVideoCoverage={sources:OpeningVideo[];frame:{requiredSeconds:number;targetKey:string};shot:{requiredSeconds:number;targetKey:string}};
export function savedVideoCoverage(project:string,id:string){return request<SavedVideoCoverage>('/projects/'+project+'/media-candidates/'+id+'/coverage-options');}
export function changeVideoCoverage(project:string,id:string,body:{mode:'frame'|'shot';startSeconds:number;endSeconds:number;speed:number;keepAudio:boolean}){
  return request<OpeningVideo>('/projects/'+project+'/media-candidates/'+id+'/coverage',body);
}
export function replaceVideoCoverage(project:string,shotId:string,video:OpeningVideo){
  return request('/projects/'+project+'/shots/'+encodeURIComponent(shotId)+(video.coverage?.coverage==='shot'?'/source-video':'/source-intervals'),{candidateId:video.id,replaceCoverage:true});
}
export function timedCopy(project:string,id:string,body:{startSeconds:number;endSeconds:number;speed:number;keepAudio?:boolean}){
  return request<OpeningVideo>('/projects/'+project+'/media-candidates/'+id+'/retime',body);
}
export function approveOpeningVideo(project:string,id:string,startSeconds?:number){
  return request<OpeningVideo>('/projects/'+project+'/media-candidates/'+id+'/approve',{startSeconds});
}
/** Phase 3A: the authored prompt of one picture, copied unchanged. Deterministic: no AI request. */
export function openingPrompt(project:string,key:string,profile='universal'){
  return request<{positive:string;negative:string;assetType?:'character-reference'|'face-reference'|'environment-reference'|'object-reference'|'opening-frame'|'keyframe';compilerVersion?:string;renderingStyle?:string;aspectRatio?:string|null;provenance?:string;attachments?:{entryId:string;assetId:string;versionId:string;filename:string;label:string;subject:string;role:string;approvalStatus:string;purpose:string;title:string;available:boolean}[];warnings?:{code:string;level:string;message:string;action?:string}[];note:string}>('/projects/'+project+'/sequences/prompt/'+key+'?profile='+encodeURIComponent(profile));
}
/** Phase 5: the prompt for the video of one interval of a picture, with the length it must be. Deterministic: no AI request. */
export function videoPrompt(project:string,key:string,coverage:'shot'|'opening'|'keyframe',profile='universal-video'){
  return request<{positive:string;negative:string;requiredSeconds:number;assetType?:'video';compilerVersion?:string;renderingStyle?:string;aspectRatio?:string|null;attachments?:{entryId:string;assetId:string;versionId:string;filename:string;label:string;subject:string;role:string;approvalStatus:string;purpose:string;title:string;available:boolean}[];warnings?:{code:string;level:string;message:string;action?:string}[];note:string}>('/projects/'+project+'/sequences/video-prompt/'+key+'?coverage='+coverage+'&profile='+encodeURIComponent(profile));
}
export function uploadSequenceFrame(project:string,key:string,file:File,onProgress:(done:number,total:number)=>void,textLayer?:TextLayer){
  if(file.size>32*1024*1024)return Promise.reject(new Error('Choose a PNG under 32 MB.'));
  return transfer('/projects/'+project+'/sequences/import/'+key,file,'image/png',['image/png'],'Choose a prepared PNG.',onProgress,
    textLayer?{'X-Text-Layer':encodeURIComponent(JSON.stringify(textLayer))}:{});
}
function transfer(path:string,file:File,mime:string,allowed:string[],message:string,onProgress:(done:number,total:number)=>void,headers:Record<string,string>={},onXhr?:(xhr:XMLHttpRequest)=>void,maxBytes=128*1024*1024):Promise<unknown>{
  return new Promise((resolve,reject)=>{
    if (!allowed.includes(mime)||file.size>maxBytes||file.size<16) {
      reject(new Error(message)); return;
    }
    const xhr=new XMLHttpRequest();
    xhr.open('POST','/api'+path);
    xhr.setRequestHeader('Content-Type',mime);
    xhr.setRequestHeader('X-Wanderer','1');
    xhr.setRequestHeader('X-File-Name',encodeURIComponent(file.name));
    for(const [name,value] of Object.entries(headers))xhr.setRequestHeader(name,value);
    xhr.upload.addEventListener('progress',e=>{ if(e.lengthComputable) onProgress(e.loaded,e.total); });
    xhr.addEventListener('load',()=>{
      if(xhr.status===201){let body:unknown=undefined;try{body=JSON.parse(xhr.responseText);}catch{/* no JSON body */}resolve(body);}
      else {
        let message='The file could not be imported.';
        try { message=JSON.parse(xhr.responseText).error||message; } catch { /* non-JSON response */ }
        reject(new Error(message));
      }
    });
    xhr.addEventListener('error',()=>reject(new Error('The upload ended. Check Jobs for its status.')));
    xhr.addEventListener('abort',()=>reject(new Error('Upload cancelled.')));
    onXhr?.(xhr);
    xhr.send(file);
  });
}

/** Audio Production library: any audio or video the server's own limits allow. The server checks the contents; this only avoids sending a file it will refuse. */
export function uploadLibraryFile(file:File,mime:string,maxBytes:number,onProgress:(done:number,total:number)=>void,onXhr?:(xhr:XMLHttpRequest)=>void){
  return transfer('/audio-production/library',file,mime,[mime],'Choose an audio or video file.',onProgress,{},onXhr,maxBytes);
}
