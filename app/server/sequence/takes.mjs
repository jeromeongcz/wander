import {captionCues} from '../audio/engine.mjs';
import {cloneVersionOf,compareTake,buildAudio} from './audio.mjs';
import {randomUUID} from 'node:crypto';
import {writeFile,rename,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {err,cloneLanguages} from './common.mjs';

/** The recordings of a line: making, keeping, restoring, accepting and mixing them. */
export function createTakes({store,lock,audioRows,load,invalidate,publish,keepLook,again,spokenBy,cloneSpeech,cloneVoices,voices,rememberJob,active,media,speakClone,exporter}){
  const {get,all,run,tx}=store;
  // Non-destructive cue mix. Settings belong to this exact compatible recording, not a future replacement.
  function cueMix(id,seq,key,saved){
    const row=saved?get('SELECT revision,gain,trim_start,trim_end,fade_in,fade_out FROM sequence_audio_mix WHERE project_id=? AND sequence_id=? AND key=? AND asset_id=?',id,seq.id,key,saved.asset_id):null;
    return {revision:row?.revision??0,gain:row?.gain??1,trimStart:row?.trim_start??0,trimEnd:row?.trim_end??null,fadeIn:row?.fade_in??0,fadeOut:row?.fade_out??0};
  }
  function saveAudioMix(id,body){
    if(lock.holder())throw err(409,'Wait for the current media job before changing the cue mix.');
    const {sequenceId,assetId,revision,gain,trimStart=0,trimEnd=null,fadeIn=0,fadeOut=0}=body??{};
    if(typeof sequenceId!=='string'||!sequenceId||typeof assetId!=='string')throw err(400,'Select the exact saved audio cue.');
    const row=audioRows(id,load(id),{sequenceId})[0];
    if(!row?.saved||row.saved.asset_id!==assetId)throw err(409,'The recording changed. Reload the cue before adjusting it.');
    const current=cueMix(id,row.seq,row.key,row.saved);
    if(!Number.isSafeInteger(revision)||revision!==current.revision)throw err(409,'The cue mix changed. Reload before saving.');
    const speech=['narration','dialogue'].includes(row.seq.kind),duration=row.saved.duration;
    if(typeof gain!=='number'||!Number.isFinite(gain)||gain<(speech ? .05 : 0)||gain>1)throw err(400,speech?'Speech volume must be between 5% and 100%.':'Choose a volume from 0% to 100%.');
    if(typeof trimStart!=='number'||!Number.isFinite(trimStart)||trimStart<0||trimStart>=duration||
      (trimEnd!==null&&(typeof trimEnd!=='number'||!Number.isFinite(trimEnd)||trimEnd>duration||trimEnd<=trimStart)))throw err(400,'Choose a valid source trim inside the saved recording.');
    if(speech&&(trimStart!==0||trimEnd!==null))throw err(409,'Speech must preserve its approved words. Change speech timing in Creative Studio instead of trimming the recording.');
    if((trimEnd??duration)-trimStart<Math.min(.05,duration))throw err(400,'Keep at least 50 milliseconds of audio.');
    if(![fadeIn,fadeOut].every(v=>typeof v==='number'&&Number.isFinite(v)&&v>=0)||fadeIn+fadeOut>(trimEnd??duration)-trimStart+1e-8)throw err(400,'Fades must fit inside the selected source range.');
    if(speech&&(fadeIn||fadeOut))throw err(409,'Fades on approved speech are disabled to preserve intelligibility.');
    if(gain===current.gain&&trimStart===current.trimStart&&trimEnd===current.trimEnd&&fadeIn===current.fadeIn&&fadeOut===current.fadeOut)return current;
    run(`INSERT INTO sequence_audio_mix(project_id,sequence_id,key,asset_id,revision,gain,trim_start,trim_end,fade_in,fade_out) VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(project_id,sequence_id,key,asset_id) DO UPDATE SET
      revision=excluded.revision,gain=excluded.gain,trim_start=excluded.trim_start,trim_end=excluded.trim_end,fade_in=excluded.fade_in,fade_out=excluded.fade_out`,id,sequenceId,row.key,assetId,revision+1,gain,trimStart,trimEnd,fadeIn,fadeOut);
    invalidate(id);publish();return {revision:revision+1,gain,trimStart,trimEnd,fadeIn,fadeOut,message:'Cue mix saved. Review the affected shot again before approval.'};
  }
  const takeSpecOf=metadata=>{try{return JSON.parse(metadata).spec??null;}catch{return null;}};
  /** Every take saved for this cue, and, while the cue has none, matching takes saved under another cue id after a replan. Each says why it could not be used as it is. */
  function audioHistory(id,row){
    const {seq,key,saved,spec,slot}=row,sequenceId=seq.id;
    const own=all(`SELECT id,key,asset_id,duration,metadata,created,sequence_id FROM sequence_audio_history WHERE project_id=? AND sequence_id=?
      UNION ALL SELECT NULL,key,asset_id,duration,metadata,created,sequence_id FROM sequence_audio WHERE project_id=? AND sequence_id=? AND key!=?`,id,sequenceId,id,sequenceId,key);
    const moved=saved?[]:all(`SELECT id,key,asset_id,duration,metadata,created,sequence_id FROM sequence_audio_history WHERE project_id=? AND sequence_id!=?
      UNION ALL SELECT NULL,key,asset_id,duration,metadata,created,sequence_id FROM sequence_audio WHERE project_id=? AND sequence_id!=? LIMIT 400`,id,sequenceId,id,sequenceId);
    const seen=new Set(saved?[saved.asset_id]:[]);
    return [...own,...moved].sort((a,b)=>b.created-a.created).flatMap(v=>{
      if(seen.has(v.asset_id))return [];
      const elsewhere=v.sequence_id!==sequenceId,check=v.key===key?{differences:[],blocked:null}:compareTake(takeSpecOf(v.metadata),spec,v.duration,slot);
      if(elsewhere&&(check.blocked||v.key!==key&&!takeSpecOf(v.metadata)))return [];
      seen.add(v.asset_id);
      return [{id:v.id,assetId:v.asset_id,duration:v.duration,created:v.created,compatible:v.key===key&&!elsewhere,source:JSON.parse(v.metadata).source??'saved audio',
        differences:check.differences,blocked:check.blocked,moved:elsewhere,rejected:JSON.parse(v.metadata).rejected===true}];
    }).slice(0,500);
  }
  function holdTake(id,sequenceId,words,key){
    run('INSERT INTO sequence_audio_held VALUES (?,?,?,?) ON CONFLICT(project_id,sequence_id,words) DO UPDATE SET key=excluded.key',id,sequenceId,words,key);
  }
  function retireTake(id,sequenceId,take,extra={}){
    run('INSERT INTO sequence_audio_history VALUES (?,?,?,?,?,?,?,?)',randomUUID(),id,sequenceId,take.key,take.asset_id,take.duration,JSON.stringify({...JSON.parse(take.metadata),...extra}),Date.now());
  }
  /** Put a new take beside the cue's recording to be approved or rejected. A take already waiting is kept in history. */
  function offerTake(id,sequenceId,key,assetId,duration,meta){
    const earlier=get('SELECT * FROM sequence_audio_pending WHERE project_id=? AND sequence_id=?',id,sequenceId);
    if(earlier&&earlier.asset_id!==assetId)retireTake(id,sequenceId,earlier);
    run(`INSERT INTO sequence_audio_pending VALUES (?,?,?,?,?,?,?) ON CONFLICT(project_id,sequence_id) DO UPDATE SET key=excluded.key,asset_id=excluded.asset_id,duration=excluded.duration,metadata=excluded.metadata,created=excluded.created`,
      id,sequenceId,key,assetId,duration,meta,Date.now());
  }
  function storeAudio(id,sequenceId,key,assetId,duration,meta,words=null){
    if(words)holdTake(id,sequenceId,words,key);
    const previous=get('SELECT * FROM sequence_audio WHERE project_id=? AND sequence_id=? AND key=?',id,sequenceId,key);
    if(previous)run('INSERT INTO sequence_audio_history VALUES (?,?,?,?,?,?,?,?)',randomUUID(),id,sequenceId,key,
      previous.asset_id,previous.duration,previous.metadata,previous.created);
    run(`INSERT INTO sequence_audio VALUES (?,?,?,?,?,?,?) ON CONFLICT(project_id,sequence_id,key) DO UPDATE SET
      asset_id=excluded.asset_id,duration=excluded.duration,metadata=excluded.metadata,created=excluded.created`,id,sequenceId,key,assetId,duration,meta,Date.now());
  }
  function restoreAudio(id,body){
    if(lock.holder())throw err(409,'Wait for the current media job before changing audio versions.');
    const {sequenceId,versionId,assetId,acceptDifferences}=body??{};
    if(typeof sequenceId!=='string'||(typeof versionId!=='string'&&typeof assetId!=='string'))throw err(400,'Choose a cue and a saved version.');
    const row=audioRows(id,load(id),{sequenceId})[0];
    const take=typeof versionId==='string'
      ?get('SELECT * FROM sequence_audio_history WHERE id=? AND project_id=? AND sequence_id=?',versionId,id,sequenceId)
      :get(`SELECT * FROM (SELECT key,asset_id,duration,metadata,created,sequence_id FROM sequence_audio_history WHERE project_id=? UNION ALL
        SELECT key,asset_id,duration,metadata,created,sequence_id FROM sequence_audio WHERE project_id=?) WHERE asset_id=? ORDER BY (sequence_id=?) DESC,created DESC LIMIT 1`,id,id,assetId,sequenceId);
    if(!row||!take)throw err(404,'Saved cue version not found.');
    const same=take.key===row.key&&take.sequence_id===sequenceId;
    const check=same?{differences:[],blocked:null}:compareTake(takeSpecOf(take.metadata),row.spec,take.duration,row.slot);
    if(check.blocked)throw err(409,'This recording cannot be used for this cue. '+check.blocked);
    if(check.differences.length&&acceptDifferences!==true)throw err(409,'This recording was made with a different '+check.differences.join(' and ')+'. Confirm to keep it for this cue.');
    if(row.saved?.asset_id===take.asset_id&&row.saved?.metadata===take.metadata)return {sequenceId,assetId:take.asset_id};
    const metadata=JSON.stringify({...JSON.parse(take.metadata),spec:takeSpecOf(take.metadata)??row.spec});
    tx(()=>storeAudio(id,sequenceId,row.key,take.asset_id,take.duration,metadata,row.words));invalidate(id);publish();
    return {sequenceId,assetId:take.asset_id};
  }
  /** A recording made while the cue already had one waits here until it is accepted. `all` accepts every one that waits. */
  /** In Video Production a recording is approved with the whole video at hand, so there `keepShots` leaves the shots it plays in approved. */
  function acceptAudio(id,body){
    if(lock.holder())throw err(409,'Wait for the current media job before changing audio versions.');
    if(body?.keepShots===true){
      const {result,lost}=keepLook(id,()=>acceptAudio(id,{...body,keepShots:false}));
      return lost.length?{...result,message:(result.message??'Recording approved.')+' '+again(lost)}:result;
    }
    if(body?.all===true){
      const rows=audioRows(id,load(id),{}).filter(row=>row.waiting&&(body.fitting!==true||row.waiting.duration<=row.slot+1/24));
      if(!rows.length)throw err(409,'No recording is waiting for approval.');
      tx(()=>{for(const row of rows){storeAudio(id,row.seq.id,row.key,row.waiting.asset_id,row.waiting.duration,row.waiting.metadata,row.words);
        run('DELETE FROM sequence_audio_pending WHERE project_id=? AND sequence_id=?',id,row.seq.id);}});
      invalidate(id);publish();return {message:rows.length+(rows.length===1?' recording':' recordings')+' approved.'};
    }
    const row=audioRows(id,load(id),{sequenceId:body?.sequenceId})[0];
    if(!row?.waiting||row.waiting.asset_id!==body.assetId)throw err(409,'That recording is no longer waiting. Reload the cue.');
    tx(()=>{storeAudio(id,row.seq.id,row.key,row.waiting.asset_id,row.waiting.duration,row.waiting.metadata,row.words);
      run('DELETE FROM sequence_audio_pending WHERE project_id=? AND sequence_id=?',id,row.seq.id);});
    invalidate(id);publish();return {sequenceId:row.seq.id,assetId:row.waiting.asset_id};
  }
  function discardAudio(id,body){
    const row=audioRows(id,load(id),{sequenceId:body?.sequenceId})[0];
    if(!row?.waiting||row.waiting.asset_id!==body.assetId)throw err(409,'That recording is no longer waiting. Reload the cue.');
    tx(()=>{retireTake(id,row.seq.id,row.waiting,{rejected:true});
      run('DELETE FROM sequence_audio_pending WHERE project_id=? AND sequence_id=?',id,row.seq.id);});
    publish();return {sequenceId:row.seq.id};
  }
  async function prepareAudio(id,scope){
    let rows=audioRows(id,load(id),scope??{});
    const loaded=load(id);
    if(scope?.speechOnly===true)rows=rows.filter(x=>['narration','dialogue'].includes(x.seq.kind));
    if(scope?.kind==='narration'||scope?.kind==='dialogue')rows=rows.filter(x=>x.seq.kind===scope.kind);
    // Only the lines whose recording was made in an earlier voice than the one chosen now.
    if(scope?.otherVoice===true){
      rows=rows.filter(x=>{const spoken=x.saved&&!x.waiting?spokenBy(x.saved.metadata):null;return spoken&&spoken!==x.voice;});
      if(!rows.length)throw err(409,'Every recording already uses its chosen voice.');
    }
    if(scope?.cloned===true){
      rows=rows.filter(x=>x.identity&&cloneVersionOf(x.voice));
      if(!rows.length)throw err(409,'No line here uses a cloned voice. Choose your cloned voice as the narrator first.');
    }
    const source=scope?.sourceId?get(`SELECT a.* FROM assets a JOIN scenes s ON s.id=a.scene_id WHERE a.id=? AND s.project_id=? AND a.mime IN ('audio/wav','audio/mpeg')`,scope.sourceId,id):null;
    if(scope?.sourceId&&(!source||!scope.sequenceId||rows.length!==1))throw err(400,'Choose one audio sequence and a WAV or MP3 from this project.');
    const transcript=scope?.transcript;
    if(transcript!==undefined&&(!source||!['dialogue','narration'].includes(rows[0]?.seq.kind)||typeof transcript!=='string'||!transcript.trim()||transcript.length>500||transcript.includes('\0')))
      throw err(400,'Supply a spoken transcript of up to 500 characters for one imported dialogue or narration cue.');
    if(scope?.analyse===true&&(!source||rows[0]?.seq.kind!=='dialogue'))throw err(400,'Select one dialogue recording for phonetic analysis.');
    if(scope?.replaceSpeech===true&&(!scope.sequenceId||rows.length!==1||!['dialogue','narration'].includes(rows[0].seq.kind)))
      throw err(400,'Select one speech sequence to replace.');
    // Regenerating may include lines still waiting for review: the new take waits in their place and the earlier one stays in the line's history.
    const again=scope?.regenerate===true&&scope?.includeWaiting===true;
    // Generating in the cloned voice skips lines that wait for review and, unless asked to regenerate, lines that already play this exact voice.
    const todo=rows.filter(x=>scope?.cloned===true?!x.waiting&&(scope.missingOnly===true?!x.saved:scope.regenerate===true||!(x.saved&&spokenBy(x.saved.metadata)===x.voice))
      :source||(!x.waiting||again)&&(scope?.replaceSpeech===true||scope?.regenerate===true||!x.saved));
    if(!again&&todo.some(x=>x.saved&&x.waiting))throw err(409,'A new recording is already waiting for this cue. Accept or discard it first.');
    if(!todo.length)throw err(409,'No new timed audio needs preparation.');
    if(todo.length>100)throw err(409,'Prepare audio for up to 100 cues at a time.');
    // Lines in a cloned voice are spoken together, so the engine loads once for the whole job.
    const spokenByClone=x=>!source&&!cloneSpeech&&cloneVoices&&!!x.identity&&!!cloneVersionOf(x.voice);
    const cloneLines=todo.filter(spokenByClone);
    if(cloneLines.length){
      if(!cloneLanguages[loaded.config.language])throw err(409,'Cloned voices speak English, and Filipino as an experiment. This video is in '+loaded.config.language+'.');
      for(const x of cloneLines)await cloneVoices.validate(cloneVersionOf(x.voice));
      try{for(const x of cloneLines)voices.forGeneration(cloneVersionOf(x.voice));}catch(e){throw err(e.status??409,e.message);}
    }
    const owner=get('SELECT scene_id FROM creative_scene_keys WHERE project_id=? AND plan_id=? AND present=1',id,todo[0].shot.sceneId);
    if(!owner)throw err(409,'The audio scene no longer exists.');
    const job=randomUUID();
    if(!lock.acquire('sequence-audio',job))throw err(409,'Wait for the current media job to finish.');
    try{tx(()=>{
      run('INSERT INTO jobs(id,scene_id,name,state,stage,done,total,created,updated,detail) VALUES (?,?,?,?,?,?,?,?,?,?)',job,owner.scene_id,'Prepare sequence audio','running','Preparing timed audio',0,todo.length,Date.now(),Date.now(),null);
      rememberJob(job,id,'audio',scope);
    });}
    catch(e){lock.release(job);throw e;}
    const controller=new AbortController(),signal=controller.signal;
    const task={controller,promise:null};active.set(job,task);publish();
    const heartbeat=setInterval(()=>lock.beat(job),10_000);heartbeat.unref();
    task.promise=(async()=>{
      const failures=[];let done=0,saved=0,pending=0,ready=0;
      async function keep({seq,shot,key,words,voice,spec},result){
          let assetId=source?.id, staged=null;
          try{
            if(result.bytes){
              assetId=randomUUID();staged=join(media,assetId+'.part');
              await writeFile(staged,result.bytes,{mode:0o600,flag:'wx'});
              await rename(staged,join(media,assetId));
            }
            const sceneId=get('SELECT scene_id FROM creative_scene_keys WHERE project_id=? AND plan_id=? AND present=1',id,shot.sceneId)?.scene_id;
            try{
              tx(()=>{
                if(result.bytes)run('INSERT INTO assets (id,scene_id,name,mime,bytes,created) VALUES (?,?,?,?,?,?)',assetId,sceneId,seq.name+'.wav','audio/wav',result.bytes.length,Date.now());
                const meta=JSON.stringify({
                  source:source?'imported recording':result.engine??'local synthesis',transcript:transcript?.trim()??null,phones:result.phones??[],visemes:result.visemes??[],captions:result.captions??[],words:result.words??[],spec,...(result.provenance?{provenance:result.provenance}:{}),
                });
                // Generated takes always wait for review. Imported recordings retain their existing first-use behavior.
                if(source&&!get('SELECT 1 FROM sequence_audio WHERE project_id=? AND sequence_id=? AND key=?',id,seq.id,key))
                  storeAudio(id,seq.id,key,assetId,result.duration,meta,words);
                else offerTake(id,seq.id,key,assetId,result.duration,meta);
              });
            }catch(e){if(result.bytes)await rm(join(media,assetId),{force:true});throw e;}
            // A take that waits for review changes no shot, and working out every shot again after each line froze the whole app.
            if(source)invalidate(id);
            saved++;if(source&&!get('SELECT 1 FROM sequence_audio_pending WHERE project_id=? AND sequence_id=? AND key=?',id,seq.id,key))ready++;else pending++;
          }finally{if(staged)await rm(staged,{force:true}).catch(()=>{});}
      }
      const step=()=>{run('UPDATE jobs SET done=?,updated=? WHERE id=?',++done,Date.now(),job);publish();};
      try{
        for(const item of todo.filter(x=>!spokenByClone(x))){
          signal.throwIfAborted();
          const {seq,voice,delivery}=item;
          run('UPDATE jobs SET stage=?,updated=? WHERE id=?','Audio · '+seq.name,Date.now(),job);lock.beat(job);publish();
          try{
            const result=await buildAudio(seq,loaded.config.language,{input:source?join(media,source.id):null,mime:source?.mime,analyse:scope?.analyse===true,transcript:transcript?.trim(),voice,delivery,cloneSpeech:speakClone,signal});
            signal.throwIfAborted();
            await keep(item,result);
          }catch(e){
            if(signal.aborted)throw e;
            failures.push(String(e.message??'Unable to create local audio.').slice(0,175));
          }
          step();
        }
        if(cloneLines.length){
          run('UPDATE jobs SET stage=?,updated=? WHERE id=?','Loading your voice',Date.now(),job);lock.beat(job);publish();
          let spoken=0;
          try{
            await cloneVoices.speakLines({lines:cloneLines.map(x=>({versionId:cloneVersionOf(x.voice),text:x.seq.description,language:cloneLanguages[loaded.config.language]})),signal,onProgress:({stage})=>{
              run('UPDATE jobs SET stage=?,updated=? WHERE id=?',stage,Date.now(),job);lock.beat(job);publish();
            },onLine:async(index,result)=>{
              const item=cloneLines[index];
              await keep(item,{...result,captions:captionCues(item.seq.description,result.duration,[],result.words),overlong:result.duration>item.slot+1/24});
              spoken++;
              run('UPDATE jobs SET stage=?,updated=? WHERE id=?',spoken<cloneLines.length?'Speaking line '+(spoken+1)+' of '+cloneLines.length:'Saving lines',Date.now(),job);lock.beat(job);step();
            }});
          }catch(e){
            if(signal.aborted||e.cancelled)throw e;
            failures.push(String(e.message??'The voice engine stopped.').slice(0,175));
          }
        }
        const remaining=todo.length-saved;
        const summary=ready+' ready, '+pending+' awaiting review, '+remaining+' need attention.';
        const detail=remaining?summary+' '+[...new Set(failures)].slice(0,2).join('; '):null;
        tx(()=>{
          run('UPDATE jobs SET state=?,stage=?,detail=?,updated=? WHERE id=?',remaining?'failed':'completed',remaining?'Audio preparation needs attention':pending?'Audio awaiting take review':'Audio prepared',detail,Date.now(),job);
          run('INSERT INTO notices VALUES (?,?,?,?,?,0)',randomUUID(),job,remaining?'Audio preparation needs attention':pending?'Audio takes awaiting review':'Sequence audio prepared',detail??summary,Date.now());
        });
      }catch(e){
        run('UPDATE jobs SET state=?,stage=?,detail=?,updated=? WHERE id=?',signal.aborted||e.cancelled?'cancelled':'failed',signal.aborted||e.cancelled?'Cancelled':'Audio stopped','Completed audio was preserved.',Date.now(),job);
      }finally{clearInterval(heartbeat);lock.release(job);active.delete(job);publish();exporter?.kick?.();}
    })();
    return {id:job};
  }
  return {cueMix,saveAudioMix,audioHistory,holdTake,offerTake,storeAudio,restoreAudio,acceptAudio,discardAudio,prepareAudio};
}
