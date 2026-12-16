// Video and audio references for Story DNA. The file is stored once under its own fingerprint, transcribed on this computer with the
// existing whisper.cpp recognizer, one file at a time, and the transcript is cached by file + language + model.
import {createHash,randomUUID} from 'node:crypto';
import {mkdirSync,readdirSync,rmSync} from 'node:fs';
import {open,rename,rm,statfs} from 'node:fs/promises';
import {join} from 'node:path';
import {probe} from '../export/native.mjs';
import {sniffMedia} from '../audio-production/library.mjs';
import {createGlobalJobs} from '../audio-production/jobs.mjs';
import {MODEL} from '../audio/recognizer.mjs';
import {dnaLimits,dnaLanguages} from '../../shared/story-dna.ts';

const accepted=new Set(['audio/wav','audio/mpeg','audio/mp4','video/mp4','video/quicktime','video/webm']);
const megabytes=bytes=>bytes>=1024**3?`${(bytes/1024**3).toFixed(1)} GB`:`${Math.max(1,Math.round(bytes/1024**2))} MB`;

/** Timed words as readable lines: a new line at the end of a sentence, or after about 15 seconds without one. */
export function linesOf(words){
  const lines=[];let line=null;
  for(const word of words){
    if(!line){line={start:word.start,text:word.text};lines.push(line);}
    else line.text+=' '+word.text;
    if(/[.!?…]["”’)]?$/.test(word.text)||word.end-line.start>=15)line=null;
  }
  return lines;
}

export function createReferenceMedia({store,dir,recognizer,lock,limits,publish,fail,probeFile=probe}){
  const {get,all,run,tx}=store,folder=join(dir,'story-dna');
  store.exec(`
    CREATE TABLE IF NOT EXISTS dna_media(
      reference_id TEXT PRIMARY KEY, kind TEXT NOT NULL, sha256 TEXT NOT NULL, bytes INTEGER NOT NULL, duration REAL NOT NULL, has_file INTEGER NOT NULL DEFAULT 1,
      language TEXT NOT NULL, state TEXT NOT NULL, detail TEXT, words TEXT, model TEXT, job_id TEXT
    );
    CREATE TABLE IF NOT EXISTS dna_transcripts(key TEXT PRIMARY KEY, sha256 TEXT NOT NULL, words TEXT NOT NULL, created INTEGER NOT NULL);
  `);
  const jobs=createGlobalJobs({store,publish});
  const running=new Map();
  let chain=Promise.resolve(),uploading=false,closing=false;
  const keyOf=(sha,language)=>[sha,language,MODEL.id].join('|');
  const row=ref=>get('SELECT * FROM dna_media WHERE reference_id=?',ref);
  const language=value=>dnaLanguages.includes(value)?value:fail(400,'Choose the language spoken in the recording: English or Filipino.');
  const ready=async()=>{
    const status=await recognizer.status();
    if(!status.engine.found)fail(409,'Transcribing needs whisper.cpp on this computer. '+(status.engine.hint??''));
    if(!status.model.installed)fail(409,'Transcribing needs the speech model. Install it first.');
  };
  /** Files and cached transcripts that no reference points at any more are deleted. */
  function sweep(){
    const files=new Set(all('SELECT DISTINCT sha256 FROM dna_media WHERE has_file=1').map(r=>r.sha256));
    let names=[];try{names=readdirSync(folder);}catch{/* nothing stored yet */}
    for(const name of names)if(!files.has(name)&&!(uploading&&name.endsWith('.part')))rmSync(join(folder,name),{force:true});
    run('DELETE FROM dna_transcripts WHERE sha256 NOT IN (SELECT sha256 FROM dna_media)');
  }
  function finish(ref,words,jobId){
    const text=words.map(w=>w.text).join(' ').trim();
    tx(()=>{
      run("UPDATE dna_media SET state='ready',detail=NULL,words=?,model=? WHERE reference_id=?",JSON.stringify(words),MODEL.id,ref);
      run('UPDATE dna_references SET original=?,edited=NULL,error=NULL WHERE id=?',text,ref);
    });
    jobs.endJob(jobId,'completed','Transcript ready',null,100);
  }
  function queue(ref){
    const jobId=jobs.startJob('Transcribing reference','Waiting',100),controller=new AbortController();
    run("UPDATE dna_media SET state='queued',detail=NULL,job_id=? WHERE reference_id=?",jobId,ref);
    running.set(ref,controller);publish();
    chain=chain.then(async()=>{
      const owner=randomUUID();let held=false,beat=null;
      try{
        controller.signal.throwIfAborted();
        const media=row(ref);if(!media)throw new Error('The reference was removed.');
        const cached=get('SELECT words FROM dna_transcripts WHERE key=?',keyOf(media.sha256,media.language));
        if(cached)return finish(ref,JSON.parse(cached.words),jobId);
        while(!(held=lock.acquire('story-dna-transcription',owner))){
          jobs.stageJob(jobId,'Waiting for another media job',0);
          await new Promise(ok=>setTimeout(ok,1500));
          controller.signal.throwIfAborted();
        }
        beat=setInterval(()=>lock.beat(owner),10_000);
        run("UPDATE dna_media SET state='transcribing' WHERE reference_id=?",ref);
        jobs.stageJob(jobId,'Extracting audio',0);
        const result=await recognizer.recognize(join(folder,media.sha256),{language:media.language,signal:controller.signal,
          onProgress:value=>jobs.stageJob(jobId,'Transcribing',Math.round(value*100))});
        controller.signal.throwIfAborted();
        if(!row(ref))throw new Error('The reference was removed.');
        if(!result.words.length)throw new Error('No speech was found in this recording.');
        if(result.words.map(w=>w.text).join(' ').length>dnaLimits.text)throw new Error('This recording has more narration than one reference can hold. Split it into shorter files.');
        run('INSERT OR REPLACE INTO dna_transcripts VALUES (?,?,?,?)',keyOf(media.sha256,media.language),media.sha256,JSON.stringify(result.words),Date.now());
        finish(ref,result.words,jobId);
      }catch(error){
        const stopped=controller.signal.aborted;
        const detail=stopped?(closing?'WanderHub closed during transcription. Retry it.':'Cancelled. Retry it whenever you like.'):String(error.message??'Transcription failed.').slice(0,300);
        run('UPDATE dna_media SET state=?,detail=? WHERE reference_id=?',stopped?'cancelled':'failed',detail,ref);
        jobs.endJob(jobId,stopped?'cancelled':'failed',stopped?'Cancelled':'Not transcribed',detail);
      }finally{
        clearInterval(beat);
        if(held)lock.release(owner);
        running.delete(ref);publish();
      }
    });
  }
  return {
    view(ref){
      const m=row(ref);
      return m?{kind:m.kind,state:m.state,detail:m.detail,language:m.language,duration:m.duration,hasFile:!!m.has_file,lines:m.words?linesOf(JSON.parse(m.words)):[]}:null;
    },
    /** Stream the file in, check it, keep it under its fingerprint and queue its transcription. `add` creates the reference row and returns its id. */
    async upload(profile,{name,size,stream,language:spoken,add}){
      language(spoken);
      await ready();
      if(typeof name!=='string'||!name.trim()||name.length>200)fail(400,'Use a file name of 1 to 200 characters.');
      if(!Number.isSafeInteger(size)||size<16)fail(400,'The upload is empty or its size is unknown.');
      const caps=limits(),most=Math.max(caps.audioMaxBytes,caps.videoMaxBytes);
      if(size>most)fail(413,`This file is larger than the ${megabytes(most)} limit.`);
      if(uploading)fail(409,'A file is already uploading. Wait for it to finish.');
      mkdirSync(folder,{recursive:true,mode:0o700});
      const space=await statfs(folder);
      if(space.bavail*space.bsize<size*2+64*1024**2)fail(507,'Not enough free disk space for this file.');
      uploading=true;
      const temp=join(folder,randomUUID()+'.part'),hash=createHash('sha256');
      const jobId=jobs.startJob('Receiving reference','Receiving file',size);
      let handle=null,count=0,head=Buffer.alloc(0),sniffed=null,last=0;
      const check=()=>{
        sniffed=sniffMedia(head);
        if(!sniffed||!accepted.has(sniffed.mime))fail(415,'This is not an MP4, MOV, WebM, MP3, WAV or M4A file.');
        const cap=sniffed.video?caps.videoMaxBytes:caps.audioMaxBytes;
        if(size>cap)fail(413,`This file is larger than the ${megabytes(cap)} limit.`);
      };
      try{
        handle=await open(temp,'wx',0o600);
        const chunks=stream[Symbol.asyncIterator]();
        for(;;){
          const {value:chunk,done}=await chunks.next();
          if(done)break;
          count+=chunk.length;
          if(count>size)fail(400,'The upload is larger than announced.');
          if(head.length<32){head=Buffer.concat([head,chunk.subarray(0,32-head.length)]);if(head.length>=32)check();}
          hash.update(chunk);await handle.write(chunk);
          if(Date.now()-last>250){last=Date.now();jobs.moveJob(jobId,count);publish();}
        }
        await handle.close();handle=null;
        if(count!==size)fail(400,'The upload was incomplete.');
        if(!sniffed)check();
        const sha=hash.digest('hex');
        if(get('SELECT 1 FROM dna_media m JOIN dna_references r ON r.id=m.reference_id WHERE r.profile_id=? AND m.sha256=?',profile,sha))fail(409,'This file is already in this profile.');
        let info;
        try{info=await probeFile(temp);}catch{fail(422,'This file could not be read as audio or video.');}
        const streams=info.streams??[],audio=streams.find(s=>s.codec_type==='audio');
        const picture=streams.find(s=>s.codec_type==='video'&&!s.disposition?.attached_pic);
        const duration=Number(info.format?.duration??audio?.duration);
        if(!audio)fail(422,'This file has no audio track, so there is nothing to transcribe.');
        if(!Number.isFinite(duration)||duration<=0)fail(422,'This file has no readable audio.');
        if(duration>caps.maxDurationSeconds)fail(422,`This file is ${Math.round(duration/60)} minutes long. The limit is ${Math.round(caps.maxDurationSeconds/60)} minutes.`);
        await rename(temp,join(folder,sha));
        let ref;
        try{
          tx(()=>{
            ref=add(name.trim().replace(/\.[^.]+$/,'').slice(0,dnaLimits.title)||name.trim());
            run("INSERT INTO dna_media(reference_id,kind,sha256,bytes,duration,language,state) VALUES (?,?,?,?,?,?,'queued')",ref,sniffed.video&&picture?'video':'audio',sha,count,duration,spoken);
            run('UPDATE dna_media SET has_file=1 WHERE sha256=?',sha);
          });
        }catch(error){uploading=false;sweep();throw error;}
        jobs.endJob(jobId,'completed','Saved',null,size);
        queue(ref);
        return {id:ref};
      }catch(error){
        jobs.endJob(jobId,'failed','Not saved',String(error.message??'The upload stopped.').slice(0,300));
        throw error;
      }finally{
        if(handle)await handle.close().catch(()=>{});
        await rm(temp,{force:true});
        uploading=false;
      }
    },
    async transcribe(ref,input,corrected){
      const spoken=language(input.language);
      const m=row(ref)??fail(400,'This reference is text. There is nothing to transcribe.');
      if(running.has(ref))fail(409,'This reference is already being transcribed.');
      if(!m.has_file)fail(409,'The file was deleted from WanderHub. Add it again to transcribe it.');
      await ready();
      if(corrected&&input.replaceCorrections!==true)fail(409,'Transcribing again would replace your corrections to this transcript.');
      run('UPDATE dna_media SET language=? WHERE reference_id=?',spoken,ref);
      queue(ref);
      return {id:ref};
    },
    cancel(ref){
      const controller=running.get(ref)??fail(409,'Nothing is running for this reference.');
      controller.abort();return {id:ref};
    },
    cancelJob(jobId){
      const m=get('SELECT reference_id FROM dna_media WHERE job_id=?',jobId),controller=m&&running.get(m.reference_id);
      if(!controller)return false;
      controller.abort();return true;
    },
    deleteFile(ref){
      const m=row(ref)??fail(400,'This reference has no file.');
      if(running.has(ref))fail(409,'This reference is being transcribed. Cancel that first.');
      run('UPDATE dna_media SET has_file=0 WHERE reference_id=?',m.reference_id);sweep();
      return {id:ref};
    },
    copy(from,to){
      run(`INSERT INTO dna_media SELECT ?,kind,sha256,bytes,duration,has_file,language,
        CASE WHEN state IN ('queued','transcribing') THEN 'cancelled' ELSE state END,
        CASE WHEN state IN ('queued','transcribing') THEN 'Copied before it was transcribed. Retry it.' ELSE detail END,words,model,NULL FROM dna_media WHERE reference_id=?`,to,from);
    },
    /** Called inside the caller's transaction when references are deleted; `sweep` afterwards removes their files. */
    forget(refs){for(const ref of refs){running.get(ref)?.abort();run('DELETE FROM dna_media WHERE reference_id=?',ref);}},
    sweep,
    recover(){
      run("UPDATE dna_media SET state='failed',detail='WanderHub stopped during transcription. Retry it.' WHERE state IN ('queued','transcribing')");
      lock.releaseKind('story-dna-transcription');
      sweep();
    },
    async close(){closing=true;for(const c of running.values())c.abort();await chain.catch(()=>{});},
  };
}
