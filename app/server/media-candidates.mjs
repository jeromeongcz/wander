import {createHash,randomUUID} from 'node:crypto';
import {execFile} from 'node:child_process';
import {access,open,readFile,rename,rm,stat} from 'node:fs/promises';
import {join} from 'node:path';
import {probe} from './export/native.mjs';
import {mediaTiming,mediaKinds,mediaProblem,mediaWarnings,maxBytesFor,mediaLimits,parseMediaTarget,parseRate} from '../shared/media-validation.ts';

// Uploaded production media (Hybrid Media Production V1, Phase 1B).
// Each upload becomes an unapproved candidate for one target. Originals are kept unchanged, every version is
// retained, and only an explicit approval marks a version as the one for its target. Production use of these
// candidates is wired in by the later phases; this module only stores, validates, shows and approves them.

export class MediaCandidateError extends Error {
  constructor(status,message){super(message);this.status=status;}
}
const fail=(status,message)=>{throw new MediaCandidateError(status,message);};
const ffmpegPath=()=>process.env.HYPERFRAMES_FFMPEG_PATH||'ffmpeg';

/** Identify the container and picture format from the first bytes. Returns a declared MIME type or null. */
export function sniffMedia(head){
  if(head.length>=8&&head.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return 'image/png';
  if(head.length>=3&&head[0]===255&&head[1]===216&&head[2]===255)return 'image/jpeg';
  if(head.length>=12&&head.toString('ascii',0,4)==='RIFF'&&head.toString('ascii',8,12)==='WEBP')return 'image/webp';
  if(head.length>=12&&head.toString('ascii',4,8)==='ftyp')return 'video/mp4';
  if(head.length>=4&&head.subarray(0,4).equals(Buffer.from([0x1a,0x45,0xdf,0xa3]))&&head.includes(Buffer.from('webm')))return 'video/webm';
  return null;
}

/** Reads the probe output into the facts the shared rules use. Missing fields stay null. */
export function summarizeProbe(info,mime,bytes){
  const video=info.streams?.find(s=>s.codec_type==='video');
  const audio=info.streams?.find(s=>s.codec_type==='audio');
  const format=String(info.format?.format_name??'');
  const containerOk=mime==='video/mp4'?format.includes('mp4'):mime==='video/webm'?format.includes('webm'):true;
  const rotation=Number(video?.side_data_list?.find(d=>d.rotation!==undefined)?.rotation??video?.tags?.rotate??0)||0;
  const fps=parseRate(video?.avg_frame_rate);
  const realFps=parseRate(video?.r_frame_rate);
  const duration=Number(video?.duration??info.format?.duration);
  return {
    containerOk,
    info:{
      mime,bytes,
      codec:video?.codec_name??null,
      width:video?.width??null,
      height:video?.height??null,
      duration:Number.isFinite(duration)&&duration>0?duration:null,
      fps,
      // An average rate that differs from the base rate means timestamps are irregular.
      variableFrameRate:!!(fps&&realFps&&Math.abs(fps-realFps)/realFps>0.001),
      hasAudio:!!audio,
      rotation:((rotation%360)+360)%360,
    },
  };
}

function runFfmpeg(args,signal){
  return new Promise((resolve,reject)=>{
    execFile(ffmpegPath(),args,{maxBuffer:1024*1024,timeout:60_000,signal},(error,_stdout,stderr)=>{
      if(error)reject(new Error(String(stderr||error.message).slice(0,300)));else resolve();
    });
  });
}

export function createMediaCandidates({store,media,probeFile=probe,now=()=>Date.now(),resolveCoverage=null,resolveCoverageTarget=null}){
  const {get,all,run,tx,exec}=store;
  exec(`CREATE TABLE IF NOT EXISTS media_candidates(
    id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id),
    target_kind TEXT NOT NULL, target_key TEXT NOT NULL, kind TEXT NOT NULL,
    name TEXT NOT NULL, mime TEXT NOT NULL, bytes INTEGER NOT NULL, sha256 TEXT NOT NULL,
    width INTEGER, height INTEGER, duration REAL, fps REAL, codec TEXT,
    variable_frame_rate INTEGER NOT NULL DEFAULT 0, has_audio INTEGER NOT NULL DEFAULT 0, rotation INTEGER NOT NULL DEFAULT 0,
    state TEXT NOT NULL, approved INTEGER NOT NULL DEFAULT 0, provenance TEXT NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS media_candidates_target ON media_candidates(project_id,target_kind,target_key,created);`);
  // Phase 3B, additive: where a video must play (coverage) and the record made when it was approved (receipt).
  if(!all('PRAGMA table_info(media_candidates)').some(c=>c.name==='coverage'))exec('ALTER TABLE media_candidates ADD COLUMN coverage TEXT');
  if(!all('PRAGMA table_info(media_candidates)').some(c=>c.name==='receipt'))exec('ALTER TABLE media_candidates ADD COLUMN receipt TEXT');
  const uploading=new Set();
  const requireProject=id=>{if(!get('SELECT id FROM projects WHERE id=?',id))fail(404,'Project not found.');};
  const rowFor=(projectId,id)=>get('SELECT * FROM media_candidates WHERE project_id=? AND id=?',projectId,id)??fail(404,'Media candidate not found.');
  // The coverage the plan requires now, or null when no coverage applies or it can no longer be resolved.
  const liveCoverage=row=>{
    if(!resolveCoverage||!row.coverage)return null;
    try{return resolveCoverage(row.project_id,row.target_key,JSON.parse(row.coverage).coverage);}catch{return null;}
  };
  const sameCoverage=(a,b)=>!!b&&a.coverage===b.coverage&&a.startSeconds===b.startSeconds&&Math.abs(a.endSeconds-b.endSeconds)<1e-6;
  // A clip fits when its length matches the required length within one frame at 24 fps (the slowest export rate).
  const fitOf=(clipSeconds,requiredSeconds)=>{
    const diff=clipSeconds-requiredSeconds,tolerance=mediaTiming.toleranceSeconds;
    return Math.abs(diff)<=tolerance?'fits':diff<0?'short':'long';
  };
  const view=row=>{
    const coverage=row.coverage?JSON.parse(row.coverage):null;
    return {
      id:row.id,targetKind:row.target_kind,targetKey:row.target_key,kind:row.kind,name:row.name,mime:row.mime,bytes:row.bytes,
      sha256:row.sha256,width:row.width,height:row.height,duration:row.duration,fps:row.fps,codec:row.codec,
      variableFrameRate:!!row.variable_frame_rate,hasAudio:!!row.has_audio,rotation:row.rotation,
      state:row.state,approved:!!row.approved,provenance:JSON.parse(row.provenance),created:row.created,updated:row.updated,
      coverage,receipt:row.receipt?JSON.parse(row.receipt):null,
      // Outdated: the opening frame or shot changed after this clip was uploaded, so it must be uploaded again.
      outdated:!!coverage&&!sameCoverage(coverage,liveCoverage(row)),
    };
  };
  const removeFiles=async ids=>{for(const id of ids){await rm(join(media,id),{force:true});await rm(join(media,id+'.thumb.png'),{force:true});}};
  const thumbnailPath=id=>join(media,id+'.thumb.png');

  return {
    list(projectId,targetText){
      requireProject(projectId);
      const target=parseMediaTarget(targetText)??fail(400,'Choose a valid target for this media.');
      return all('SELECT * FROM media_candidates WHERE project_id=? AND target_kind=? AND target_key=? ORDER BY created DESC,id',projectId,target.kind,target.key).map(view);
    },
    get(projectId,id){requireProject(projectId);return view(rowFor(projectId,id));},
    coverageOptions(projectId,id){
      requireProject(projectId);const row=rowFor(projectId,id);
      if(row.kind!=='video'||row.state!=='candidate')fail(409,'Choose an available uploaded video.');
      if(!resolveCoverageTarget)fail(500,'Coverage switching is not available.');
      const sources=[],seen=new Set();let ancestor=row;
      while(ancestor&&!seen.has(ancestor.id)&&seen.size<32){
        seen.add(ancestor.id);
        if(ancestor.state==='candidate'&&ancestor.target_kind===row.target_kind&&ancestor.target_key===row.target_key)sources.push(view(ancestor));
        const parent=JSON.parse(ancestor.provenance).derivedFrom;
        ancestor=parent?get('SELECT * FROM media_candidates WHERE project_id=? AND id=?',projectId,parent):null;
      }
      return {frame:resolveCoverageTarget(projectId,row.target_key,'frame'),shot:resolveCoverageTarget(projectId,row.target_key,'shot'),sources};
    },
    /** Stream the body to a temporary file, verify it, probe it, then store it as an unapproved candidate. */
    async upload(projectId,{targetText,name,size,stream,contentType,source='manual-upload',note=null,coverage=null,keepAudio=false}){
      requireProject(projectId);
      const target=parseMediaTarget(targetText)??fail(400,'Choose a valid target for this media.');
      const kind=mediaKinds[contentType];
      if(!kind)fail(415,'Use a PNG, JPEG, WebP, MP4 or WebM file.');
      if(!Number.isSafeInteger(size)||size<mediaLimits.minBytes||size>maxBytesFor(kind))
        fail(413,kind==='image'?'Choose an image from 16 bytes to 32 MB.':'Choose a video from 16 bytes to 128 MB.');
      if(typeof name!=='string'||!name.trim()||name.length>200)fail(400,'Use a file name of 1 to 200 characters.');
      // An opening frame takes video only (its picture uses Upload image). The coverage must be chosen and resolved from the plan.
      let resolved=null;
      if(target.kind==='opening'||target.kind==='keyframe'){
        if(kind!=='video')fail(415,target.kind==='opening'?'Upload an opening picture with Upload image. This route takes video.':'Upload a keyframe picture with Upload image. This route takes video.');
        if(!resolveCoverage)fail(500,'Coverage is not available.');
        // A keyframe clip always covers its keyframe interval; an opening clip chooses its coverage.
        const useCoverage=target.kind==='keyframe'?'keyframe':coverage;
        if(target.kind==='opening'&&!['opening','shot'].includes(useCoverage))fail(400,'Choose the opening interval or the entire shot.');
        resolved=resolveCoverage(projectId,target.key,useCoverage);
      }
      if(uploading.has(projectId))fail(409,'A media upload is already in progress for this project.');
      uploading.add(projectId);
      const id=randomUUID(),saved=join(media,id),temp=saved+'.part';
      const digest=createHash('sha256');
      let handle=null,count=0,head=Buffer.alloc(0),committed=false;
      try{
        handle=await open(temp,'wx',0o600);
        for await(const chunk of stream){
          count+=chunk.length;
          if(count>size)fail(400,'The upload is larger than announced.');
          if(head.length<32)head=Buffer.concat([head,chunk.subarray(0,32-head.length)]);
          digest.update(chunk);
          await handle.write(chunk);
        }
        await handle.close();handle=null;
        if(count!==size)fail(400,'The upload was incomplete.');
        const sniffed=sniffMedia(head);
        if(sniffed!==contentType)fail(415,'The file does not match the selected media type.');
        let info;
        try{info=await probeFile(temp);}catch{fail(422,'The file could not be read. Check that it is complete and not damaged.');}
        const {containerOk,info:facts}=summarizeProbe(info,contentType,count);
        if(!containerOk)fail(415,'The file’s container does not match its type.');
        const problem=mediaProblem(facts);
        if(problem)fail(problem.status,problem.message);
        const warnings=mediaWarnings(facts);
        // Phase 6.4: source audio stays muted unless explicitly kept. A clip with no audio track cannot keep audio that isn't there.
        if(keepAudio&&!facts.hasAudio)fail(400,'This clip has no audio track to keep.');
        const coverageRecord=resolved?{...resolved,clipSeconds:facts.duration,fit:fitOf(facts.duration,resolved.requiredSeconds),audio:keepAudio?'kept':'muted'}:null;
        await rename(temp,saved);
        const sha256=digest.digest('hex');
        const at=now();
        tx(()=>{
          run(`INSERT INTO media_candidates (id,project_id,target_kind,target_key,kind,name,mime,bytes,sha256,width,height,duration,fps,codec,
            variable_frame_rate,has_audio,rotation,state,approved,provenance,created,updated,coverage) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
            id,projectId,target.kind,target.key,kind,name.trim(),contentType,count,sha256,facts.width,facts.height,facts.duration,facts.fps,facts.codec,
            facts.variableFrameRate?1:0,facts.hasAudio?1:0,facts.rotation,'candidate',0,
            JSON.stringify({source,externalProvider:null,actualPrompt:null,intendedStyle:null,note,warnings,uploadedAt:at,
              generation:null,seed:null,checkpoint:null}),at,at,coverageRecord?JSON.stringify(coverageRecord):null);
        });
        committed=true;
        return view(rowFor(projectId,id));
      }finally{
        if(handle)await handle.close().catch(()=>{});
        if(!committed){await rm(temp,{force:true});await rm(saved,{force:true});}
        uploading.delete(projectId);
      }
    },
    /** Marks one candidate as the approved version of its target. The earlier approved version stays in history. */
    approve(projectId,id,{startSeconds}={}){
      requireProject(projectId);
      const row=rowFor(projectId,id);
      if(row.state!=='candidate')fail(409,'Only a candidate can be approved.');
      const at=now();
      let receipt=null;
      if(row.coverage){
        const c=JSON.parse(row.coverage);
        const clip=c.clipSeconds.toFixed(2),need=c.requiredSeconds.toFixed(2);
        if(c.fit==='short')fail(409,`This clip is ${clip} s, shorter than the ${need} s it must cover. Upload a clip of the right length.`);
        // Phase 6: a longer clip is used from a chosen start, for exactly the required length. The start is never guessed.
        let trimStartSeconds=0;
        if(c.fit==='long'){
          if(startSeconds===undefined||startSeconds===null||startSeconds==='')fail(409,`This clip is ${clip} s, longer than the ${need} s it must cover. Choose where it starts.`);
          trimStartSeconds=Number(startSeconds);
          if(!Number.isFinite(trimStartSeconds)||trimStartSeconds<0||trimStartSeconds+c.requiredSeconds>c.clipSeconds+1/24)
            fail(409,`Choose a start from 0 to ${(c.clipSeconds-c.requiredSeconds).toFixed(2)} s, so that ${need} s remain.`);
        }
        if(!sameCoverage(c,liveCoverage(row)))fail(409,'The opening frame or shot changed after this clip was uploaded. Upload it again for the current plan.');
        // The receipt records what was approved. Approval does not change production: nothing is activated here.
        receipt={approvedAt:at,sha256:row.sha256,mime:row.mime,bytes:row.bytes,targetKind:row.target_kind,targetKey:row.target_key,
          coverage:c.coverage,startSeconds:c.startSeconds,endSeconds:c.endSeconds,requiredSeconds:c.requiredSeconds,clipSeconds:c.clipSeconds,fit:c.fit,audio:c.audio,
          trimStartSeconds,activated:false};
      }
      tx(()=>{
        run('UPDATE media_candidates SET approved=0,updated=? WHERE project_id=? AND target_kind=? AND target_key=? AND approved=1',at,projectId,row.target_kind,row.target_key);
        run('UPDATE media_candidates SET approved=1,updated=?,receipt=? WHERE id=?',at,receipt?JSON.stringify(receipt):null,id);
      });
      return view(rowFor(projectId,id));
    },
    /** Phase 6: a timed copy of an uploaded clip, as a new candidate. The source range is retimed by the chosen speed and encoded
     * at 24 fps with its source audio muted. The source stays as it was; the copy records what was done to it. */
    async derive(projectId,sourceId,{startSeconds,endSeconds,speed,keepAudio=false,coverageMode=null}){
      requireProject(projectId);
      const source=rowFor(projectId,sourceId);
      if(source.kind!=='video')fail(415,'Only a video can be timed.');
      if(source.state!=='candidate')fail(409,'Choose an available uploaded video.');
      if(!(speed>=mediaTiming.minSpeed&&speed<=mediaTiming.maxSpeed))fail(400,'Choose a playback speed from 0.5× to 2×.');
      if(!(Number.isFinite(startSeconds)&&Number.isFinite(endSeconds)&&startSeconds>=0&&endSeconds>startSeconds&&endSeconds<=source.duration+1e-6))
        fail(400,`Choose a range inside the clip (0 to ${source.duration.toFixed(2)} s).`);
      if(!resolveCoverage)fail(500,'Coverage is not available.');
      const coverage=source.coverage?JSON.parse(source.coverage):null;
      if(!coverage)fail(409,'Only a clip for a picture or a shot can be timed.');
      if(coverageMode!==null&&!['frame','shot'].includes(coverageMode))fail(400,'Choose this frame only or the entire shot.');
      if(coverageMode!==null&&!resolveCoverageTarget)fail(500,'Coverage switching is not available.');
      const destination=coverageMode===null?{targetKind:source.target_kind,targetKey:source.target_key}:resolveCoverageTarget(projectId,source.target_key,coverageMode);
      const live=coverageMode===null?resolveCoverage(projectId,source.target_key,coverage.coverage):destination;
      if(coverageMode!==null&&fitOf((endSeconds-startSeconds)/speed,live.requiredSeconds)!=='fits')fail(409,'Trim or retime the clip to match the selected coverage duration.');
      if(uploading.has(projectId))fail(409,'A media upload is already in progress for this project.');
      uploading.add(projectId);
      const id=randomUUID(),saved=join(media,id),temp=saved+'.part';
      let committed=false;
      try{
        const fps=24,span=endSeconds-startSeconds,effective=span/speed;
        if(keepAudio&&!source.has_audio){
          // Older timed copies may have a false audio flag despite retaining an encoded audio track.
          const originalInfo=await probeFile(join(media,source.id));
          if(!originalInfo.streams?.some(stream=>stream.codec_type==='audio'))fail(400,'This clip has no audio track to keep.');
        }
        const audioArgs=keepAudio?['-filter:a',`atempo=${Math.max(.5,Math.min(2,speed))}`,'-c:a','aac']:['-an'];
        await runFfmpeg(['-v','error','-y','-ss',String(startSeconds),'-t',String(span),'-i',join(media,source.id),
          '-filter:v',`setpts=(PTS-STARTPTS)/${speed},fps=${fps}`,...audioArgs,'-c:v','libx264','-pix_fmt','yuv420p','-movflags','+faststart','-f','mp4',temp],undefined);
        let info;
        try{info=await probeFile(temp);}catch{fail(422,'The timed copy could not be read.');}
        const {containerOk,info:facts}=summarizeProbe(info,'video/mp4',(await stat(temp)).size);
        if(!containerOk)fail(415,'The timed copy does not have a readable video.');
        const problem=mediaProblem(facts);
        if(problem)fail(problem.status,problem.message);
        const bytes=(await stat(temp)).size;
        const coverageRecord={...live,clipSeconds:facts.duration,fit:fitOf(facts.duration,live.requiredSeconds),audio:keepAudio?'kept':'muted'};
        if(coverageMode!==null&&coverageRecord.fit!=='fits')fail(409,'The adapted clip does not fit the selected coverage duration.');
        await rename(temp,saved);
        const sha256=createHash('sha256').update(await readFile(saved)).digest('hex');
        const at=now();
        tx(()=>{
          run(`INSERT INTO media_candidates (id,project_id,target_kind,target_key,kind,name,mime,bytes,sha256,width,height,duration,fps,codec,
            variable_frame_rate,has_audio,rotation,state,approved,provenance,created,updated,coverage) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
            id,projectId,destination.targetKind,destination.targetKey,'video',source.name.replace(/\.[^.]+$/,'')+' · timed '+speed+'×.mp4',
            'video/mp4',bytes,sha256,facts.width,facts.height,facts.duration,facts.fps,facts.codec,facts.variableFrameRate?1:0,facts.hasAudio?1:0,facts.rotation,'candidate',0,
            JSON.stringify({source:'timed-copy',externalProvider:null,actualPrompt:null,intendedStyle:null,note:null,warnings:[],uploadedAt:at,
              derivedFrom:source.id,...(coverageMode!==null?{coverageChange:{from:coverage.coverage,to:live.coverage}}:{}),timing:{startSeconds,endSeconds,speed,sourceSeconds:span,effectiveSeconds:effective,fps,audio:keepAudio?'kept':'muted'},
              generation:null,seed:null,checkpoint:null}),at,at,JSON.stringify(coverageRecord));
        });
        committed=true;
        return view(rowFor(projectId,id));
      }finally{
        if(!committed){await rm(temp,{force:true});await rm(saved,{force:true});}
        uploading.delete(projectId);
      }
    },
    /** Hides a candidate from review. Its file is kept so history and restoration stay possible. */
    discard(projectId,id){
      requireProject(projectId);
      const row=rowFor(projectId,id);
      if(row.approved)fail(409,'Approve another version before discarding the approved one.');
      run("UPDATE media_candidates SET state='discarded',updated=? WHERE id=?",now(),id);
      return view(rowFor(projectId,id));
    },
    file(projectId,id){
      requireProject(projectId);
      const row=rowFor(projectId,id);
      return {path:join(media,row.id),mime:row.mime,name:row.name};
    },
    /** A still picture for review. Images are shown from their original file; videos get one frame on demand, cached beside the original. */
    async thumbnail(projectId,id,{seconds=0,signal}={}){
      requireProject(projectId);
      const row=rowFor(projectId,id);
      if(row.kind==='image')return {path:join(media,row.id),mime:row.mime};
      const out=thumbnailPath(row.id);
      const at=Math.min(Math.max(0,Number.isFinite(seconds)?seconds:0),Math.max(0,(row.duration??0)-0.04));
      try{await access(out);}catch{
        const temp=out+'.part';
        try{
          await runFfmpeg(['-nostdin','-v','error','-ss',at.toFixed(3),'-i',join(media,row.id),'-frames:v','1','-vf','scale=480:-2','-c:v','png','-f','image2','-y',temp],signal);
          await rename(temp,out);
        }catch(error){
          await rm(temp,{force:true});
          fail(422,'A preview frame could not be made from this clip.');
        }
      }
      return {path:out,mime:'image/png'};
    },
    /** Ids and file ids a project owns, read before deletion so files can be removed afterwards. */
    fileIdsFor(projectId){return all('SELECT id FROM media_candidates WHERE project_id=?',projectId).map(row=>row.id);},
    async removeFiles(ids){await removeFiles(ids);},
    /** Used by the startup sweep: a candidate file or its thumbnail is kept while its row exists. */
    isKnownFile(name){
      const id=name.endsWith('.thumb.png')?name.slice(0,-'.thumb.png'.length):name;
      return !!get('SELECT id FROM media_candidates WHERE id=?',id);
    },
  };
}
