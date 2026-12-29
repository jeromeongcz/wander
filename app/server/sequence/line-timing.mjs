import {captionCues} from '../audio/engine.mjs';
import {cutWindow} from '../audio/source-analysis.mjs';
import {windowProblems,windowState,MIN_WINDOW} from '../../shared/source-windows.ts';
import {alignScript,cutInGap,cutBetween,scriptWordTimes,collapseLoops} from '../../shared/word-align.ts';
import {syncRow,summarise} from '../../shared/sync-report.ts';
import {cloneVersionOf,buildAudio} from './audio.mjs';
import {measureSpeech,withoutDeadAir,planFit,renderFit,retime,MIN_SPEED,MAX_SPEED,MIN_SECONDS} from './narration-fit.mjs';
import {createHash,randomUUID} from 'node:crypto';
import {writeFile,rename,rm,stat} from 'node:fs/promises';
import {probe} from '../export/native.mjs';
import {join} from 'node:path';
import {err,cloneLanguages} from './common.mjs';

/** Fits recordings to the time of their lines, and cuts a narrator's own recording into lines. */
export function createLineTiming({store,audioPlan,load,sources,audioRows,lock,rememberJob,active,publish,media,invalidate,exporter,cueMix,captionEdit,storeAudio,offerTake,cloneSpeech,cloneVoices,voices,
  speakClone,phonetic,recognizer}){
  const {get,run,tx}=store;
  // ---- Project recordings (external audio Phase 2): windows of one uploaded recording become the cues' pending takes. ----
  const spokenCues=id=>audioPlan(id,load(id)).scenes.flatMap(scene=>scene.shots.flatMap(shot=>shot.cues.map(cue=>({...cue,sceneId:scene.id}))));
  const cueHash=cue=>createHash('sha256').update(JSON.stringify([cue.kind,cue.identity,cue.text])).digest('hex').slice(0,16);
  /** Which scenes an upload covers and where file time 0 falls on the project timeline. */
  function sourceCoverage(id,scope,sceneIds){
    const plan=audioPlan(id,load(id));
    if(scope==='project')return {sceneIds:[],fileStart:0};
    const chosen=Array.isArray(sceneIds)?[...new Set(sceneIds.filter(x=>typeof x==='string'))]:[];
    if(!chosen.length||chosen.length>200)throw err(400,'Choose the scenes this recording covers.');
    const scenes=plan.scenes.filter(scene=>chosen.includes(scene.id));
    if(scenes.length!==chosen.length)throw err(400,'A chosen scene is not in the current plan.');
    return {sceneIds:chosen,fileStart:Math.min(...scenes.map(scene=>scene.start))};
  }
  const sourceCues=(id,source)=>spokenCues(id).filter(cue=>!source.scene_ids||JSON.parse(source.scene_ids).length===0||JSON.parse(source.scene_ids).includes(cue.sceneId));
  const toSpan=cue=>({id:cue.id,number:cue.number,start:cue.start,end:cue.end,continuesFromPrevious:cue.continuesFromPrevious,continuesNext:cue.continuesNext});
  function sourceRowOf(id,sourceId){
    const source=typeof sourceId==='string'?sources.row(id,sourceId):null;
    if(!source)throw err(404,'Recording not found.');
    return source;
  }
  function saveWindows(id,body){
    const source=sourceRowOf(id,body?.sourceId);
    const cues=sourceCues(id,source),byId=new Map(cues.map(cue=>[cue.id,cue]));
    const rows=Array.isArray(body?.windows)?body.windows.map(w=>({sequenceId:String(w?.sequenceId??''),start:Number(w?.start),end:Number(w?.end),confirmed:w?.confirmed===true})):null;
    if(!rows||rows.length>500)throw err(400,'Send the windows to save.');
    if(new Set(rows.map(w=>w.sequenceId)).size!==rows.length)throw err(400,'A cue can have only one window in a recording.');
    const problems=windowProblems(rows,cues.map(toSpan),source.duration);
    if(problems.length)throw err(422,problems.slice(0,3).join(' '));
    const before=new Map(sources.get(id,source.id).windows.map(w=>[w.sequenceId,w]));
    return sources.putWindows(id,source.id,rows.map(w=>({...w,method:before.get(w.sequenceId)?.method,confidence:before.get(w.sequenceId)?.confidence,start:Math.round(w.start*1000)/1000,end:Math.round(w.end*1000)/1000})),sequenceId=>cueHash(byId.get(sequenceId)));
  }
  function clearWindows(id,body){
    const ids=Array.isArray(body?.sequenceIds)?body.sequenceIds.filter(x=>typeof x==='string'):[];
    if(!ids.length)throw err(400,'Choose the cues to stop using the recording.');
    sources.clearApplied(id,ids);return {cleared:ids.length};
  }
  /** One row per spoken cue: the take (or the new take waiting) against its slot, with a safe fix where silence alone can cover an overrun. */
  function syncReport(id,loaded){
    if(!sources)return {rows:[],summary:summarise([])};
    const cues=new Map(spokenCues(id).map(cue=>[cue.id,cue]));
    const rows=audioRows(id,loaded,{}).filter(row=>['narration','dialogue'].includes(row.seq.kind)&&cues.has(row.seq.id)).map(row=>{
      const cue=cues.get(row.seq.id),meta=row.saved?JSON.parse(row.saved.metadata):null;
      let window=null,silences=[],confidence=null;
      if(meta?.source==='recording window'&&meta.window){
        const source=sources.row(id,meta.recordingId);
        if(source?.analysis){
          silences=JSON.parse(source.analysis).silences??[];
          window={start:meta.window.start,end:meta.window.end,state:windowState({sequenceId:cue.id,start:meta.window.start,end:meta.window.end,confirmed:!!meta.window.confirmed},silences,source.duration)};
          const current=sources.get(id,source.id).windows.find(w=>w.sequenceId===cue.id);
          if(current&&Math.abs(current.start-meta.window.start)<1e-6&&Math.abs(current.end-meta.window.end)<1e-6)confidence=current.confidence??null;
        }
      }
      const origin=!meta?null:meta.source==='recording window'?'recording window':meta.source==='imported recording'?'uploaded':'local voice';
      return syncRow({cueId:cue.id,number:cue.number,speaker:cue.speaker,text:cue.text,sceneId:cue.sceneId,start:cue.start,end:cue.end,slot:row.slot,
        takeSeconds:row.saved?.duration??null,waitingSeconds:row.waiting?.duration??null,origin,confidence,window,silences});
    }).sort((a,b)=>a.number-b.number);
    return {rows,summary:summarise(rows)};
  }
  /**
   * Shorten takes that run past their slot using silence only. All cuts are made first; if any fails nothing is stored. The new takes wait to be used:
   * nothing is approved or replaced here, and the report is measured again afterwards.
   */
  async function fixTiming(id,body){
    const loaded=load(id),report=syncReport(id,loaded);
    const wanted=Array.isArray(body?.sequenceIds)?new Set(body.sequenceIds.filter(x=>typeof x==='string')):null;
    const fixes=report.rows.filter(row=>row.status==='trimmable'&&row.fix&&(!wanted||wanted.has(row.cueId)));
    if(!fixes.length)throw err(409,'No timing can be fixed safely. Only recordings whose extra length is measured silence can be shortened.');
    if(fixes.length>100)throw err(409,'Fix up to 100 cues at a time.');
    const audio=new Map(audioRows(id,loaded,{}).map(row=>[row.seq.id,row]));
    const owner=get('SELECT scene_id FROM creative_scene_keys WHERE project_id=? AND plan_id=? AND present=1',id,audio.get(fixes[0].cueId).shot.sceneId);
    if(!owner)throw err(409,'The audio scene no longer exists.');
    const job=randomUUID();
    if(!lock.acquire('sequence-audio',job))throw err(409,'Wait for the current media job to finish.');
    try{tx(()=>{
      run('INSERT INTO jobs(id,scene_id,name,state,stage,done,total,created,updated,detail) VALUES (?,?,?,?,?,?,?,?,?,?)',job,owner.scene_id,'Fix safe timing','running','Shortening silence',0,fixes.length,Date.now(),Date.now(),null);
      rememberJob(job,id,'audio',{fixTiming:true});
    });}
    catch(e){lock.release(job);throw e;}
    const controller=new AbortController(),signal=controller.signal;
    const task={controller,promise:null};active.set(job,task);publish();
    const heartbeat=setInterval(()=>lock.beat(job),10_000);heartbeat.unref();
    task.promise=(async()=>{
      const staged=[],finals=[];let noMouth=0;
      try{
        for(const fix of fixes){
          signal.throwIfAborted();
          const row=audio.get(fix.cueId),meta=JSON.parse(row.saved.metadata),assetId=randomUUID(),part=join(media,assetId+'.part');
          staged.push(part);
          run('UPDATE jobs SET stage=?,updated=? WHERE id=?','Cue '+String(fix.number).padStart(2,'0'),Date.now(),job);lock.beat(job);publish();
          await cutWindow(join(media,meta.recordingId),part,{start:fix.fix.start,end:fix.fix.end,signal});
          const info=await probe(part,signal),duration=Number(info.format?.duration);
          if(!Number.isFinite(duration)||duration<=0||duration>row.slot+1/24)throw err(422,'The shortened cue '+String(fix.number).padStart(2,'0')+' is still too long, so nothing was changed.');
          const mouth=await mouthTiming(row.seq.kind,part,duration,signal);if(mouth.skipped)noMouth++;
          finals.push({assetId,part,fix,row,meta,duration,mouth});
          run('UPDATE jobs SET done=?,updated=? WHERE id=?',finals.length,Date.now(),job);publish();
        }
        signal.throwIfAborted();
        for(const item of finals)await rename(item.part,join(media,item.assetId));
        try{
          const sizes=await Promise.all(finals.map(item=>stat(join(media,item.assetId)).then(info=>info.size)));
          tx(()=>finals.forEach((item,index)=>{
            const {row,fix,meta,assetId,duration}=item,sceneId=get('SELECT scene_id FROM creative_scene_keys WHERE project_id=? AND plan_id=? AND present=1',id,row.shot.sceneId)?.scene_id;
            run('INSERT INTO assets (id,scene_id,name,mime,bytes,created) VALUES (?,?,?,?,?,?)',assetId,sceneId,row.seq.name+'.wav','audio/wav',sizes[index],Date.now());
            const words=windowWords(id,meta.recordingId,row.seq.description,fix.fix.start,fix.fix.end);
            const next=JSON.stringify({...meta,window:{...meta.window,start:fix.fix.start,end:fix.fix.end},trimmedSilence:{from:meta.window.end-meta.window.start,to:fix.fix.end-fix.fix.start},captions:windowCaptions(row.seq.description,duration,words),words,visemes:item.mouth.visemes});
            run(`INSERT INTO sequence_audio_pending VALUES (?,?,?,?,?,?,?) ON CONFLICT(project_id,sequence_id) DO UPDATE SET key=excluded.key,asset_id=excluded.asset_id,duration=excluded.duration,metadata=excluded.metadata,created=excluded.created`,
              id,row.seq.id,row.key,assetId,duration,next,Date.now());
            sources.setWindowBounds(meta.recordingId,row.seq.id,fix.fix.start,fix.fix.end);
          }));
        }catch(e){for(const item of finals)await rm(join(media,item.assetId),{force:true});throw e;}
        invalidate(id);
        const after=syncReport(id,load(id)).summary;
        const detail=finals.length+' cue'+(finals.length===1?'':'s')+' shortened. They wait for you to use them. Still too long: '+after['too-long']+'.'+(noMouth?' Mouth timing could not be made for '+noMouth+' dialogue cue'+(noMouth===1?'':'s')+'.':'');
        tx(()=>{
          run('UPDATE jobs SET state=?,stage=?,detail=?,updated=? WHERE id=?','completed','Timing fixed',detail,Date.now(),job);
          run('INSERT INTO notices VALUES (?,?,?,?,?,0)',randomUUID(),job,'Safe timing fixed',detail,Date.now());
        });
      }catch(e){
        for(const part of staged)await rm(part,{force:true}).catch(()=>{});
        run('UPDATE jobs SET state=?,stage=?,detail=?,updated=? WHERE id=?',signal.aborted?'cancelled':'failed',signal.aborted?'Cancelled':'Timing not fixed',signal.aborted?'Nothing was changed.':String(e.message??'Timing could not be fixed.').slice(0,200)+' Nothing was changed.',Date.now(),job);
      }finally{clearInterval(heartbeat);lock.release(job);active.delete(job);publish();exporter?.kick?.();}
    })();
    return {id:job,total:fixes.length};
  }
  const fitOf=saved=>{const fit=saved?JSON.parse(saved.metadata).fit:null;return fit?{trimStart:fit.trimStart,trimEnd:fit.trimEnd,speed:fit.speed,original:fit.original,originalDuration:fit.originalDuration}:null;};
  /** The recording a line's trim and speed are measured from: the take as it was before any adjustment. */
  function fitBase(id,row){
    const fit=fitOf(row.saved);
    const first=fit&&get(`SELECT asset_id,duration,metadata FROM (SELECT asset_id,duration,metadata,sequence_id,project_id,created FROM sequence_audio_history UNION ALL
      SELECT asset_id,duration,metadata,sequence_id,project_id,created FROM sequence_audio) WHERE project_id=? AND sequence_id=? AND asset_id=? ORDER BY created LIMIT 1`,id,row.seq.id,fit.original);
    return first??row.saved;
  }
  const speechRow=row=>['narration','dialogue'].includes(row.seq.kind);
  /** A waiting take whose silence was already cut, or that was found to have none. */
  const trimmedTake=take=>{const meta=JSON.parse(take.metadata);return !!meta.fit||meta.noSilence===true;};
  /** Keep what was chosen for the line (volume, corrected captions) when its take is replaced by an adjusted copy of itself. */
  function carryLineSettings(id,row,assetId,from,to,duration){
    const mix=cueMix(id,row.seq,row.key,row.saved);
    if(mix.gain!==1)run('INSERT OR REPLACE INTO sequence_audio_mix(project_id,sequence_id,key,asset_id,revision,gain,trim_start,trim_end,fade_in,fade_out) VALUES (?,?,?,?,1,?,0,NULL,0,0)',id,row.seq.id,row.key,assetId,mix.gain);
    const edited=captionEdit(id,row.seq,row.key,row.saved);
    if(!edited)return;
    const cues=edited.cues.map(c=>{const at=t=>Math.round(Math.min(duration,Math.max(0,(from.trimStart+t*from.speed-to.trimStart)/to.speed))*1000)/1000;return {...c,start:at(c.start),end:at(c.end)};});
    run('INSERT OR REPLACE INTO caption_edits(project_id,sequence_id,key,asset_id,revision,cues) VALUES (?,?,?,?,1,?)',id,row.seq.id,row.key,assetId,JSON.stringify(cues));
  }
  /**
   * Trim and speed for spoken lines: by hand for one line, for a whole scene, or worked out for every line that is too long.
   * `waiting` cuts the silence at the start and end of every take waiting for review; the trimmed take waits in its place.
   * Every new file is rendered first; if one fails nothing is stored. The take that was in use stays in the line's history.
   */
  async function fitAudio(id,body){
    const loaded=load(id),all_=audioRows(id,loaded,{sequenceIds:body?.sequenceIds}).filter(speechRow);
    const one=typeof body?.sequenceId==='string'?all_.find(row=>row.seq.id===body.sequenceId):null;
    if(body?.sequenceId!==undefined&&!one?.saved)throw err(404,'That line has no recording yet.');
    if(one&&body.measure===true){
      const base=fitBase(id,one);
      return {duration:base.duration,slot:one.slot,...await measureSpeech(join(media,base.asset_id),base.duration)};
    }
    if(lock.holder())throw err(409,'Wait for the current media job to finish.');
    if(one&&body.reset===true){
      const base=fitBase(id,one);
      if(base.asset_id===one.saved.asset_id)return {sequenceId:one.seq.id,assetId:base.asset_id};
      tx(()=>storeAudio(id,one.seq.id,one.key,base.asset_id,base.duration,base.metadata,one.words));invalidate(id);publish();
      return {sequenceId:one.seq.id,assetId:base.asset_id};
    }
    let targets,choose;const review=!one&&body?.waiting===true;
    const speedOk=v=>typeof v==='number'&&Number.isFinite(v)&&v>=MIN_SPEED&&v<=MAX_SPEED;
    if(one){
      const {trimStart,trimEnd,speed}=body,base=fitBase(id,one);
      if(!speedOk(speed))throw err(400,'Choose a speed from 0.9x to 1.3x.');
      if(!Number.isFinite(trimStart)||!Number.isFinite(trimEnd)||trimStart<0||trimEnd>base.duration+.02||trimEnd-trimStart<MIN_SECONDS)throw err(400,'Choose a start and an end inside the recording.');
      targets=[one];choose=()=>({trimStart,trimEnd:Math.min(trimEnd,base.duration),speed});
    }else if(typeof body?.sceneId==='string'){
      if(body.speed!==undefined&&!speedOk(body.speed))throw err(400,'Choose a speed from 0.9x to 1.3x.');
      if(body.speed===undefined&&body.silence!==true)throw err(400,'Choose what to change in this scene.');
      targets=all_.filter(row=>row.shot.sceneId===body.sceneId&&row.saved);
      if(!targets.length)throw err(404,'That scene has no narration recordings yet.');
      choose=async(row,base,signal)=>{
        const now=fitOf(row.saved)??{trimStart:0,trimEnd:base.duration,speed:1};
        const cut=body.silence===true?withoutDeadAir(await measureSpeech(join(media,base.asset_id),base.duration,signal),base.duration):{trimStart:now.trimStart,trimEnd:now.trimEnd};
        return {...cut,speed:body.speed??now.speed};
      };
    }else if(review){
      targets=all_.filter(row=>row.waiting&&!trimmedTake(row.waiting));
      if(!targets.length)throw err(409,'No line waiting for review has silence left to trim.');
      choose=async(row,base,signal)=>{
        const cut=withoutDeadAir(await measureSpeech(join(media,base.asset_id),base.duration,signal),base.duration);
        return cut.trimStart+base.duration-cut.trimEnd<.03?null:{...cut,speed:1};
      };
    }else if(body?.auto===true){
      targets=all_.filter(row=>row.overlong&&!row.waiting);
      if(!targets.length)throw err(409,'No line here is too long for its shot.');
      choose=async(row,base,signal)=>planFit(await measureSpeech(join(media,base.asset_id),base.duration,signal),base.duration,row.slot);
    }else throw err(400,'Choose a line, a scene or all the lines that are too long.');
    if(targets.length>100)throw err(409,'Adjust up to 100 lines at a time.');
    const owner=get('SELECT scene_id FROM creative_scene_keys WHERE project_id=? AND plan_id=? AND present=1',id,targets[0].shot.sceneId);
    if(!owner)throw err(409,'The audio scene no longer exists.');
    const numbers=new Map(spokenCues(id).map(cue=>[cue.id,'Cue '+String(cue.number).padStart(2,'0')]));
    const job=randomUUID();
    if(!lock.acquire('sequence-audio',job))throw err(409,'Wait for the current media job to finish.');
    try{tx(()=>{
      run('INSERT INTO jobs(id,scene_id,name,state,stage,done,total,created,updated,detail) VALUES (?,?,?,?,?,?,?,?,?,?)',job,owner.scene_id,review?'Trim silence':'Fit narration','running','Listening to the recordings',0,targets.length,Date.now(),Date.now(),null);
      rememberJob(job,id,'audio',{fit:body});
    });}
    catch(e){lock.release(job);throw e;}
    const controller=new AbortController(),signal=controller.signal;
    const task={controller,promise:null};active.set(job,task);publish();
    const heartbeat=setInterval(()=>lock.beat(job),10_000);heartbeat.unref();
    task.promise=(async()=>{
      const staged=[],finals=[],left=[];let done=0;
      try{
        for(const row of targets){
          signal.throwIfAborted();
          const label=numbers.get(row.seq.id)??row.seq.name,base=review?row.waiting:fitBase(id,row);
          run('UPDATE jobs SET stage=?,updated=? WHERE id=?',label,Date.now(),job);lock.beat(job);publish();
          const change=await choose(row,base,signal);
          if(!change)left.push({label,row});
          else{
            const assetId=randomUUID(),part=join(media,assetId+'.part');staged.push(part);
            await renderFit(join(media,base.asset_id),part,change,signal);
            const duration=Number((await probe(part,signal)).format?.duration);
            if(!Number.isFinite(duration)||duration<=0)throw err(422,label+' could not be adjusted.');
            finals.push({assetId,part,row,base,change,duration});
          }
          run('UPDATE jobs SET done=?,updated=? WHERE id=?',++done,Date.now(),job);publish();
        }
        signal.throwIfAborted();
        for(const item of finals)await rename(item.part,join(media,item.assetId));
        try{
          const sizes=await Promise.all(finals.map(item=>stat(join(media,item.assetId)).then(info=>info.size)));
          // A take rejected while this ran stays rejected.
          const still=row=>!review||get('SELECT 1 FROM sequence_audio_pending WHERE project_id=? AND sequence_id=? AND asset_id=?',id,row.seq.id,row.waiting.asset_id);
          for(let i=finals.length-1;i>=0;i--)if(!still(finals[i].row)){await rm(join(media,finals[i].assetId),{force:true});finals.splice(i,1);sizes.splice(i,1);}
          tx(()=>{
            if(review)for(const {row} of left)run('UPDATE sequence_audio_pending SET metadata=? WHERE project_id=? AND sequence_id=? AND asset_id=?',JSON.stringify({...JSON.parse(row.waiting.metadata),noSilence:true}),id,row.seq.id,row.waiting.asset_id);
            finals.forEach(({row,base,change,assetId,duration},index)=>{
            const sceneId=get('SELECT scene_id FROM creative_scene_keys WHERE project_id=? AND plan_id=? AND present=1',id,row.shot.sceneId)?.scene_id;
            run('INSERT INTO assets (id,scene_id,name,mime,bytes,created) VALUES (?,?,?,?,?,?)',assetId,sceneId,row.seq.name+'.wav','audio/wav',sizes[index],Date.now());
            const {fit:_earlier,...meta}=JSON.parse(base.metadata);
            const next={...retime(meta,change,duration),overlong:duration>row.slot+1/24,fit:{...change,original:base.asset_id,originalDuration:base.duration}};
            if(review){offerTake(id,row.seq.id,row.waiting.key,assetId,duration,JSON.stringify(next));return;}
            carryLineSettings(id,row,assetId,fitOf(row.saved)??{trimStart:0,speed:1},change,duration);
            storeAudio(id,row.seq.id,row.key,assetId,duration,JSON.stringify(next),row.words);
          });});
        }catch(e){for(const item of finals)await rm(join(media,item.assetId),{force:true});throw e;}
        invalidate(id);
        const lines=n=>n+(n===1?' line':' lines');
        const detail=review?[lines(finals.length)+' trimmed.',left.length?lines(left.length)+' had no silence to cut.':''].filter(Boolean).join(' '):[finals.length?lines(finals.length)+' adjusted.':'No line was changed.',
          left.length?left.map(x=>x.label).join(', ')+(left.length===1?' is':' are')+' too long to speed up without sounding rushed. '+(left.length===1?'It needs':'They need')+' shorter words or a longer shot.':''].filter(Boolean).join(' ');
        tx(()=>{
          run('UPDATE jobs SET state=?,stage=?,detail=?,updated=? WHERE id=?','completed',review?'Silence trimmed':'Narration fitted',detail,Date.now(),job);
          run('INSERT INTO notices VALUES (?,?,?,?,?,0)',randomUUID(),job,review?'Silence trimmed':'Narration fitted',detail,Date.now());
        });
      }catch(e){
        for(const part of staged)await rm(part,{force:true}).catch(()=>{});
        run('UPDATE jobs SET state=?,stage=?,detail=?,updated=? WHERE id=?',signal.aborted?'cancelled':'failed',signal.aborted?'Cancelled':'Narration not changed',signal.aborted?'Nothing was changed.':String(e.message??'The narration could not be adjusted.').slice(0,200)+' Nothing was changed.',Date.now(),job);
      }finally{clearInterval(heartbeat);lock.release(job);active.delete(job);publish();exporter?.kick?.();}
    })();
    return {id:job,total:targets.length};
  }
  const scriptOf=(loaded,sequenceId)=>loaded.draft.scenes.flatMap(s=>s.production?.shots??[]).flatMap(q=>q.sequences??[]).find(s=>s.id===sequenceId)?.description;
  function narrationFacts(id,loaded,row){
    if(!speechRow(row))return {};
    const script=scriptOf(loaded,row.seq.id),draft=get('SELECT * FROM sequence_narration_drafts WHERE project_id=? AND sequence_id=? AND script=?',id,row.seq.id,script);
    return {scriptWords:script!==row.seq.description?script:null,
      draft:draft?{words:draft.words,assetId:draft.asset_id,duration:draft.duration,overlong:draft.duration>row.slot+1/24}:null};
  }
  /**
   * Change what one spoken line says: speak the new words as a draft, then use or reject it, or go back to the script's words.
   * The approved plan is never written to, so the script, the artwork and the other lines stay as they are.
   */
  async function narrationWords(id,body){
    const loaded=load(id),row=typeof body?.sequenceId==='string'?audioRows(id,loaded,{sequenceId:body.sequenceId}).find(speechRow):null;
    if(!row)throw err(404,'That narration line is not part of this video.');
    const sequenceId=row.seq.id,script=scriptOf(loaded,sequenceId);
    if(lock.holder())throw err(409,'Wait for the current media job to finish.');
    if(body.reject===true){run('DELETE FROM sequence_narration_drafts WHERE project_id=? AND sequence_id=?',id,sequenceId);publish();return {sequenceId};}
    if(body.script===true){run('DELETE FROM sequence_narration_words WHERE project_id=? AND sequence_id=?',id,sequenceId);invalidate(id);publish();return {sequenceId};}
    if(body.accept===true){
      const draft=get('SELECT * FROM sequence_narration_drafts WHERE project_id=? AND sequence_id=? AND script=?',id,sequenceId,script);
      if(!draft||draft.asset_id!==body.assetId)throw err(409,'That recording is no longer waiting. Reload the line.');
      tx(()=>{
        if(draft.words===script)run('DELETE FROM sequence_narration_words WHERE project_id=? AND sequence_id=?',id,sequenceId);
        else run('INSERT INTO sequence_narration_words VALUES (?,?,?,?) ON CONFLICT(project_id,sequence_id) DO UPDATE SET script=excluded.script,words=excluded.words',id,sequenceId,script,draft.words);
        const next=audioRows(id,load(id),{sequenceId})[0],meta=JSON.parse(draft.metadata);
        storeAudio(id,sequenceId,next.key,draft.asset_id,draft.duration,JSON.stringify({...meta,spec:next.spec}),next.words);
        run('DELETE FROM sequence_narration_drafts WHERE project_id=? AND sequence_id=?',id,sequenceId);
      });
      invalidate(id);publish();return {sequenceId,assetId:draft.asset_id};
    }
    const words=typeof body.words==='string'?body.words.replace(/\s+/g,' ').trim():'';
    if(!words||words.length>500||/[\u0000-\u001f]/.test(words))throw err(400,'Write what this line should say, in up to 500 characters.');
    const clone=cloneVersionOf(row.voice),language=loaded.config.language;
    if(clone&&!cloneSpeech){
      if(!cloneLanguages[language])throw err(409,'Cloned voices speak English, and Filipino as an experiment. This video is in '+language+'.');
      await cloneVoices.validate(clone);
    }
    if(clone)try{voices?.forGeneration(clone);}catch(e){throw err(e.status??409,e.message);}
    const sceneId=get('SELECT scene_id FROM creative_scene_keys WHERE project_id=? AND plan_id=? AND present=1',id,row.shot.sceneId)?.scene_id;
    if(!sceneId)throw err(409,'The audio scene no longer exists.');
    const job=randomUUID();
    if(!lock.acquire('sequence-audio',job))throw err(409,'Wait for the current media job to finish.');
    try{tx(()=>{
      run('INSERT INTO jobs(id,scene_id,name,state,stage,done,total,created,updated,detail) VALUES (?,?,?,?,?,?,?,?,?,?)',job,sceneId,'Speak new narration','running',clone?'Loading your voice':'Speaking the line',0,1,Date.now(),Date.now(),null);
      rememberJob(job,id,'audio',{words:{sequenceId,words}});
    });}
    catch(e){lock.release(job);throw e;}
    const controller=new AbortController(),signal=controller.signal;
    const task={controller,promise:null};active.set(job,task);publish();
    const heartbeat=setInterval(()=>lock.beat(job),10_000);heartbeat.unref();
    task.promise=(async()=>{
      const assetId=randomUUID();let written=false;
      try{
        const seq={...row.seq,description:words};
        let result;
        if(clone&&!cloneSpeech)await cloneVoices.speakLines({lines:[{versionId:clone,text:words,language:cloneLanguages[language]}],signal,onLine:async(_index,spoken)=>{result=spoken;}});
        else result=await buildAudio(seq,language,{voice:row.voice,delivery:row.delivery,cloneSpeech:speakClone,signal});
        signal.throwIfAborted();
        if(!result?.bytes)throw err(422,'The voice returned no audio.');
        await writeFile(join(media,assetId),result.bytes,{mode:0o600,flag:'wx'});written=true;
        const meta=JSON.stringify({source:result.engine??'local synthesis',transcript:null,phones:result.phones??[],visemes:result.visemes??[],captions:captionCues(words,result.duration,[],result.words),words:result.words??[],
          spec:{...row.spec,text:words},...(result.provenance?{provenance:result.provenance}:{})});
        tx(()=>{
          run('INSERT INTO assets (id,scene_id,name,mime,bytes,created) VALUES (?,?,?,?,?,?)',assetId,sceneId,row.seq.name+'.wav','audio/wav',result.bytes.length,Date.now());
          run(`INSERT INTO sequence_narration_drafts VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(project_id,sequence_id) DO UPDATE SET script=excluded.script,words=excluded.words,asset_id=excluded.asset_id,duration=excluded.duration,metadata=excluded.metadata,created=excluded.created`,
            id,sequenceId,script,words,assetId,result.duration,meta,Date.now());
          run('UPDATE jobs SET state=?,stage=?,done=1,updated=? WHERE id=?','completed','Ready to listen',Date.now(),job);
          run('INSERT INTO notices VALUES (?,?,?,?,?,0)',randomUUID(),job,'New narration ready','Listen to it, then use it or reject it.',Date.now());
        });
      }catch(e){
        if(written)await rm(join(media,assetId),{force:true}).catch(()=>{});
        run('UPDATE jobs SET state=?,stage=?,detail=?,updated=? WHERE id=?',signal.aborted||e.cancelled?'cancelled':'failed',signal.aborted||e.cancelled?'Cancelled':'Line not spoken',signal.aborted||e.cancelled?'Nothing was changed.':String(e.message??'The line could not be spoken.').slice(0,200)+' Nothing was changed.',Date.now(),job);
      }finally{clearInterval(heartbeat);lock.release(job);active.delete(job);publish();exporter?.kick?.();}
    })();
    return {id:job,total:1};
  }
  /** Caption word times for a cut take: the script's own words with the times the recogniser heard, only when every word was heard exactly (otherwise the estimate stays). */
  function windowWords(id,source,text,start,end){
    const heard=sources.heard(id,source);
    if(!heard)return [];
    const inside=heard.words.filter(w=>w.start>=start-.05&&w.end<=end+.05).map(w=>({text:w.text,start:Math.max(0,w.start-start),end:Math.max(0,w.end-start)}));
    return (scriptWordTimes(text,inside)??[]).map(w=>({word:w.text,start:Math.round(w.start*1000)/1000,end:Math.round(w.end*1000)/1000}));
  }
  /** Caption lines for a cut take: the estimate, moved onto the spoken word times when those are known. */
  const windowCaptions=(text,duration,words)=>captionCues(text,duration,[],words);
  /** Mouth timing for a dialogue take, from its own audio. A failure leaves the cue without it (reported), never blocks the take. */
  async function mouthTiming(kind,path,duration,signal){
    if(kind!=='dialogue')return {visemes:[],skipped:false};
    try{return {visemes:await phonetic(path,'audio/wav',duration,signal),skipped:false};}
    catch(e){if(signal?.aborted)throw e;return {visemes:[],skipped:true};}
  }
  const ALIGN_PAD=0.4;
  /** Windows from where each scripted cue was heard. Recognition only finds the words; whether a cut is trusted is decided by measured silence, as for a hand-made window. */
  async function alignSource(id,body){
    const source=sourceRowOf(id,body?.sourceId);
    if(source.status!=='ready'||!source.analysis)throw err(409,'Wait for the analysis of this recording to finish.');
    if(!recognizer)throw err(409,'Speech recognition is not available.');
    const state=await recognizer.status();
    if(!state.engine.found)throw err(409,'Speech recognition is not installed. '+(state.engine.hint??''));
    if(!state.model.installed)throw err(409,'Download the speech model first.');
    const loaded=load(id),language=loaded.config.language;
    if(!state.languages.includes(language))throw err(422,'Local recognition supports English and Filipino. This project is in '+language+'.');
    const silences=JSON.parse(source.analysis).silences??[];
    const cues=sourceCues(id,source);if(!cues.length)throw err(409,'This recording has no spoken cues to place.');
    const owner=get('SELECT scene_id FROM creative_scene_keys WHERE project_id=? AND plan_id=? AND present=1',id,cues[0].sceneId);
    if(!owner)throw err(409,'The audio scene no longer exists.');
    const job=randomUUID();
    if(!lock.acquire('sequence-audio',job))throw err(409,'Wait for the current media job to finish.');
    try{tx(()=>{
      run('INSERT INTO jobs(id,scene_id,name,state,stage,done,total,created,updated,detail) VALUES (?,?,?,?,?,?,?,?,?,?)',job,owner.scene_id,'Align recording to the script','running','Listening to the recording',0,100,Date.now(),Date.now(),null);
      rememberJob(job,id,'audio',{sourceId:source.id,align:true});
    });}
    catch(e){lock.release(job);throw e;}
    const controller=new AbortController(),signal=controller.signal;
    const task={controller,promise:null};active.set(job,task);publish();
    const heartbeat=setInterval(()=>lock.beat(job),10_000);heartbeat.unref();
    const step=(done,stage)=>{run('UPDATE jobs SET done=?,stage=?,updated=? WHERE id=?',done,stage,Date.now(),job);lock.beat(job);publish();};
    let lastPercent=-1;
    const listening=fraction=>{const percent=Math.round(fraction*90);if(percent!==lastPercent){lastPercent=percent;step(percent,'Listening to the recording ('+Math.round(fraction*100)+'%)');}};
    task.promise=(async()=>{
      try{
        let heard=body?.again===true?null:sources.heard(id,source.id);
        if(!heard||heard.language!==language){
          heard=await recognizer.recognize(join(media,source.id),{language,signal,onProgress:listening});
          signal.throwIfAborted();
          sources.saveHeard(source.id,heard);
        }
        step(92,'Fitting the script');
        const {words:heardWords,loops}=collapseLoops(heard.correctedWords??heard.words,cues.map(cue=>cue.text));
        const placed=alignScript(cues.map(cue=>({id:cue.id,text:cue.text})),heardWords);
        signal.throwIfAborted();
        const order=[...placed.cues].sort((a,b)=>a.start-b.start),byId=new Map(cues.map(cue=>[cue.id,cue]));
        const keep=sources.get(id,source.id).windows.filter(w=>w.applied);
        const keepIds=new Set(keep.map(w=>w.sequenceId));
        const rows=[];
        order.forEach((cue,index)=>{
          if(keepIds.has(cue.sequenceId))return;
          const before=order[index-1],after=order[index+1];
          const a=before?cutBetween(before,cue,silences):cutInGap({from:Math.max(0,cue.start-1),to:cue.firstEnd},silences);
          const b=after?cutBetween(cue,after,silences):cutInGap({from:cue.lastStart,to:Math.min(source.duration,cue.end+1)},silences);
          // Never more than a short pad from this cue's own words; with no measured silence the cut sits just outside them.
          let start=a?Math.max(a.at,cue.start-ALIGN_PAD):Math.max(0,cue.start-.05);
          let end=b?Math.min(b.at,cue.end+ALIGN_PAD):Math.min(source.duration,cue.end+.05);
          if(!before&&cue.start<=ALIGN_PAD)start=0;
          if(!after&&source.duration-cue.end<=ALIGN_PAD)end=source.duration;
          rows.push({sequenceId:cue.sequenceId,start:Math.round(Math.max(0,start)*1000)/1000,end:Math.round(Math.min(source.duration,end)*1000)/1000,confirmed:false,method:'auto',
            // A recogniser stuck on one phrase makes the words around it unreliable, however well they seem to match.
            confidence:loops.some(l=>l.start<=cue.end+1&&l.end>=cue.start-1)?Math.min(cue.confidence,.5):cue.confidence,fresh:true});
        });
        const usable=rows.filter(row=>row.end-row.start>=MIN_WINDOW);
        const all=[...keep.map(w=>({...w})),...usable];
        const problems=windowProblems(all,cues.map(toSpan),source.duration);
        if(problems.length)throw err(422,problems.slice(0,2).join(' '));
        step(97,'Saving windows');
        sources.putWindows(id,source.id,all,sequenceId=>cueHash(byId.get(sequenceId)));
        const check=usable.filter(row=>windowState(row,silences,source.duration)==='needs-check').length;
        const missing=placed.unmatched.map(cueId=>'Cue '+String(byId.get(cueId)?.number??'?').padStart(2,'0'));
        const low=usable.filter(row=>row.confidence<.7).length;
        const detail=usable.length+' of '+cues.length+' cues placed. '+check+' cut'+(check===1?'':'s')+' fall in speech and need a listen'+(low?'; '+low+' matched the script poorly':'')+(missing.length?'. Not found: '+missing.slice(0,5).join(', '):'')+'.';
        tx(()=>{
          run('UPDATE jobs SET state=?,stage=?,detail=?,done=100,updated=? WHERE id=?',usable.length?'completed':'failed',usable.length?'Recording aligned':'Nothing could be placed',detail,Date.now(),job);
          run('INSERT INTO notices VALUES (?,?,?,?,?,0)',randomUUID(),job,usable.length?'Recording aligned to the script':'Recording not aligned',detail,Date.now());
        });
      }catch(e){
        const text=signal.aborted?'Completed work was preserved.':String(e.message??'Alignment failed.').slice(0,200);
        run('UPDATE jobs SET state=?,stage=?,detail=?,updated=? WHERE id=?',signal.aborted?'cancelled':'failed',signal.aborted?'Cancelled':'Alignment stopped',text,Date.now(),job);
      }finally{clearInterval(heartbeat);lock.release(job);active.delete(job);publish();}
    })();
    return {id:job,total:100};
  }
  /** Cut each chosen window into a new take. First takes are accepted at once; later ones wait to replace an approved one, like any other new recording. */
  async function applyWindows(id,body){
    const source=sourceRowOf(id,body?.sourceId);
    if(source.status!=='ready'||!source.analysis)throw err(409,'Wait for the analysis of this recording to finish.');
    const silences=JSON.parse(source.analysis).silences??[];
    const ids=Array.isArray(body?.sequenceIds)?[...new Set(body.sequenceIds.filter(x=>typeof x==='string'))]:[];
    if(!ids.length||ids.length>100)throw err(400,'Choose 1 to 100 cues that have a window.');
    const loaded=load(id),cues=new Map(sourceCues(id,source).map(cue=>[cue.id,cue]));
    const saved=new Map(sources.get(id,source.id).windows.map(w=>[w.sequenceId,w]));
    const rows=audioRows(id,loaded,{}).filter(row=>ids.includes(row.seq.id));
    if(rows.length!==ids.length)throw err(409,'A chosen cue is no longer a spoken cue of this project.');
    for(const row of rows){
      const w=saved.get(row.seq.id),label='Cue '+String(cues.get(row.seq.id)?.number??'?').padStart(2,'0');
      if(!w||!cues.has(row.seq.id))throw err(409,label+' has no saved window in this recording.');
      if(windowState(w,silences,source.duration)==='needs-check')throw err(409,label+' cuts through speech. Listen to it and confirm the window first.');
      if(row.saved&&row.waiting)throw err(409,label+' already has a new recording waiting. Accept or discard it first.');
    }
    const owner=get('SELECT scene_id FROM creative_scene_keys WHERE project_id=? AND plan_id=? AND present=1',id,rows[0].shot.sceneId);
    if(!owner)throw err(409,'The audio scene no longer exists.');
    const job=randomUUID();
    if(!lock.acquire('sequence-audio',job))throw err(409,'Wait for the current media job to finish.');
    try{tx(()=>{
      run('INSERT INTO jobs(id,scene_id,name,state,stage,done,total,created,updated,detail) VALUES (?,?,?,?,?,?,?,?,?,?)',job,owner.scene_id,'Cut recording windows','running','Cutting windows',0,rows.length,Date.now(),Date.now(),null);
      rememberJob(job,id,'audio',{sourceId:source.id,sequenceIds:ids});
    });}
    catch(e){lock.release(job);throw e;}
    const controller=new AbortController(),signal=controller.signal;
    const task={controller,promise:null};active.set(job,task);publish();
    const heartbeat=setInterval(()=>lock.beat(job),10_000);heartbeat.unref();
    task.promise=(async()=>{
      const failures=[];let done=0,made=0,noMouth=0;
      try{
        for(const {seq,shot,key,words:cueWordsKey,spec} of rows){
          signal.throwIfAborted();
          run('UPDATE jobs SET stage=?,updated=? WHERE id=?','Window · '+seq.name,Date.now(),job);lock.beat(job);publish();
          const w=saved.get(seq.id),assetId=randomUUID(),staged=join(media,assetId+'.part');
          try{
            await cutWindow(join(media,source.id),staged,{start:w.start,end:w.end,signal});
            const info=await probe(staged,signal),duration=Number(info.format?.duration);
            if(!Number.isFinite(duration)||duration<=0)throw err(422,'The cut window has no audio.');
            const mouth=await mouthTiming(seq.kind,staged,duration,signal);if(mouth.skipped)noMouth++;
            await rename(staged,join(media,assetId));
            const sceneId=get('SELECT scene_id FROM creative_scene_keys WHERE project_id=? AND plan_id=? AND present=1',id,shot.sceneId)?.scene_id;
            try{
              const bytes=(await stat(join(media,assetId))).size;
              tx(()=>{
                run('INSERT INTO assets (id,scene_id,name,mime,bytes,created) VALUES (?,?,?,?,?,?)',assetId,sceneId,seq.name+'.wav','audio/wav',bytes,Date.now());
                const words=windowWords(id,source.id,seq.description,w.start,w.end);
                const meta=JSON.stringify({source:'recording window',recordingId:source.id,recordingName:source.name,window:{start:w.start,end:w.end,confirmed:w.confirmed},
                  transcript:seq.description,phones:[],visemes:mouth.visemes,captions:windowCaptions(seq.description,duration,words),words,spec});
                if(get('SELECT 1 FROM sequence_audio WHERE project_id=? AND sequence_id=? AND key=?',id,seq.id,key))offerTake(id,seq.id,key,assetId,duration,meta);
                else storeAudio(id,seq.id,key,assetId,duration,meta,cueWordsKey);
                sources.setApplied(id,source.id,[seq.id],()=>cueHash(cues.get(seq.id)));
              });
            }catch(e){await rm(join(media,assetId),{force:true});throw e;}
            invalidate(id);made++;
          }catch(e){
            if(signal.aborted)throw e;
            failures.push(String(e.message??'Unable to cut this window.').slice(0,175));
          }finally{await rm(staged,{force:true}).catch(()=>{});}
          run('UPDATE jobs SET done=?,updated=? WHERE id=?',++done,Date.now(),job);publish();
        }
        const detail=failures.length?made+' ready, '+failures.length+' need attention. '+failures.slice(0,2).join('; '):noMouth?made+' ready. Mouth timing could not be made for '+noMouth+' dialogue cue'+(noMouth===1?'':'s')+'.':null;
        tx(()=>{
          run('UPDATE jobs SET state=?,stage=?,detail=?,updated=? WHERE id=?',made?'completed':'failed',made?'Windows cut':'Windows not cut',detail,Date.now(),job);
          run('INSERT INTO notices VALUES (?,?,?,?,?,0)',randomUUID(),job,made?'Recording windows ready':'Recording windows failed',detail??made+' cues now use this recording.',Date.now());
        });
      }catch(e){
        run('UPDATE jobs SET state=?,stage=?,detail=?,updated=? WHERE id=?',signal.aborted?'cancelled':'failed',signal.aborted?'Cancelled':'Cutting stopped','Completed cuts were preserved.',Date.now(),job);
      }finally{clearInterval(heartbeat);lock.release(job);active.delete(job);publish();exporter?.kick?.();}
    })();
    return {id:job,total:rows.length};
  }
  return {sourceCoverage,saveWindows,clearWindows,syncReport,fixTiming,fitOf,trimmedTake,fitAudio,narrationFacts,narrationWords,alignSource,applyWindows};
}
