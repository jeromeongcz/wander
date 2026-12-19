// Phase 3C: an approved full-shot video that replaces a shot's native picture in export.
// Pure: the caller supplies the shot as the sequence export builds it, and the approved clip's record.

/** The export scene for a shot whose picture is an approved full-shot clip. The clip is the whole picture: the native
 * layers, effects and camera are not drawn. Dialogue, sound effects and captions (the shot's audio and cues) are kept. */
export function sourceVideoScene(shot,video,assetFor,audioStart=0){
  if(!video||!video.candidateId||!/^video\//.test(video.mime??''))throw new Error('An activated shot needs an approved clip.');
  // Phase 6.4: when the clip's own audio is kept (not muted), mix it in as an extra track at a conservative default gain.
  // The preview does not play it: scrubbing seeks a muted video element, which is not compatible with continuous audio
  // playback, so kept source audio is export-only. Like every track of the shot it is placed in shot time, so an interval clip's
  // audio starts where its interval does.
  const keptAudio=video.audio==='kept'?[{id:'source-audio',start:audioStart,duration:shot.seconds,offset:video.trimStartSeconds??0,gain:.5,asset:{id:video.candidateId,mime:video.mime}}]:[];
  return {
    id:shot.id,sceneId:shot.sceneId,seconds:shot.seconds,fixedLength:true,mediaStart:video.trimStartSeconds??0,
    layers:[],asset:{id:video.candidateId,mime:video.mime},motion:{seconds:shot.seconds},sound:null,
    sequence:{...shot,effectVideoId:video.candidateId,layers:[],audio:[...shot.audio.map(track=>({...track,asset:assetFor(track.src)})),...keptAudio]},
  };
}

/** The video a shot shows, or null. Only the fields the export and the approval signature need. */
export function activeSourceVideo(row){
  if(!row)return null;
  const receipt=row.receipt?JSON.parse(row.receipt):null;
  return {candidateId:row.candidate_id,sha256:row.sha256,mime:row.mime,fingerprint:row.fingerprint,
    coverage:'shot',startSeconds:row.start_seconds,endSeconds:row.end_seconds,requiredSeconds:row.required_seconds,trimStartSeconds:row.trim_start??0,
    audio:receipt?.audio??'muted'};
}

/** Phase 8 (intervals): a shot whose approved clips own some intervals is exported as native windows and clip windows, in order.
 * `plainScene(shot,seconds)` builds an ordinary scene for a window of the shot; `assetFor` resolves the shot's audio. The caller has
 * validated the timeline. Every window keeps the shot's full animation length and its own start, so the moments match the shot. */
export function hybridScenes(shot,intervals,{plainScene,assetFor}){
  const length=shot.seconds;
  const sorted=[...intervals].sort((a,b)=>a.startSeconds-b.startSeconds);
  const out=[];
  let cursor=0;
  const native=(from,to)=>{if(to-from>1e-6)out.push({...plainScene(shot,to-from),animationOffset:from,animationSeconds:length});};
  for(const v of sorted){
    native(cursor,v.startSeconds);
    const clip=sourceVideoScene({...shot,seconds:v.endSeconds-v.startSeconds},{candidateId:v.candidateId,mime:v.mime,trimStartSeconds:v.trimStartSeconds,audio:v.audio},assetFor,v.startSeconds);
    out.push({...clip,animationOffset:v.startSeconds,animationSeconds:length});
    cursor=v.endSeconds;
  }
  native(cursor,length);
  return out;
}
