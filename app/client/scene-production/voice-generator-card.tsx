import {useEffect,useState} from 'react';
import {Mic} from 'lucide-react';
import type {Production} from './use-production.ts';
import {media,shotLabel} from './production-types.ts';
import {NarratorVoiceCard} from './narrator-voice-card.tsx';
import {OnlineVoicesSwitch} from './online-voices-switch.tsx';
import {VoicePicker,engineName} from './voice-picker.tsx';

type Scope='all'|'scene'|'shot'|'line';

/** Sequence audio generates pending takes; scope and voice changes remain explicit. */
export function VoiceGeneratorCard({production}:{production:Production}){
  const {sheet,scene,shot,busy,act,setAsking}=production;
  const [mode,setMode]=useState<Scope>(shot?'shot':scene&&scene!=='auto'?'scene':'all');
  const [sceneChoice,setSceneChoice]=useState(''),[shotChoice,setShotChoice]=useState(''),[cueChoice,setCueChoice]=useState(''),[voiceChoice,setVoiceChoice]=useState('');
  useEffect(()=>{setMode(shot?'shot':scene&&scene!=='auto'?'scene':'all');setSceneChoice('');setShotChoice('');setCueChoice('');setVoiceChoice('');},[scene,shot]);
  if(!sheet)return null;
  const scenes=[...new Map(sheet.shots.map(item=>[item.sceneId,item.sceneTitle])).entries()];
  const sceneId=scenes.some(([id])=>id===sceneChoice)?sceneChoice:scenes.some(([id])=>id===scene)?scene:scenes[0]?.[0]??'';
  const shots=sheet.shots.filter(item=>item.sceneId===sceneId);
  const shotId=shots.some(item=>item.id===shotChoice)?shotChoice:shots.some(item=>item.id===shot)?shot:shots[0]?.id??'';
  const speech=sheet.audio.filter(cue=>cue.kind==='narration'||cue.kind==='dialogue');
  const inShot=speech.filter(cue=>cue.shotId===shotId);
  const cue=inShot.find(item=>item.id===cueChoice)??inShot.find(item=>!item.hasAudio&&!item.pending)??inShot[0];
  const target=mode==='all'?speech:mode==='scene'?speech.filter(item=>sheet.shots.some(q=>q.id===item.shotId&&q.sceneId===sceneId)):
    mode==='shot'?inShot:cue?[cue]:[];
  const pending=target.filter(item=>item.pending),missing=target.filter(item=>!item.hasAudio&&!item.pending);
  const words=(id:string)=>sheet.shots.flatMap(item=>item.sequences).find(item=>item.id===id)?.description?.trim()??'';
  const unavailable=(item:typeof speech[number])=>item.consentRevoked||['revoked','missing','unfinished'].includes(item.clone?.state??'');
  const blocked=missing.filter(item=>!words(item.id)||!item.engine||unavailable(item));
  const options=sheet.voiceOptions??[];
  const anchor=mode==='all'?null:mode==='scene'?target[0]:mode==='shot'?inShot[0]:cue;
  const assignment=mode==='scene'?'scene':mode==='shot'?'shot':'cue';
  const saveVoice=()=>{if(anchor&&voiceChoice)void act('Assigning voice','/voice-override',{sequenceId:anchor.id,scope:assignment,voice:voiceChoice}).then(()=>setVoiceChoice(''));};
  const generate=(kind?:'narration'|'dialogue')=>{
    if(!missing.length||blocked.length)return;
    const scope=mode==='scene'?{sceneId}:mode==='shot'?{shotId}:mode==='line'?{sequenceId:cue!.id}:{};
    void act(kind==='narration'?'Generating narration':kind==='dialogue'?'Generating dialogs':'Generating voice takes','/audio',{...scope,speechOnly:true,...(kind?{kind}:{})});
  };
  const missingOf=(kind:string)=>missing.filter(item=>item.kind===kind).length;
  // Lines that already have a recording or a take waiting: speaking them again offers a new take, and the recording in the video keeps playing until it is approved.
  const again=target.filter(item=>item.hasAudio||item.pending);
  const againOf=(kind:string)=>again.filter(item=>item.kind===kind).length;
  const regenerate=(kind?:'narration'|'dialogue')=>{
    const count=kind?againOf(kind):again.length;if(!count)return;
    const scope=mode==='scene'?{sceneId}:mode==='shot'?{shotId}:mode==='line'?{sequenceId:cue!.id}:{};
    const waiting=again.filter(item=>item.pending&&(!kind||item.kind===kind)).length;
    const what=kind==='narration'?'narration':kind==='dialogue'?'dialogs':'voice takes';
    setAsking({title:`Regenerate ${count} ${what}?`,confirm:'Regenerate',
      lines:['Each line is spoken again with its assigned voice, and the new take waits for your review.',...(waiting?[`${waiting} ${waiting===1?'line is':'lines are'} already waiting for review. The new takes replace them there; the earlier ones stay in each line’s history.`]:[]),'Recordings already in the video keep playing until you approve the new takes.'],
      run:()=>void act('Regenerating '+what,'/audio',{...scope,speechOnly:true,regenerate:true,includeWaiting:true,...(kind?{kind}:{})})});
  };
  const characters=(sheet.audioPlan?.profiles??[]).filter(profile=>profile.role==='Character').flatMap(profile=>{
    const line=sheet.audio.find(item=>item.kind==='dialogue'&&sheet.audioPlan!.scenes.some(sc=>sc.shots.some(sh=>sh.cues.some(c=>c.id===item.id&&c.identity===profile.identity))));
    return line?[{profile,line}]:[];
  });
  const narrationLine=sheet.audio.find(item=>item.kind==='narration');
  const toMake=speech.filter(item=>!item.hasAudio&&!item.pending).length,toReview=speech.filter(item=>item.pending).length;
  // Choosing a voice does not change what is already recorded.
  const earlier=speech.filter(item=>item.otherVoice&&!item.pending);
  const recordEarlier=()=>setAsking({title:`Record ${earlier.length} ${earlier.length===1?'line':'lines'} again?`,confirm:'Record again',lines:['Each line is spoken again in the voice chosen now, and waits for your review.','The recordings in the video keep playing until you approve the new ones.'],run:()=>void act('Recording in the chosen voice','/audio',{speechOnly:true,regenerate:true,otherVoice:true})});
  const status=!speech.length?'No lines planned':[toMake&&`${toMake} missing`,toReview&&`${toReview} to review`,earlier.length&&`${earlier.length} in an earlier voice`].filter(Boolean).join(' · ')||'All recorded';
  return <details className="audio-group voice-generator-card" aria-label="Voice Generator">
    <summary><i className="audio-group-icon" aria-hidden="true"><Mic size={17}/></i><strong>Voice Generator</strong><span>{status}</span></summary>
    <p className="muted">Generate narration and dialogue with each line’s assigned voice. Every new take waits for your review.</p>
    <OnlineVoicesSwitch production={production}/>
    <NarratorVoiceCard production={production}/>
    {!speech.length?<p className="muted">No narration or dialogue is planned. Add speech to the shot plan first.</p>:<>
      <div className="voice-generator-targets"><label>Generate for<select value={mode} disabled={busy} onChange={event=>{setMode(event.target.value as Scope);setVoiceChoice('');}}>
        <option value="all">All scenes</option><option value="scene">One scene</option><option value="shot">One shot</option><option value="line">One line</option>
      </select></label>
        {mode!=='all'&&<label>Scene<select value={sceneId} disabled={busy} onChange={event=>{setSceneChoice(event.target.value);setShotChoice('');setCueChoice('');setVoiceChoice('');}}>
          {scenes.map(([id,name])=><option value={id} key={id}>{name}</option>)}</select></label>}
        {(mode==='shot'||mode==='line')&&<label>Shot<select value={shotId} disabled={busy} onChange={event=>{setShotChoice(event.target.value);setCueChoice('');setVoiceChoice('');}}>
          {shots.map((item,index)=><option value={item.id} key={item.id}>Shot {index+1} · {item.title}</option>)}</select></label>}
        {mode==='line'&&inShot.length>0&&<label>Line to speak<select value={cue?.id??''} disabled={busy} onChange={event=>setCueChoice(event.target.value)}>
          {inShot.map(item=><option key={item.id} value={item.id}>{item.kind==='narration'?'Narration':'Dialogue'} · {item.title}</option>)}</select></label>}
      </div>
      {mode!=='all'&&anchor&&<div className="voice-generator-assign"><VoicePicker label={'Voice for '+(mode==='scene'?'this scene':mode==='shot'?'this shot':'this line')} value={voiceChoice} options={options} keep="Keep assigned voices" disabled={busy} onChange={setVoiceChoice}/><button type="button" disabled={busy||!voiceChoice} onClick={saveVoice}>Use selected voice</button></div>}
      {(narrationLine||characters.length>0)&&<section className="voice-cards" aria-label="Character voices"><div className="voice-cards-head"><h4>Narrator and character voices</h4><small className="muted">Pick the engine, then the voice. The narrator’s pace and pauses are set above.</small></div>
        {earlier.length>0&&<div className="message" role="status"><p>{earlier.length} {earlier.length===1?'recording still plays':'recordings still play'} an earlier voice ({[...new Set(earlier.map(item=>item.voiceName))].join(', ')}){earlier.length<=3?': '+earlier.map(item=>shotLabel(sheet,item.shotId)).join(', '):''}. Record {earlier.length===1?'it':'them'} again to hear the {earlier.length===1?'voice':'voices'} set below.</p>
          <button type="button" className="primary" disabled={busy} onClick={recordEarlier}>Record {earlier.length} again</button></div>}
        {[...(narrationLine?[{profile:{identity:'@narrator',name:'Narrator'},line:narrationLine}]:[]),...characters].map(({profile,line})=>{const current=options.find(option=>option.id===line.baseVoice);
          return <div className="voice-card" key={profile.identity}>
            <span className="voice-card-avatar" style={{'--hue':[...profile.name].reduce((n,c)=>(n*31+c.charCodeAt(0))%360,7)} as React.CSSProperties} aria-hidden="true">{profile.name.trim().charAt(0).toUpperCase()}</span>
            <div className="voice-card-body">
              <div className="voice-card-top"><strong>{profile.name}</strong>
                {current?.gender&&<span className="voice-chip">{current.gender==='female'?'Female':'Male'}</span>}
                {current?.engine==='edge'&&<span className="voice-chip online">Online</span>}</div>
              <VoicePicker compact label={profile.name} value={line.baseVoice} options={options} fallback={{id:line.baseVoice,label:line.baseClone?.name??line.baseVoice,engine:line.engine??undefined}} disabled={busy}
                onChange={voice=>{if(voice&&voice!==line.baseVoice)void act('Saving character voice','/voice',{sequenceId:line.id,voice});}}/></div></div>;})}</section>}
      <small className="muted">VoxCPM2 and VoiceStudio appear through approved cloned voice profiles. Set them up in Settings → Production and approve a voice in Audio Production first. VoiceStudio requires its pinned model to be active. Choosing a voice never changes an assignment until you save it.</small>
      {target.length?<div className="voice-generator-line"><strong>{target.length} speech {target.length===1?'line':'lines'} · {missing.length} missing · {pending.length} pending review</strong>
        {mode==='line'&&cue&&<p className="audio-words">“{words(cue.id)||cue.title}”</p>}
        <div className="voice-generator-cues">{target.map(item=><div className="voice-generator-cue" key={item.id}><span><strong>{shotLabel(sheet,item.shotId)} · {item.title}</strong><small>{item.clone?.name??options.find(option=>option.id===item.voice)?.label??item.voice} · {engineName(item.engine)} · {item.pending?'Pending review':item.otherVoice?`Recording in use is ${item.voiceName}`:item.hasAudio?'Recording in use':unavailable(item)?'Voice unavailable':!item.engine?'Engine unavailable':'Missing take'}</small></span></div>)}</div>
        {blocked.length>0&&<p className="muted" role="status">{blocked.length} missing {blocked.length===1?'line needs':'lines need'} an available voice engine or approved script. Set the voice above or review the cue below; no engine will be substituted.</p>}
        <div className="audio-cue-actions">
          <button type="button" disabled={busy||!missingOf('narration')||!!blocked.length} onClick={()=>generate('narration')}>Generate narration ({missingOf('narration')})</button>
          <button type="button" disabled={busy||!missingOf('dialogue')||!!blocked.length} onClick={()=>generate('dialogue')}>Generate dialogs ({missingOf('dialogue')})</button>
          <button type="button" className="primary" disabled={busy||!missing.length||!!blocked.length} onClick={()=>generate()}>Generate {missing.length} missing voice {missing.length===1?'take':'takes'}</button>
        </div>
        <div className="audio-cue-actions">
          <button type="button" disabled={busy||!againOf('narration')} onClick={()=>regenerate('narration')}>Regenerate narration ({againOf('narration')})</button>
          <button type="button" disabled={busy||!againOf('dialogue')} onClick={()=>regenerate('dialogue')}>Regenerate dialogs ({againOf('dialogue')})</button>
          <button type="button" disabled={busy||!again.length} onClick={()=>regenerate()}>Regenerate all {again.length} {again.length===1?'take':'takes'}</button>
        </div>
        <small className="muted">Generate makes only missing lines. Regenerate speaks lines again, including those waiting for review; earlier recordings are kept. Change script wording in Creative Studio; review each new take before it plays.</small>
      </div>:<p className="muted">No narration or dialogue lines are planned for this selection.</p>}
    </>}
  </details>;
}
