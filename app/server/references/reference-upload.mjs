import {createHash,randomUUID} from 'node:crypto';
import {execFile} from 'node:child_process';
import {mkdtemp,open,readFile,rename,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {probe} from '../export/native.mjs';
import {sniffMedia,summarizeProbe} from '../media-candidates.mjs';
import {mediaProblem} from '../../shared/media-validation.ts';
import {inspectArtwork} from '../images/inspection.mjs';
import {ImageGenError} from './error.mjs';

// Phase 2: an externally made reference image enters the existing reference workflow. It becomes an image
// candidate of the asset (imagegen_results with requirement_id), so the same review, approval, history,
// restoration and conditioning apply as for a generated reference. Nothing is approved automatically.

// Reference conditioning reads images up to 16 MB (engine localAsset), so uploads above that could never be used.
export const referenceUploadMax=16*1024*1024;
export const referenceMimes=['image/png','image/jpeg','image/webp'];
const err=(status,message,code)=>new ImageGenError(status,message,code);
const ffmpegPath=()=>process.env.HYPERFRAMES_FFMPEG_PATH||'ffmpeg';
const runFfmpeg=(args)=>new Promise((resolve,reject)=>{
  execFile(ffmpegPath(),args,{maxBuffer:1024*1024,timeout:60_000},(error,_out,stderr)=>error?reject(new Error(String(stderr||error.message).slice(0,300))):resolve());
});

export function createReferenceUpload({store,media,publish,requirements,probeFile=probe,now=()=>Date.now()}){
  const {get,all,run,tx}=store;
  const uploading=new Set();
  // Inspection is pixel-based and reads PNG. JPEG and WebP are decoded to a temporary PNG of the same size; the stored file is untouched.
  async function pixelsForInspection(path,mime){
    if(mime==='image/png')return readFile(path);
    const dir=await mkdtemp(join(tmpdir(),'wanderer-ref-inspect-'));
    try{
      const out=join(dir,'inspect.png');
      await runFfmpeg(['-nostdin','-v','error','-i',path,'-frames:v','1','-f','image2','-c:v','png','-y',out]);
      return await readFile(out);
    }finally{await rm(dir,{recursive:true,force:true});}
  }
  return {
    async upload(assetId,{name,size,stream,contentType}){
      const row=requirements.one(assetId);
      if(row.identity_source)throw err(409,'Upload this picture on the shared identity owner.','identity_shared');
      if(!referenceMimes.includes(contentType))throw err(415,'Use a PNG, JPEG or WebP image for a reference.');
      if(!Number.isSafeInteger(size)||size<16||size>referenceUploadMax)throw err(413,'Choose a reference image from 16 bytes to 16 MB.');
      if(typeof name!=='string'||!name.trim()||name.length>200)throw err(400,'Use a file name of 1 to 200 characters.');
      const scenes=all('SELECT id FROM scenes WHERE project_id=? ORDER BY created,rowid',row.project_id).map(x=>x.id);
      const sceneId=row.scenes.find(id=>scenes.includes(id))??scenes[0];
      if(!sceneId)throw err(409,'Add a scene first. Uploaded pictures are saved to a scene.','no_scene');
      if(get("SELECT id FROM jobs WHERE scene_id=? AND state='running'",sceneId))throw err(409,'This scene already has an active import.','busy');
      if(uploading.has(row.project_id))throw err(409,'An upload is already in progress for this project.','busy');
      uploading.add(row.project_id);
      const id=randomUUID(),saved=join(media,id),temp=saved+'.part';
      const digest=createHash('sha256');
      let handle=null,count=0,head=Buffer.alloc(0),committed=false;
      try{
        handle=await open(temp,'wx',0o600);
        for await(const chunk of stream){
          count+=chunk.length;
          if(count>size)throw err(400,'The upload is larger than announced.');
          if(head.length<32)head=Buffer.concat([head,chunk.subarray(0,32-head.length)]);
          digest.update(chunk);
          await handle.write(chunk);
        }
        await handle.close();handle=null;
        if(count!==size)throw err(400,'The upload was incomplete.');
        if(sniffMedia(head)!==contentType)throw err(415,'The file does not match the selected media type.');
        let info;
        try{info=await probeFile(temp);}catch{throw err(422,'The file could not be read. Check that it is complete and not damaged.');}
        const {info:facts}=summarizeProbe(info,contentType,count);
        const problem=mediaProblem(facts);
        if(problem)throw err(problem.status,problem.message);
        let inspection;
        try{inspection=inspectArtwork(await pixelsForInspection(temp,contentType),{width:facts.width,height:facts.height,alpha:false});}
        catch{throw err(422,'The picture could not be checked. Export it again as a standard PNG, JPEG or WebP.');}
        await rename(temp,saved);
        const at=now(),job=randomUUID();
        tx(()=>{
          run('INSERT INTO jobs(id,scene_id,name,state,stage,done,total,created,updated,detail) VALUES (?,?,?,?,?,?,?,?,?,?)',job,sceneId,'Reference upload · '+row.name,'completed','Saved',count,count,at,at,null);
          run('INSERT INTO assets (id,scene_id,name,mime,bytes,created) VALUES (?,?,?,?,?,?)',id,sceneId,name.trim(),contentType,count,at);
          run("INSERT INTO imagegen_results (id,job_id,scene_id,project_id,state,meta,created,requirement_id) VALUES (?,?,?,?,'candidate',?,?,?)",
            id,job,sceneId,row.project_id,JSON.stringify({
              model:'local-upload',source:'upload',name:name.trim(),sha256:digest.digest('hex'),width:facts.width,height:facts.height,bytes:count,mime:contentType,
              alpha:false,seconds:0,flags:[],
              rights:'Uploaded local reference image. Review its license before publishing.',
              // Intended style is what the project asked for. The style actually used is unknown, so it is recorded as null.
              renderingStyle:null,intendedStyle:row.renderingStyle??null,
              identityRevision:row.identityRevision,inspection,uploadedAt:at,
              prompt:null,negative:null,externalPrompt:null,generation:null,seed:null,checkpoint:null,
            }),at,row.id);
          run('UPDATE jobs SET updated=? WHERE id=?',at,job);
        });
        committed=true;
        publish();
        return {resultId:id,requirementId:row.id,sceneId,width:facts.width,height:facts.height,warnings:inspection.warnings,blocking:inspection.blocking};
      }finally{
        if(handle)await handle.close().catch(()=>{});
        if(!committed){await rm(temp,{force:true});await rm(saved,{force:true});}
        uploading.delete(row.project_id);
      }
    },
  };
}
