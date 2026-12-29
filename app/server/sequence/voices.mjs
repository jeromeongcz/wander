import {localLanguageRoute} from '../audio/multilingual.mjs';
import {buildAudioPlan,narratorKey,normalizeDirection,normalizeProfile} from './audio-plan.mjs';
import {normalizeDelivery,defaultDelivery} from '../audio/delivery.mjs';
import {audioKey,wordsKey,cloneVersionOf,legacyAudioKey,takeSpec,auditionSpeech,localVoices,narrationVoiceKey,voiceOptions} from './audio.mjs';
import {narratorOf} from '../creative/staged.mjs';
import {storyteller} from '../../shared/storyteller.mjs';
import {rankNarrators,systemVoiceGender,characterGender} from './narrator-pick.mjs';
import {defaultEdgeVoice,distinctEdgeVoice,edgeVoice,edgeFits,isEdgeVoice,onlineVoicesEnabled} from '../audio/edge-voice.mjs';
import {err,cloneLanguages} from './common.mjs';

/** Who speaks each line, with which voice and how. */
export function createVoices({store,compositionRow,load,publish,lock,invalidate,voices,holdTake}){
  const {get,all,run,tx}=store;
  // Recordings saved under the earlier key format are carried over once, with the words they were made for recorded beside them.
  function carryOver(id,seq,language,voice,key,spec,delivery){
    const legacy=legacyAudioKey(seq,language,voice);
    if(delivery.pace!==1||delivery.pause||legacy===key||!get('SELECT 1 FROM sequence_audio WHERE project_id=? AND sequence_id=? AND key=?',id,seq.id,legacy)||get('SELECT 1 FROM sequence_audio WHERE project_id=? AND sequence_id=? AND key=?',id,seq.id,key))return;
    const withSpec=metadata=>JSON.stringify({...JSON.parse(metadata),spec});
    tx(()=>{
      for(const row of all('SELECT id,metadata FROM sequence_audio_history WHERE project_id=? AND sequence_id=? AND key=?',id,seq.id,legacy))
        run('UPDATE sequence_audio_history SET key=?,metadata=? WHERE id=?',key,withSpec(row.metadata),row.id);
      run('UPDATE sequence_audio_mix SET key=? WHERE project_id=? AND sequence_id=? AND key=?',key,id,seq.id,legacy);
      run('UPDATE caption_edits SET key=? WHERE project_id=? AND sequence_id=? AND key=?',key,id,seq.id,legacy);
      const row=get('SELECT metadata FROM sequence_audio WHERE project_id=? AND sequence_id=? AND key=?',id,seq.id,legacy);
      run('UPDATE sequence_audio SET key=?,metadata=? WHERE project_id=? AND sequence_id=? AND key=?',key,withSpec(row.metadata),id,seq.id,legacy);
    });
  }
  const deliveryOf=(id,identity)=>{
    const row=get('SELECT pace,pause FROM sequence_voice_delivery WHERE project_id=? AND identity=?',id,identity);
    return row?{pace:row.pace,pause:row.pause}:{...defaultDelivery};
  };
  // The voice profile text and per-cue direction are advice for an outside audio tool. They change no recording, key or approval.
  function profileRows(id){return new Map(all('SELECT identity,pace,pause,description,style,emotion,pronunciations FROM sequence_voice_delivery WHERE project_id=?',id).map(row=>[row.identity,row]));}
  function audioPlan(id,loaded){
    const {draft,config,shots}=loaded;
    const directions=new Map(all('SELECT sequence_id,emotion,emphasis,delivery FROM sequence_cue_direction WHERE project_id=?',id).map(row=>[row.sequence_id,row]));
    const characters=draft.characters??[],characterId=c=>c.identity?.id??c.id;
    const speakerOf=identity=>characters.find(c=>characterId(c)===identity)?.name??null;
    const composition=compositionRow(id);
    const plan=buildAudioPlan({shots,edits:composition?.edits?JSON.parse(composition.edits):null,speakerOf,directions});
    const saved=profileRows(id),cues=plan.scenes.flatMap(scene=>scene.shots.flatMap(shot=>shot.cues));
    const identities=[...new Set(cues.map(cue=>cue.identity).filter(Boolean))];
    const profiles=identities.map(identity=>{
      const row=saved.get(identity),index=characters.findIndex(c=>characterId(c)===identity);
      return {id:identity===narratorKey?'N01':'C'+String(index+1).padStart(2,'0'),identity,name:identity===narratorKey?'Narrator':speakerOf(identity)??identity,role:identity===narratorKey?'Narrator':'Character',
        description:row?.description??'',style:row?.style??'',emotion:row?.emotion??'',pace:row?.pace??1,pause:row?.pause??0,pronunciations:row?JSON.parse(row.pronunciations):[]};
    }).sort((a,b)=>a.id.localeCompare(b.id));
    return {project:{title:get('SELECT title FROM projects WHERE id=?',id)?.title??'Untitled',language:config.language,genre:config.genre??[]},...plan,profiles};
  }
  function setProfile(id,body){
    const loaded=load(id);
    if(typeof body?.sequenceId!=='string'||!body.sequenceId)throw err(400,'Select a narration or dialogue cue.');
    const seq=loaded.shots.flatMap(q=>q.sequences).find(s=>s.id===body.sequenceId&&s.method==='audio'&&['narration','dialogue'].includes(s.kind));
    const identity=seq?.kind==='narration'?narratorKey:seq?.subjectId;
    if(!identity)throw err(400,'This cue has no identified speaker. Resolve it in Creative Studio first.');
    const profile=normalizeProfile(body);
    run(`INSERT INTO sequence_voice_delivery (project_id,identity,pace,pause,description,style,emotion,pronunciations) VALUES (?,?,1,0,?,?,?,?)
      ON CONFLICT(project_id,identity) DO UPDATE SET description=excluded.description,style=excluded.style,emotion=excluded.emotion,pronunciations=excluded.pronunciations`,
      id,identity,profile.description,profile.style,profile.emotion,JSON.stringify(profile.pronunciations));
    publish();return {profile};
  }
  function setDirection(id,body){
    const loaded=load(id);
    const seq=loaded.shots.flatMap(q=>q.sequences).find(s=>s.id===body?.sequenceId&&s.method==='audio'&&['narration','dialogue'].includes(s.kind));
    if(!seq)throw err(400,'Select a narration or dialogue cue.');
    const direction=normalizeDirection(body);
    if(!direction.emotion&&!direction.emphasis&&!direction.delivery)run('DELETE FROM sequence_cue_direction WHERE project_id=? AND sequence_id=?',id,seq.id);
    else run(`INSERT INTO sequence_cue_direction VALUES (?,?,?,?,?) ON CONFLICT(project_id,sequence_id) DO UPDATE SET emotion=excluded.emotion,emphasis=excluded.emphasis,delivery=excluded.delivery`,id,seq.id,direction.emotion,direction.emphasis,direction.delivery);
    publish();return {direction};
  }
  function setDelivery(id,body){
    const loaded=load(id);
    if(typeof body?.sequenceId!=='string'||!body.sequenceId)throw err(400,'Select a narration or dialogue sequence.');
    const delivery=normalizeDelivery({pace:body.pace,pause:body.pause});
    // Read every cue first, so recordings approved under the current settings are remembered before those settings change.
    const item=audioRows(id,loaded,{}).find(x=>x.identity&&x.seq.id===body.sequenceId);
    if(!item)throw err(400,'Select a narration or dialogue sequence.');
    if(lock.holder())throw err(409,'Wait for the active media job to finish before changing the delivery.');
    run('INSERT INTO sequence_voice_delivery (project_id,identity,pace,pause) VALUES (?,?,?,?) ON CONFLICT(project_id,identity) DO UPDATE SET pace=excluded.pace,pause=excluded.pause',id,item.identity,delivery.pace,delivery.pause);
    invalidate(id);publish();return {delivery};
  }
  async function audition(id,body){
    load(id);
    const delivery=normalizeDelivery({pace:body?.pace,pause:body?.pause});
    const text=typeof body?.text==='string'&&body.text.trim()?body.text.trim().slice(0,240):'The lantern glowed softly as the traveler walked into the quiet village.';
    if(typeof body?.voice!=='string')throw err(400,'Choose a voice.');
    return auditionSpeech(body.voice,text,delivery,AbortSignal.timeout(30_000));
  }
  const overrideTargets=(q,seq)=>[['cue',seq.id],['shot',q.id],['scene',q.sceneId],['project','*']];
  /** The voice of one line: its own, then its shot's, its scene's, its character's or the narrator's, then the video's default. */
  /** Edge online voices are the default for a project that has no recordings yet; a project that already has some keeps the voice they were made with. Decided once and remembered. */
  function defaultEngine(id){
    let kind=get('SELECT kind FROM sequence_default_engine WHERE project_id=?',id)?.kind;
    if(!kind){kind=get('SELECT 1 AS found FROM sequence_audio WHERE project_id=?',id)?'local':'edge-cast-man';run('INSERT INTO sequence_default_engine VALUES (?,?) ON CONFLICT(project_id) DO NOTHING',id,kind);}
    return kind;
  }
  const usesEdge=id=>defaultEngine(id).startsWith('edge');
  /** The default voice: an Edge voice of the speaker's gender in the project's language, or the local voice. */
  function defaultVoice(id,loaded,identity){
    if(!loaded||!onlineVoicesEnabled()||!usesEdge(id))return localVoices[0];
    // Projects started since voices were told apart: everyone sounds different, and a story told by one of its characters is told in that voice.
    if(defaultEngine(id).startsWith('edge-cast')){
      const cast=castVoices(id,loaded),teller=identity===narrationVoiceKey&&storyteller(loaded.draft);
      const voice=cast.get(teller?teller.identity.id:identity);if(voice)return voice;
    }
    // A narrator the story does not describe is a man; projects with older recordings keep the woman they started with.
    const told=narratorOf(loaded.draft),man=defaultEngine(id)==='edge-cast-man'&&told.ageGroup!=='child'?'male':null;
    const gender=identity===narrationVoiceKey?told.gender??man:characterGender(loaded.draft.characters?.find(c=>c.identity?.id===identity||c.id===identity));
    return defaultEdgeVoice(loaded.config.language,gender)??localVoices[0];
  }
  /** One voice per character: the chosen one, else the next of their gender in cast order. Choosing a voice for one person never moves another's. */
  function castVoices(id,loaded){
    const chosen=new Map(all('SELECT identity,voice FROM sequence_voices WHERE project_id=?',id).map(r=>[r.identity,r.voice])),out=new Map(),taken=[];
    for(const c of loaded.draft.characters??[]){
      const key=c.identity?.id??c.id,gender=characterGender(c),older=/[5-9]0s|sixty|seventy|eighty|elder|\b[5-9]\d\b|\bold\b|lola|lolo|aunt|uncle|tita|tito/i.test([c.name,c.description,c.identity?.fields?.Age].join(' '));
      const own=distinctEdgeVoice(loaded.config.language,gender,taken,older),voice=chosen.get(key)??own;
      if(own)taken.push(own);
      if(voice)out.set(key,voice);
    }
    return out;
  }
  /** What the voice screen suggests: the storyteller's own voice for an "I" story, and a voice of their own for two people who share one. */
  function voiceAdvice(id,loaded,rows){
    const spoken=rows.filter(r=>r.identity),voiceOf=key=>spoken.find(r=>r.identity===key)?.voice,characters=loaded.draft.characters??[],label=v=>voiceOptions().find(o=>o.id===v)?.label??v;
    const teller=storyteller(loaded.draft),own=teller&&voiceOf(teller.identity.id),narrator=voiceOf(narrationVoiceKey);
    const seen=new Map(),shared=[],taken=characters.map(c=>voiceOf(c.identity?.id)).filter(Boolean);
    for(const c of characters){
      const key=c.identity?.id,voice=voiceOf(key);if(!voice)continue;
      if(!seen.has(voice)){seen.set(voice,c.name);continue;}
      const better=isEdgeVoice(voice)&&distinctEdgeVoice(loaded.config.language,edgeVoice(voice).gender,taken,true);
      if(better&&better!==voice){shared.push({name:c.name,with:seen.get(voice),sequenceId:spoken.find(r=>r.identity===key).seq.id,voice:better,label:label(better)});taken.push(better);}
    }
    return {teller:teller&&own&&narrator&&own!==narrator?{name:teller.name,voice:own,label:label(own),now:label(narrator)}:null,sharedVoices:shared};
  }
  function voiceFor(id,q,seq,identity,loaded){
    const overrides=new Map(all('SELECT scope,target,voice FROM sequence_voice_overrides WHERE project_id=?',id).map(r=>[r.scope+'\n'+r.target,r.voice]));
    for(const [scope,target] of overrideTargets(q,seq)){
      if(scope==='project'){
        const own=get('SELECT voice FROM sequence_voices WHERE project_id=? AND identity=?',id,identity)?.voice;
        if(own){const auto=identity===narrationVoiceKey&&get('SELECT voice FROM sequence_voices WHERE project_id=? AND identity=?',id,autoNarratorKey)?.voice===own;
          return {voice:own,from:auto?'automatic':identity===narrationVoiceKey?'narrator':'character'};}
      }
      const found=overrides.get(scope+'\n'+target);
      if(found)return {voice:found,from:scope};
    }
    return {voice:defaultVoice(id,loaded,identity),from:'default'};
  }
  const autoNarratorKey='@narrator-auto';
  /**
   * Once, when the story names its narrator and nobody has chosen a narrator voice or recorded anything yet, picks the best approved voice
   * and saves it as the narrator's, with a second row that remembers it was picked automatically (the label goes when the voice is changed).
   */
  function autoNarrator(id,loaded){
    if(!voices?.offered||get('SELECT 1 AS found FROM sequence_voices WHERE project_id=? AND identity=?',id,narrationVoiceKey))return;
    if(defaultEngine(id).startsWith('edge-cast')&&storyteller(loaded.draft))return;
    const narrator=narratorOf(loaded.draft);
    if(!narrator.gender&&!narrator.ageGroup)return;
    if(!loaded.shots.some(q=>q.sequences.some(s=>s.method==='audio'&&s.kind==='narration'))||get('SELECT 1 AS found FROM sequence_audio WHERE project_id=?',id))return;
    const cloned=voices.offered().map(v=>({id:'clone:'+v.id,gender:v.gender,ageGroup:v.ageGroup,updated:v.updated}));
    // When Edge voices are the project's default, they are the system voices considered; otherwise only the local ones are.
    const edgeFirst=onlineVoicesEnabled()&&usesEdge(id);
    const system=voiceOptions().filter(v=>(v.engine==='edge')===edgeFirst).map(v=>({id:v.id,gender:systemVoiceGender(v.id)})).filter(v=>v.gender);
    for(const voice of rankNarrators(narrator,{cloned,system})){
      try{checkChoice(loaded,voice,null);}catch{continue;}
      tx(()=>{for(const identity of [narrationVoiceKey,autoNarratorKey])run('INSERT INTO sequence_voices VALUES (?,?,?) ON CONFLICT(project_id,identity) DO NOTHING',id,identity,voice);});
      return;
    }
  }
  function audioRows(id,loaded,scope){
    autoNarrator(id,loaded);
    const {shots,config}=loaded;
    return shots.filter(q=>(!scope.sceneId||q.sceneId===scope.sceneId)&&(!scope.shotId||q.id===scope.shotId)).flatMap(q=>q.sequences.filter(s=>s.method==='audio'&&(!scope.sequenceId||s.id===scope.sequenceId)&&(!Array.isArray(scope.sequenceIds)||scope.sequenceIds.includes(s.id))).map(seq=>{
      const identity=seq.kind==='narration'?narrationVoiceKey:seq.kind==='dialogue'?seq.subjectId:null;
      const {voice,from:voiceFrom}=identity?voiceFor(id,q,seq,identity,loaded):{voice:localVoices[0],from:null};
      const route=localLanguageRoute(config.language),delivery=identity?deliveryOf(id,identity):defaultDelivery,settingsKey=audioKey(seq,config.language,voice,route,delivery);
      const spec=takeSpec(seq,config.language,voice,route,delivery);
      carryOver(id,seq,config.language,voice,settingsKey,spec,delivery);
      // Speech that was approved for these words stays the cue's recording when the voice, pace or pauses change.
      const words=identity?wordsKey(seq,config.language):null;
      const held=words?get(`SELECT h.key FROM sequence_audio_held h JOIN sequence_audio a ON a.project_id=h.project_id AND a.sequence_id=h.sequence_id AND a.key=h.key
        WHERE h.project_id=? AND h.sequence_id=? AND h.words=?`,id,seq.id,words):null;
      const key=held?.key??settingsKey;
      const saved=get('SELECT * FROM sequence_audio WHERE project_id=? AND sequence_id=? AND key=?',id,seq.id,key);
      const waiting=get('SELECT * FROM sequence_audio_pending WHERE project_id=? AND sequence_id=? AND key=?',id,seq.id,key);
      const slot=seq.end-seq.start,spoken=['narration','dialogue'].includes(seq.kind);
      const overlong=!!saved&&spoken&&saved.duration>slot+1/24;
      // Recordings from before this was tracked: what the cue plays today is what was approved.
      if(words&&saved&&!held)holdTake(id,seq.id,words,key);
      return {seq,shot:q,key,words,saved,voice,voiceFrom,identity,spec,waiting,slot,overlong,delivery};
    }));
  }
  function setVoice(id,body){
    const loaded=load(id);
    if(typeof body?.sequenceId!=='string'||!body.sequenceId)throw err(400,'Select a narration or dialogue sequence.');
    // Read every cue first, so recordings approved under the current settings are remembered before those settings change.
    const item=audioRows(id,loaded,{}).find(x=>x.identity&&x.seq.id===body.sequenceId);
    if(!item)throw err(400,'Choose a supported and available local voice.');
    checkChoice(loaded,body.voice,get('SELECT voice FROM sequence_voices WHERE project_id=? AND identity=?',id,item.identity)?.voice);
    if(lock.holder())throw err(409,'Wait for the active media job to finish before changing the voice.');
    run('INSERT INTO sequence_voices VALUES (?,?,?) ON CONFLICT(project_id,identity) DO UPDATE SET voice=excluded.voice',id,item.identity,body.voice);
    if(item.identity===narrationVoiceKey)run('DELETE FROM sequence_voices WHERE project_id=? AND identity=?',id,autoNarratorKey);
    invalidate(id);publish();return {voice:body.voice};
  }
  /** A voice for the whole video, a scene, a shot or one line. null removes it, so the line falls back to the next one. */
  function setVoiceOverride(id,body){
    const loaded=load(id),scope=body?.scope,voice=body?.voice;
    if(!['project','scene','shot','cue'].includes(scope))throw err(400,'Choose whether this voice is for the video, a scene, a shot or one line.');
    // Reading every line first records what each one plays today as approved, before its voice changes.
    const item=audioRows(id,loaded,{}).find(x=>x.identity&&x.seq.id===body.sequenceId);
    if(!item)throw err(400,'Select a narration or dialogue sequence.');
    const target=overrideTargets(item.shot,item.seq).find(([s])=>s===scope)[1];
    const current=get('SELECT voice FROM sequence_voice_overrides WHERE project_id=? AND scope=? AND target=?',id,scope,target)?.voice;
    if(voice!==null){
      if(typeof voice!=='string'||!voice)throw err(400,'Choose a voice.');
      checkChoice(loaded,voice,current);
    }
    if(lock.holder())throw err(409,'Wait for the active media job to finish before changing the voice.');
    if(voice===null)run('DELETE FROM sequence_voice_overrides WHERE project_id=? AND scope=? AND target=?',id,scope,target);
    else run('INSERT INTO sequence_voice_overrides VALUES (?,?,?,?) ON CONFLICT(project_id,scope,target) DO UPDATE SET voice=excluded.voice',id,scope,target,voice);
    invalidate(id);publish();return {scope,voice};
  }
  function checkChoice(loaded,voice,current){
    const clone=cloneVersionOf(voice),language=loaded.config.language;
    if(isEdgeVoice(voice)?!edgeFits(voice,language)||!voiceOptions().some(v=>v.id===voice):clone?!cloneLanguages[language]:language!=='English'||!voiceOptions().some(v=>v.id===voice))throw err(400,'Choose a supported and available local voice.');
    // A cloned voice can be newly chosen only in its approved version. The version a video already uses stays valid.
    if(clone&&voice!==current){
      if(!voices)throw err(409,'Narration in a cloned voice is not available here.');
      try{voices.forNarration(clone);}catch(e){throw err(e.status??409,e.message);}
    }
  }
  /** Older voice versions this video is pinned to for which a newer approved version exists. */
  function voiceUpgrades(id){
    if(!voices?.newerThan)return [];
    const used=all(`SELECT voice FROM sequence_voices WHERE project_id=? UNION SELECT voice FROM sequence_voice_overrides WHERE project_id=?`,id,id).map(r=>cloneVersionOf(r.voice)).filter(Boolean);
    return used.flatMap(from=>{
      const to=voices.newerThan(from);if(!to)return [];
      return [{from,to,name:voices.describe(from).name,fromSampleId:voices.describe(from).sampleId,toSampleId:voices.describe(to).sampleId}];
    });
  }
  /** Move this video from one version of a voice to the newer approved one. Only what future lines are made with changes. */
  function upgradeVoice(id,body){
    const loaded=load(id),offer=voiceUpgrades(id).find(o=>o.from===body?.from);
    if(!offer)throw err(409,'This video has no newer version of that voice to move to.');
    const before='clone:'+offer.from,after='clone:'+offer.to;
    const waiting=audioRows(id,loaded,{}).filter(x=>x.waiting&&x.voice===before).length;
    if(waiting)throw err(409,`${waiting} ${waiting===1?'line is':'lines are'} waiting for review in the current version. Approve or reject ${waiting===1?'it':'them'} first.`);
    if(lock.holder())throw err(409,'Wait for the active media job to finish before changing the voice.');
    store.tx(()=>{
      run('UPDATE sequence_voices SET voice=? WHERE project_id=? AND voice=?',after,id,before);
      run('UPDATE sequence_voice_overrides SET voice=? WHERE project_id=? AND voice=?',after,id,before);
    });
    invalidate(id);publish();return {voice:after};
  }
  /** The narrator's or character's own voice, whatever a scene, shot or line says instead. */
  function baseFacts(id,identity,loaded){
    const baseVoice=identity?(get('SELECT voice FROM sequence_voices WHERE project_id=? AND identity=?',id,identity)?.voice??defaultVoice(id,loaded,identity)):localVoices[0],version=cloneVersionOf(baseVoice);
    return {baseVoice,baseClone:version?voices?.describe(version)??{name:'Deleted voice',version:0,state:'missing',sampleId:null}:null};
  }
  function takeVoiceName(take){
    let meta;try{meta=JSON.parse(take.metadata);}catch{return null;}
    if(meta.source==='imported recording')return 'Uploaded recording';
    const voice=meta.spec?.voice,version=cloneVersionOf(voice);
    if(version)return meta.provenance?.voiceName??voices?.describe(version)?.name??'Cloned voice';
    return voiceOptions().find(v=>v.id===voice)?.label??meta.source??null;
  }
  function voiceFacts(voice,saved){
    const version=cloneVersionOf(voice);
    const made=saved?cloneVersionOf(spokenBy(saved.metadata)):null;
    const spoken=saved?spokenBy(saved.metadata):null;
    return {voiceName:saved?takeVoiceName(saved):null,otherVoice:!!spoken&&spoken!==voice,consentRevoked:!!made&&voices?.describe(made)?.state==='revoked',
      clone:version?voices?.describe(version)??{name:'Deleted voice',version:0,state:'missing',sampleId:null}:null};
  }
  /** The voice that generated a take. An uploaded recording was made by no voice here, whatever was selected when it arrived. */
  const spokenBy=metadata=>{try{const meta=JSON.parse(metadata);return meta.source==='imported recording'?null:meta.spec?.voice??null;}catch{return null;}};
  return {audioPlan,setProfile,setDirection,setDelivery,audition,voiceAdvice,audioRows,setVoice,setVoiceOverride,voiceUpgrades,upgradeVoice,baseFacts,takeVoiceName,voiceFacts,
    spokenBy};
}
