import {createHash,randomUUID} from 'node:crypto';
import {open,rename,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {probe} from './export/native.mjs';
import {analyseFile} from './audio/source-analysis.mjs';
import {sniffMusic} from './music.mjs';

// Project recordings (external audio Phase 2): one uploaded WAV or MP3 for the whole project or for chosen scenes. The file is
// owned by the project, not by a scene, so deleting or reordering scenes never removes it. It is never rewritten: cues use
// windows into it. Files live in the media folder under random names, like music, and are removed only with the recording
// or the project.
export const SOURCE_MAX_BYTES=128*1024*1024;
export const SOURCE_MIMES=['audio/wav','audio/mpeg'];

export class SourceError extends Error{constructor(status,message){super(message);this.status=status;}}
const fail=(status,message)=>{throw new SourceError(status,message);};

export function createAudioSources({store,media,publish=()=>{},probeFile=probe,analyse=analyseFile,now=()=>Date.now()}){
  const {get,all,run,tx}=store;
  store.exec(`
    CREATE TABLE IF NOT EXISTS audio_sources(
      id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id), scope TEXT NOT NULL, scene_ids TEXT NOT NULL, file_start REAL NOT NULL,
      name TEXT NOT NULL, mime TEXT NOT NULL, bytes INTEGER NOT NULL, sha256 TEXT NOT NULL, duration REAL NOT NULL, sample_rate INTEGER, channels INTEGER,
      status TEXT NOT NULL, detail TEXT, analysis TEXT, created INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS audio_sources_project ON audio_sources(project_id);
    CREATE TABLE IF NOT EXISTS audio_source_windows(
      source_id TEXT NOT NULL REFERENCES audio_sources(id), project_id TEXT NOT NULL, sequence_id TEXT NOT NULL,
      start REAL NOT NULL, end REAL NOT NULL, confirmed INTEGER NOT NULL DEFAULT 0, applied INTEGER NOT NULL DEFAULT 0, text_hash TEXT, updated INTEGER NOT NULL,
      PRIMARY KEY(source_id,sequence_id)
    );
    CREATE TABLE IF NOT EXISTS audio_source_words(
      source_id TEXT PRIMARY KEY REFERENCES audio_sources(id), engine TEXT NOT NULL, model TEXT NOT NULL, language TEXT NOT NULL, words TEXT NOT NULL, created INTEGER NOT NULL, model_version TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS audio_source_transcript_corrections(
      id TEXT PRIMARY KEY, source_id TEXT NOT NULL REFERENCES audio_sources(id), transcript_sha256 TEXT NOT NULL, corrected_words TEXT NOT NULL, created INTEGER NOT NULL
    );
  `);
  if(!all('PRAGMA table_info(audio_source_words)').some(c=>c.name==='model_version'))store.exec("ALTER TABLE audio_source_words ADD COLUMN model_version TEXT NOT NULL DEFAULT ''");
  // Phase 3: where a window came from. Older rows are manual windows.
  for(const [column,type] of [['method',"TEXT NOT NULL DEFAULT 'manual'"],['confidence','REAL']])
    if(!all('PRAGMA table_info(audio_source_windows)').some(c=>c.name===column))store.exec('ALTER TABLE audio_source_windows ADD COLUMN '+column+' '+type);
  // Analysis that was running when WanderHub stopped can only be started again.
  // Phase 7: a recording that came from the Audio Production library remembers which file, so people can see where it came from.
  if(!all('PRAGMA table_info(audio_sources)').some(c=>c.name==='library_id'))store.exec('ALTER TABLE audio_sources ADD COLUMN library_id TEXT');
  run("UPDATE audio_sources SET status='failed',detail='Analysis stopped when WanderHub closed. Analyse again.' WHERE status='analysing'");

  const uploading=new Set(),running=new Map();
  const queue=[];let working=false;
  const requireProject=id=>{if(!get('SELECT id FROM projects WHERE id=?',id))fail(404,'Project not found.');};
  const row=(projectId,id)=>get('SELECT * FROM audio_sources WHERE project_id=? AND id=?',projectId,id);
  const require=(projectId,id)=>{requireProject(projectId);const found=row(projectId,id);if(!found)fail(404,'Recording not found.');return found;};
  const windowsOf=id=>all('SELECT sequence_id,start,end,confirmed,applied,text_hash,method,confidence FROM audio_source_windows WHERE source_id=? ORDER BY start',id)
    .map(w=>({sequenceId:w.sequence_id,start:w.start,end:w.end,confirmed:!!w.confirmed,applied:!!w.applied,textHash:w.text_hash,method:w.method,confidence:w.confidence}));
  const recognitionHash=w=>createHash('sha256').update(JSON.stringify({engine:w.engine,model:w.model,modelVersion:w.model_version??'',language:w.language,words:w.words})).digest('hex');
  const heardOf=id=>{const w=get('SELECT * FROM audio_source_words WHERE source_id=?',id);if(!w)return null;const words=JSON.parse(w.words),transcriptHash=recognitionHash(w);
    const correction=get('SELECT corrected_words,created FROM audio_source_transcript_corrections WHERE source_id=? AND transcript_sha256=? ORDER BY created DESC LIMIT 1',id,transcriptHash);
    const corrected=correction?JSON.parse(correction.corrected_words):null;
    return {engine:w.engine,model:w.model,modelVersion:w.model_version??'',language:w.language,words,correctedWords:corrected?corrected.map((text,index)=>({...words[index],text})):null,correctionCreated:correction?.created??null,transcriptHash,created:w.created};};
  const view=r=>({id:r.id,scope:r.scope,sceneIds:JSON.parse(r.scene_ids),fileStart:r.file_start,name:r.name,mime:r.mime,bytes:r.bytes,duration:r.duration,sampleRate:r.sample_rate,channels:r.channels,
    status:r.status,detail:r.detail,analysis:r.analysis?JSON.parse(r.analysis):null,windows:windowsOf(r.id),heard:heardOf(r.id),created:r.created,libraryId:r.library_id??null});

  async function drain(){
    if(working)return;
    working=true;
    while(queue.length){
      const {id,controller}=queue.shift();
      const r=get('SELECT * FROM audio_sources WHERE id=?',id);
      if(!r||controller.signal.aborted)continue;
      try{
        const analysis=await analyse(join(media,id),{duration:r.duration,signal:controller.signal});
        if(get('SELECT id FROM audio_sources WHERE id=?',id))run("UPDATE audio_sources SET status='ready',detail=NULL,analysis=? WHERE id=?",JSON.stringify(analysis),id);
      }catch(e){
        if(get('SELECT id FROM audio_sources WHERE id=?',id)&&!controller.signal.aborted)run("UPDATE audio_sources SET status='failed',detail=? WHERE id=?",String(e.message??'Analysis failed.').slice(0,200),id);
      }finally{running.delete(id);publish();}
    }
    working=false;
  }
  function startAnalysis(id){
    if(running.has(id))return;
    run("UPDATE audio_sources SET status='analysing',detail=NULL WHERE id=?",id);
    const controller=new AbortController();running.set(id,controller);queue.push({id,controller});publish();
    void drain();
  }
  const removeFile=async id=>{if(id)await rm(join(media,id),{force:true});};

  return {
    list(projectId){requireProject(projectId);return all('SELECT * FROM audio_sources WHERE project_id=? ORDER BY created',projectId).map(view);},
    get(projectId,id){return view(require(projectId,id));},
    row:(projectId,id)=>row(projectId,id),
    file(projectId,id){const r=require(projectId,id);return {path:join(media,r.id),mime:r.mime,name:r.name};},
    /** The file as an asset-like record, for the preview player and the export. Null when the id is not a project recording. */
    lookup(id){const r=get('SELECT id,mime,name,bytes FROM audio_sources WHERE id=?',id);return r?{id:r.id,mime:r.mime,name:r.name,bytes:r.bytes,scene_id:null}:null;},
    isKnownFile:name=>!!get('SELECT id FROM audio_sources WHERE id=?',name),
    fileIdsFor:projectId=>all('SELECT id FROM audio_sources WHERE project_id=?',projectId).map(r=>r.id),
    async removeFiles(ids){for(const id of ids)await removeFile(id);},
    /** Stream the body to a temporary file, check it, then store it. The saved bytes are never changed afterwards. */
    async upload(projectId,{name,size,stream,contentType,scope,sceneIds,fileStart,libraryId=null}){
      requireProject(projectId);
      if(!SOURCE_MIMES.includes(contentType))fail(415,'Use a WAV or MP3 file.');
      if(!['project','scenes'].includes(scope))fail(400,'Choose the whole project or chosen scenes.');
      if(uploading.has(projectId))fail(409,'A recording is already uploading for this project.');
      if(!Number.isSafeInteger(size)||size<16||size>SOURCE_MAX_BYTES)fail(413,'Choose a recording from 16 bytes to 128 MB.');
      if(typeof name!=='string'||!name.trim()||name.length>200)fail(400,'Use a file name of 1 to 200 characters.');
      uploading.add(projectId);
      const id=randomUUID(),saved=join(media,id),temp=saved+'.part',hash=createHash('sha256');
      let handle=null,count=0,head=Buffer.alloc(0),committed=false;
      try{
        handle=await open(temp,'wx',0o600);
        for await(const chunk of stream){
          count+=chunk.length;
          if(count>size)fail(400,'The upload is larger than announced.');
          if(head.length<16)head=Buffer.concat([head,chunk.subarray(0,16-head.length)]);
          hash.update(chunk);await handle.write(chunk);
        }
        await handle.close();handle=null;
        if(count!==size)fail(400,'The upload was incomplete.');
        const mime=sniffMusic(head);
        if(!mime||mime!==contentType)fail(415,'The file is not a '+(contentType==='audio/wav'?'WAV':'MP3')+' recording.');
        const sha=hash.digest('hex');
        const duplicate=get('SELECT id,name FROM audio_sources WHERE project_id=? AND sha256=?',projectId,sha);
        if(duplicate)fail(409,'This exact recording is already uploaded as “'+duplicate.name+'”.');
        const info=await probeFile(temp),audio=info.streams?.find(s=>s.codec_type==='audio'),duration=Number(info.format?.duration??audio?.duration);
        if(!audio||!Number.isFinite(duration)||duration<=0)fail(422,'The file has no readable audio.');
        if(duration>3*3600)fail(422,'Use a recording under 3 hours.');
        await rename(temp,saved);
        run('INSERT INTO audio_sources (id,project_id,scope,scene_ids,file_start,name,mime,bytes,sha256,duration,sample_rate,channels,status,created,library_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
          id,projectId,scope,JSON.stringify(sceneIds??[]),fileStart??0,name.trim(),mime,count,sha,duration,Number(audio.sample_rate)||null,Number(audio.channels)||null,'analysing',now(),libraryId);
        committed=true;
        startAnalysis(id);
        return view(row(projectId,id));
      }finally{
        if(handle)await handle.close().catch(()=>{});
        if(!committed){await rm(temp,{force:true});await rm(saved,{force:true});}
        uploading.delete(projectId);
      }
    },
    heard(projectId,id){const r=require(projectId,id);return heardOf(r.id);},
    putTranscriptCorrection(projectId,id,{text,transcriptHash,confirmReviewed}={}){
      const r=require(projectId,id),saved=get('SELECT * FROM audio_source_words WHERE source_id=?',r.id);if(!saved)fail(409,'Listen and run speech recognition before correcting a transcript.');
      if(confirmReviewed!==true)fail(400,'Confirm that you reviewed this correction against the recording.');
      const currentHash=recognitionHash(saved);if(transcriptHash!==currentHash)fail(409,'Recognition evidence changed. Review the current transcript before saving a correction.');
      if(typeof text!=='string'||text.length>100_000)fail(400,'Enter a transcript correction under 100,000 characters.');
      const tokens=text.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)??[],original=JSON.parse(saved.words);
      if(tokens.length!==original.length)fail(422,'A text-only correction must keep the same number of words so original word timestamps remain valid.');
      const correctionId=randomUUID();run('INSERT INTO audio_source_transcript_corrections(id,source_id,transcript_sha256,corrected_words,created) VALUES (?,?,?,?,?)',correctionId,r.id,currentHash,JSON.stringify(tokens),now());
      publish();return heardOf(r.id);
    },
    saveHeard(id,{engine,model,modelVersion='',language,words}){run('INSERT INTO audio_source_words(source_id,engine,model,language,words,created,model_version) VALUES (?,?,?,?,?,?,?) ON CONFLICT(source_id) DO UPDATE SET engine=excluded.engine,model=excluded.model,language=excluded.language,words=excluded.words,created=excluded.created,model_version=excluded.model_version',id,engine,model,language,JSON.stringify(words),now(),modelVersion);},
    reanalyse(projectId,id){const r=require(projectId,id);if(running.has(r.id))fail(409,'This recording is already being analysed.');startAnalysis(r.id);return view(row(projectId,id));},
    /** A recording can be removed only when no cue is using one of its windows, so nothing the video plays disappears. */
    async remove(projectId,id){
      const r=require(projectId,id);
      if(get('SELECT 1 FROM audio_source_windows WHERE source_id=? AND applied=1',r.id))fail(409,'Some cues play from this recording. Stop using it for those cues first.');
      running.get(r.id)?.abort();
      tx(()=>{run('DELETE FROM audio_source_windows WHERE source_id=?',r.id);run('DELETE FROM audio_source_words WHERE source_id=?',r.id);run('DELETE FROM audio_source_transcript_corrections WHERE source_id=?',r.id);run('DELETE FROM audio_sources WHERE id=?',r.id);});
      await removeFile(r.id);publish();return {removed:true};
    },
    /** Replace the saved windows of one recording. Applied windows that are not in the new list stay applied only if unchanged. */
    putWindows(projectId,id,rows,textHashOf){
      const r=require(projectId,id);
      tx(()=>{
        const keep=new Set(rows.map(w=>w.sequenceId));
        for(const old of all('SELECT sequence_id,applied FROM audio_source_windows WHERE source_id=?',r.id))
          if(!keep.has(old.sequence_id)&&!old.applied)run('DELETE FROM audio_source_windows WHERE source_id=? AND sequence_id=?',r.id,old.sequence_id);
        for(const w of rows){
          const previous=get('SELECT start,end,applied FROM audio_source_windows WHERE source_id=? AND sequence_id=?',r.id,w.sequenceId);
          // Changing the cut of a window that cues already play from stops it playing until it is applied again.
          const moved=previous&&(Math.abs(previous.start-w.start)>1e-6||Math.abs(previous.end-w.end)>1e-6);
          // A cut the person moved is theirs; a cut the recogniser placed keeps its origin and score only while untouched.
          const auto=w.method==='auto'&&(!moved||w.fresh===true);
          run(`INSERT INTO audio_source_windows (source_id,project_id,sequence_id,start,end,confirmed,applied,text_hash,updated,method,confidence) VALUES (?,?,?,?,?,?,?,?,?,?,?)
            ON CONFLICT(source_id,sequence_id) DO UPDATE SET start=excluded.start,end=excluded.end,confirmed=excluded.confirmed,applied=CASE WHEN ? THEN 0 ELSE audio_source_windows.applied END,updated=excluded.updated,
              method=excluded.method,confidence=excluded.confidence`,
            r.id,projectId,w.sequenceId,w.start,w.end,w.confirmed?1:0,0,textHashOf(w.sequenceId),now(),auto?'auto':'manual',auto?w.confidence??null:null,moved?1:0);
        }
      });
      publish();return view(row(projectId,id));
    },
    /** Use the windows of one recording for these cues; a cue plays from one window at a time. Run it inside the caller's transaction. */
    setApplied(projectId,id,sequenceIds,textHashOf){
      const r=require(projectId,id);
      // Called inside the transaction that stores the take, so the take and its window change together.
      for(const sequenceId of sequenceIds){
        run('UPDATE audio_source_windows SET applied=0 WHERE project_id=? AND sequence_id=?',projectId,sequenceId);
        run('UPDATE audio_source_windows SET applied=1,text_hash=? WHERE source_id=? AND sequence_id=?',textHashOf(sequenceId),r.id,sequenceId);
      }
      return null;
    },
    /** A shorter cut of a window a cue already plays from (silence trim). Runs inside the caller's transaction. */
    setWindowBounds(sourceId,sequenceId,start,end){run('UPDATE audio_source_windows SET start=?,end=?,updated=? WHERE source_id=? AND sequence_id=?',start,end,now(),sourceId,sequenceId);},
    clearApplied(projectId,sequenceIds){
      requireProject(projectId);
      tx(()=>{for(const sequenceId of sequenceIds)run('UPDATE audio_source_windows SET applied=0 WHERE project_id=? AND sequence_id=?',projectId,sequenceId);});
      publish();
    },
    /** The window a cue plays from, if one is in use. */
    applied(projectId,sequenceId){
      const w=get(`SELECT w.start,w.end,w.text_hash,s.id AS source_id,s.mime,s.duration FROM audio_source_windows w JOIN audio_sources s ON s.id=w.source_id
        WHERE w.project_id=? AND w.sequence_id=? AND w.applied=1`,projectId,sequenceId);
      return w?{sourceId:w.source_id,mime:w.mime,start:w.start,end:w.end,textHash:w.text_hash,sourceDuration:w.duration}:null;
    },
    close(){for(const controller of running.values())controller.abort();},
  };
}
