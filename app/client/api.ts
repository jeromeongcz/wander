import type {TextLayer} from '../shared/text-layer.ts';
/** A Blob is sent as it is, anything else as JSON. */
export async function request<T>(path:string, body?:unknown, method=body===undefined?'GET':'POST'):Promise<T> {
  const response = await fetch('/api'+path, {method,headers:{'X-Wanderer':'1',...(body===undefined?{}:{'Content-Type':body instanceof Blob?body.type:'application/json'})},...(body===undefined?{}:{body:body instanceof Blob?body:JSON.stringify(body)})});
  const value=await response.json();
  if (!response.ok) throw Object.assign(new Error(value.error || 'WanderHub could not complete the request.'),{...(value.choices?{choices:value.choices}:{}),...(value.signedOut?{signedOut:true}:{})});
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
export type OpeningVideo={kind?:'image'|'video';id:string;name:string;mime:string;state:string;approved:boolean;outdated:boolean;sha256:string;
  hasAudio?:boolean;duration?:number;provenance?:{source?:string;derivedFrom?:string;coverageChange?:{from:string;to:string};timing?:{startSeconds:number;endSeconds:number;speed:number}};receipt?:{trimStartSeconds:number;requiredSeconds:number;fit:'fits'|'short'|'long'}|null;
  coverage:{coverage:'shot'|'opening'|'keyframe';startSeconds:number;endSeconds:number;requiredSeconds:number;clipSeconds:number;fit:'fits'|'short'|'long';audio:string}|null;};
/** Phase 8 intervals: the approved clips that own part of a shot, and changing them. */
export type ShotInterval={candidateId:string;fingerprint:string;mime:string;startSeconds:number;endSeconds:number;trimStartSeconds:number;requiredSeconds:number;sha256:string};
/** Phase 8 continuity: where the shot's media changes, with notes from the plan (not a visual comparison). */
export type ContinuityNotes={shotId:string;guidance:string;movement:string|null;
  boundaries:{at:number;from:string;to:string;label:string;guidance:string}[];
  intervals:{candidateId:string;startSeconds:number;endSeconds:number;changes:string[]}[]};
/** Phase 6: a clip longer than its interval is approved from the second it starts at. */
/** Phase 6: a timed copy of an uploaded clip at a playback speed, as a new candidate. The source stays unchanged. */
export type SavedVideoCoverage={sources:OpeningVideo[];frame:{requiredSeconds:number;targetKey:string};shot:{requiredSeconds:number;targetKey:string}};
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
/** A recording or video for Voice Cloning. The server keeps only a short sample, never the file. */
export function uploadVoiceSample(file:File,mime:string,maxBytes:number,onProgress:(done:number,total:number)=>void,onXhr?:(xhr:XMLHttpRequest)=>void){
  return transfer('/audio-production/voice-studio/intake',file,mime,[mime],'Choose an audio file (WAV, MP3, M4A, FLAC, OGG) or a video file (MP4, MOV, WebM), under 500 MB.',onProgress,{},onXhr,maxBytes);
}
/** An MP3 for Audio Mixing, or a video whose sound the server keeps as an MP3. */
export function uploadMixAudio(file:File,mime:string,onProgress:(done:number,total:number)=>void){
  return transfer('/audio-production/library?for=mixing',file,mime,[mime],'This file is empty or too large.',onProgress,{},undefined,16*1024**3);
}
export function uploadLibraryFile(file:File,mime:string,maxBytes:number,onProgress:(done:number,total:number)=>void,onXhr?:(xhr:XMLHttpRequest)=>void){
  return transfer('/audio-production/library',file,mime,[mime],'Choose an audio or video file.',onProgress,{},onXhr,maxBytes);
}
