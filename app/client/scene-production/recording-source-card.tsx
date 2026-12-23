import {useEffect,useMemo,useRef,useState} from 'react';
import {Upload,Play,Wand2,Mic} from 'lucide-react';
import {request,uploadAudioSource} from '../api.ts';
import {InstallRecognitionModel} from '../audio-recognition-models.tsx';
import {media} from './production-types.ts';
import {boundaryKind,snapToSilence,suggestWindows,windowState,MIN_WINDOW,type AudioSource,type CueSpan} from '../../shared/source-windows.ts';
import {clock} from '../../shared/audio-prompt.ts';
import {alignScript,wordsOf} from '../../shared/word-align.ts';
import type {Production} from './use-production.ts';

type Draft={start:number;end:number;confirmed:boolean};
type LibraryClip={id:string;name:string;mime:string;kind:string;status:string;role:string;duration:number};
type Speech={engine:{found:boolean;hint:string|null};model:{name:string;file:string;source:string;bytes:number;licence:string;installed:boolean;usesOwnFile:boolean};download:{state:string;done:number;total:number;detail:string|null};languages:string[];ready:boolean};
const mib=(bytes:number)=>Math.round(bytes/1048576)+' MiB';
const round=(value:number)=>Math.round(value*1000)/1000;
const stateText={verified:'Cuts fall in silence',confirmed:'You confirmed this cut','needs-check':'Cuts through speech: listen, then confirm'} as const;

function Waveform({source,drafts,names}:{source:AudioSource;drafts:Record<string,Draft>;names:Record<string,string>}){
  const analysis=source.analysis;
  if(!analysis)return null;
  const width=1200,height=64,x=(seconds:number)=>seconds/source.duration*width,peaks=analysis.peaks;
  return <svg className="source-wave" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label={`Waveform of ${source.name} with silences and cue windows`}>
    {analysis.silences.map((s,i)=><rect key={'s'+i} className="wave-silence" x={x(s.start)} y={0} width={Math.max(1,x(s.end)-x(s.start))} height={height}/>)}
    {peaks.map((peak,i)=>{const h=Math.max(1,peak*height*.9);return <rect key={i} className="wave-peak" x={i*width/peaks.length} y={(height-h)/2} width={Math.max(.8,width/peaks.length-.4)} height={h}/>;})}
    {Object.entries(drafts).map(([id,d])=><g key={id}><rect className="wave-window" x={x(d.start)} y={0} width={Math.max(1,x(d.end)-x(d.start))} height={height}><title>{names[id]}</title></rect></g>)}
  </svg>;
}

function Source({production,source,cues,speech}:{production:Production;source:AudioSource;cues:(CueSpan&{speaker:string|null;text:string;sceneId:string})[];speech:Speech|null}){
  const {busy,act,project,setError,setStatus,reload}=production;
  const analysis=source.analysis,audio=useRef<HTMLAudioElement>(null),stop=useRef<(()=>void)|null>(null);
  const [correction,setCorrection]=useState(''),[reviewed,setReviewed]=useState(false),[savingCorrection,setSavingCorrection]=useState(false);
  useEffect(()=>{setCorrection((source.heard?.correctedWords??source.heard?.words??[]).map(word=>word.text).join(' '));setReviewed(false);},[source.heard?.created,source.heard?.correctionCreated]);
  const initial=useMemo(()=>Object.fromEntries(source.windows.map(w=>[w.sequenceId,{start:w.start,end:w.end,confirmed:w.confirmed}])) as Record<string,Draft>,[source.windows]);
  const [drafts,setDrafts]=useState<Record<string,Draft>>(initial);
  useEffect(()=>setDrafts(initial),[initial]);
  const mine=cues.filter(cue=>!source.sceneIds.length||source.sceneIds.includes(cue.sceneId));
  const names=Object.fromEntries(mine.map(cue=>[cue.id,'Cue '+String(cue.number).padStart(2,'0')]));
  const dirty=JSON.stringify(drafts)!==JSON.stringify(initial);
  const silences=analysis?.silences??[];
  const set=(id:string,patch:Partial<Draft>)=>setDrafts(current=>({...current,[id]:{...current[id]!,...patch,...('start' in patch||'end' in patch?{confirmed:false}:{})}}));
  function play(from:number,to:number){
    const element=audio.current;if(!element)return;
    stop.current?.();
    element.currentTime=from;
    const check=()=>{if(element.currentTime>=to){element.pause();stop.current?.();}};
    stop.current=()=>{element.removeEventListener('timeupdate',check);stop.current=null;};
    element.addEventListener('timeupdate',check);void element.play();
  }
  const suggest=()=>{
    const rows=suggestWindows(mine,source.fileStart,silences,source.duration);
    setDrafts(Object.fromEntries(rows.map(row=>[row.sequenceId,{start:row.start,end:row.end,confirmed:false}])));
    setStatus('Suggested windows follow the plan and snap to nearby silences. Listen to each one before using it.');
  };
  const windows=Object.entries(drafts).map(([sequenceId,d])=>({sequenceId,...d}));
  const matchingWords=source.heard?.correctedWords??source.heard?.words??[];
  let matching:ReturnType<typeof alignScript>|null=null;
  if(source.heard){try{matching=alignScript(mine.map(cue=>({id:cue.id,text:cue.text})),matchingWords);}catch{/* Large recordings remain playable; matching can be retried in smaller scene scopes. */}}
  const scriptTokens=mine.flatMap(cue=>wordsOf(cue.text));
  const missingWords=matching?.pairs.flatMap((pair,index)=>pair?[]:[scriptTokens[index]??'']).filter(Boolean)??[];
  const spellingDifferences=matching?.pairs.flatMap((pair,index)=>pair&&!pair.exact?[{expected:scriptTokens[index]??'',heard:matchingWords[pair.heard]?.text??''}]:[])??[];
  const plannedSpan=mine.length?Math.max(0,Math.max(...mine.map(cue=>cue.end))-source.fileStart):0;
  const extraDuration=Math.max(0,source.duration-plannedSpan);
  const save=()=>act('Saving windows','/source-windows',{sourceId:source.id,windows});
  const ready=mine.filter(cue=>{const w=source.windows.find(x=>x.sequenceId===cue.id);return w&&windowState(w,silences,source.duration)!=='needs-check';});
  const [picked,setPicked]=useState<string[]>([]);
  const usable=picked.filter(id=>ready.some(cue=>cue.id===id));
  async function remove(){
    setError('');
    try{await request('/projects/'+project.id+'/audio-sources/'+source.id,undefined,'DELETE');await reload();production.refresh();setStatus('Recording removed.');}
    catch(e){setError(e instanceof Error?e.message:'Could not remove the recording.');}
  }
  async function again(){try{await request('/projects/'+project.id+'/audio-sources/'+source.id+'/analyse',{});await reload();}catch(e){setError(e instanceof Error?e.message:'Could not analyse.');}}
  return <section className="recording-source" aria-label={'Recording '+source.name}>
    <div className="audio-cue-head"><strong>{source.name}</strong>{source.libraryId&&<span className="vi-pill">From Audio Production</span>}<span className={'vi-pill '+(source.status==='ready'?'approved':source.status==='failed'?'locked':'')}>{source.status==='ready'?'Analysed':source.status==='failed'?'Not analysed':'Analysing…'}</span></div>
    <small className="muted">{clock(source.duration)} · {source.scope==='project'?'Entire project':`${source.sceneIds.length} scene${source.sceneIds.length===1?'':'s'}`} · {source.mime==='audio/wav'?'WAV':'MP3'}{source.sampleRate?` · ${Math.round(source.sampleRate/1000*10)/10} kHz`:''} · the original is never changed</small>
    {source.status==='analysing'&&<progress aria-label="Analysing recording"/>}
    {source.status==='failed'&&<p role="alert" className="error">{source.detail??'The recording could not be analysed.'} <button type="button" onClick={()=>void again()}>Analyse again</button></p>}
    {analysis&&<><p className="muted">{analysis.silences.length} silences found · average {analysis.meanDb?.toFixed(1)??'—'} dB · peak {analysis.peakDb?.toFixed(1)??'—'} dB</p>
      {analysis.clipping&&<p role="alert" className="warn-text">The recording reaches full scale and may be clipped. Ask the audio tool for a quieter export.</p>}
      <Waveform source={source} drafts={drafts} names={names}/>
      <section className="source-analysis-report" aria-label="Audio analysis report">
        <div className="audio-cue-head"><strong>Audio Analysis Report</strong><span className="muted">Measured recording</span></div>
        <div className="source-analysis-stats"><div><small>Planned cue span</small><strong>{clock(plannedSpan)}</strong></div><div><small>Recorded</small><strong>{clock(source.duration)}</strong></div><div><small>Beyond span</small><strong className={extraDuration>0.05?'warn-text':''}>{clock(extraDuration)}</strong></div></div>
        <dl className="source-analysis-checks"><div><dt>Script matching</dt><dd>{matching?missingWords.length||spellingDifferences.length||matching.extraWords?'Review recording':'Compared': 'Not run'}</dd></div><div><dt>Clipping</dt><dd>{analysis.clipping?'Detected':'None detected'}</dd></div><div><dt>Silence analysis</dt><dd>{analysis.silences.length} intervals · {analysis.silenceSeconds.toFixed(2)}s total</dd></div><div><dt>Duration comparison</dt><dd>{extraDuration>0.05?'Recording extends beyond cue span':'Within cue span'}</dd></div></dl>
      </section>
      {source.heard&&matching&&<section className="script-matching-review" aria-label="Script matching review">
        <div className="audio-cue-head"><strong>Script Matching Review</strong><span className="muted">Original recognition evidence</span></div>
        <p className="muted">Approved script</p><blockquote>{mine.map(cue=>cue.text).join(' ')}</blockquote>
        <p className="muted">Original recognized speech</p><blockquote>{source.heard.words.map(word=>word.text).join(' ')}</blockquote>
        {source.heard.correctedWords&&<><p className="muted">Listener-reviewed text correction · original timestamps retained</p><blockquote>{source.heard.correctedWords.map(word=>word.text).join(' ')}</blockquote></>}
        {(missingWords.length>0||spellingDifferences.length>0||matching.extraWords>0)?<p className="warn-text" role="status">Potential discrepancy: {missingWords.length>0?`possibly missing ${[...new Set(missingWords)].map(word=>'“'+word+'”').join(', ')}`:''}{missingWords.length&&spellingDifferences.length?'; ':''}{spellingDifferences.length>0?`${spellingDifferences.length} possible recognition spelling ${spellingDifferences.length===1?'difference':'differences'}`:''}{(missingWords.length||spellingDifferences.length)&&matching.extraWords?'; ':''}{matching.extraWords?`${matching.extraWords} possible extra ${matching.extraWords===1?'word':'words'}`:''}.</p>:<p className="approved">No script discrepancy detected.</p>}
        {spellingDifferences.length>0&&<ul>{spellingDifferences.slice(0,8).map((item,index)=><li key={index}>Script: {item.expected} · recognition: {item.heard}</li>)}</ul>}
        <label>Manual transcript correction<textarea value={correction} onChange={event=>{setCorrection(event.target.value);setReviewed(false);}} rows={3}/></label>
        <label className="audio-enabled"><input type="checkbox" checked={reviewed} onChange={event=>setReviewed(event.target.checked)}/> I listened to the recording and verified this correction</label>
        <button type="button" disabled={!reviewed||savingCorrection||correction.trim()===source.heard.correctedWords?.map(word=>word.text).join(' ')} onClick={()=>void (async()=>{setSavingCorrection(true);try{const result=await request<typeof source.heard>('/projects/'+project.id+'/audio-sources/'+source.id+'/transcript-corrections',{text:correction,transcriptHash:source.heard!.transcriptHash,confirmReviewed:true});await reload();setStatus('Reviewed text correction saved. The original recognition words and timestamps remain preserved.');setCorrection((result?.correctedWords??[]).map(word=>word.text).join(' '));setReviewed(false);}catch(error){setError(error instanceof Error?error.message:'Could not save the reviewed correction.');}finally{setSavingCorrection(false);}})()}>Save reviewed correction</button>
        <small className="muted">A correction must keep the recognized word count. It changes text for script comparison only; the original transcript, word order and timestamps are retained. The approved script is unchanged.</small>
      </section>}
      <audio ref={audio} controls preload="metadata" src={media(source.id)} aria-label={'Recording '+source.name}/>
      <div className="audio-cue-actions"><button type="button" onClick={suggest} disabled={busy}><Wand2 size={15} aria-hidden="true"/> Suggest windows from the plan</button>
        <button type="button" disabled={busy||!speech?.ready} title={speech?.ready?undefined:'Set up speech recognition first'} onClick={()=>void act('Aligning the recording to the script','/source-align',{sourceId:source.id})}><Mic size={15} aria-hidden="true"/> Align to the script by listening</button>
        <button type="button" className="primary" onClick={()=>void save()} disabled={busy||!dirty||!windows.length}>Save windows</button></div>
      <div className="source-windows" role="table" aria-label="Cue windows">
        {mine.map(cue=>{const d=drafts[cue.id],state=d?windowState({sequenceId:cue.id,...d},silences,source.duration):null,saved=source.windows.find(w=>w.sequenceId===cue.id);
          return <div key={cue.id} role="row" className="source-window" data-state={state??'none'}>
            <div className="source-window-head"><strong>Cue {String(cue.number).padStart(2,'0')}{cue.speaker?` · ${cue.speaker}`:''}</strong><small className="muted">{cue.text.length>70?cue.text.slice(0,70)+'…':cue.text}</small></div>
            {d?<div className="source-window-edit">
              <label>Start<input type="number" step="0.05" min={0} max={source.duration} value={d.start} aria-label={`Cue ${cue.number} window start`} onChange={event=>set(cue.id,{start:round(Number(event.target.value))})}/></label>
              <label>End<input type="number" step="0.05" min={0} max={source.duration} value={d.end} aria-label={`Cue ${cue.number} window end`} onChange={event=>set(cue.id,{end:round(Number(event.target.value))})}/></label>
              <button type="button" aria-label={`Play cue ${cue.number} window`} onClick={()=>play(d.start,d.end)}><Play size={14} aria-hidden="true"/></button>
              <button type="button" onClick={()=>{const a=snapToSilence(d.start,silences)??d.start,b=snapToSilence(d.end,silences)??d.end;if(b-a>=MIN_WINDOW)set(cue.id,{start:a,end:b});}}>Snap to silence</button>
              <small className={state==='needs-check'?'warn-text':'muted'}>{stateText[state!]} ({boundaryKind(d.start,silences,source.duration)==='speech'?'start in speech':'start clear'}, {boundaryKind(d.end,silences,source.duration)==='speech'?'end in speech':'end clear'})</small>
              {state!=='verified'&&<label className="audio-enabled"><input type="checkbox" checked={d.confirmed} onChange={event=>setDrafts(current=>({...current,[cue.id]:{...current[cue.id]!,confirmed:event.target.checked}}))}/> I listened and the words are complete</label>}
              {saved?.method==='auto'&&<small className="muted">Placed by listening{saved.confidence!=null?` · ${Math.round(saved.confidence*100)}% of the words matched`:''}</small>}
              {saved?.applied&&<span className="vi-pill approved">In use</span>}
            </div>:<small className="muted">No window yet.</small>}
          </div>;})}
      </div>
      <fieldset className="caption-modes"><legend>Create takes from saved windows</legend>
        {ready.length===0?<small className="muted">Save windows that fall in silence, or confirm the ones that do not.</small>:ready.map(cue=><label key={cue.id} className="audio-enabled"><input type="checkbox" checked={picked.includes(cue.id)} onChange={event=>setPicked(event.target.checked?[...picked,cue.id]:picked.filter(id=>id!==cue.id))}/> Cue {String(cue.number).padStart(2,'0')}</label>)}
        <div className="audio-cue-actions"><button type="button" className="primary" disabled={busy||dirty||!usable.length} onClick={()=>void act('Cutting recording windows','/source-apply',{sourceId:source.id,sequenceIds:usable}).then(()=>setPicked([]))}>Create takes ({usable.length})</button>
          <button type="button" disabled={busy||!usable.length} onClick={()=>void act('Stopping use of the recording','/source-clear',{sequenceIds:usable})}>Stop using for these cues</button></div>
        <small className="muted">New takes wait for your approval wherever a cue already has an approved recording. Nothing is replaced silently.</small>
      </fieldset></>}
    <div className="audio-cue-actions"><button type="button" onClick={()=>void remove()} disabled={busy}>Remove recording</button></div>
  </section>;
}

/** One uploaded recording for the whole project or chosen scenes. Cues use windows of it; the file itself is never edited. */
export function RecordingSourceCard({production}:{production:Production}){
  const {sheet,project,reload,refresh,setStatus,setError,busy}=production;
  const plan=sheet?.audioPlan,sources=sheet?.sources??[];
  const [file,setFile]=useState<File|null>(null),[scope,setScope]=useState<'project'|'scenes'>('project'),[chosen,setChosen]=useState<string[]>([]);
  const [progress,setProgress]=useState<{done:number;total:number}|null>(null),xhr=useRef<XMLHttpRequest|null>(null);
  const analysing=sources.some(source=>source.status==='analysing');
  const [speech,setSpeech]=useState<Speech|null>(null);
  const [library,setLibrary]=useState<LibraryClip[]>([]),[libraryId,setLibraryId]=useState('');
  useEffect(()=>{request<LibraryClip[]>('/audio-production/library').then(items=>setLibrary(items.filter(item=>item.kind==='audio'&&item.status==='ready'&&['audio/wav','audio/mpeg'].includes(item.mime)&&item.role!=='sample').sort((a,b)=>Number(b.role==='generated')-Number(a.role==='generated')))).catch(()=>setLibrary([]));},[sources.length]);
  async function useLibrary(){
    if(!libraryId)return;
    setError('');
    try{await request('/projects/'+project.id+'/audio-sources/from-library',{libraryId,scope,scenes:scope==='scenes'?chosen:[]});setLibraryId('');await reload();refresh();setStatus('Recording added from Audio Production. Analysing it now.');}
    catch(e){setError(e instanceof Error?e.message:'Could not use that recording.');}
  }
  const loadSpeech=()=>request<Speech>('/speech-recognition').then(setSpeech).catch(()=>setSpeech(null));
  useEffect(()=>{void loadSpeech();},[sources.length]);
  const downloading=speech?.download.state==='downloading';
  useEffect(()=>{if(!downloading)return;const timer=setInterval(()=>void loadSpeech(),1000);return()=>clearInterval(timer);},[downloading]);
  useEffect(()=>{if(!analysing)return;const timer=setInterval(()=>void reload().catch(()=>{}),1000);return()=>clearInterval(timer);},[analysing]);
  if(!plan||!plan.count)return null;
  const cues=plan.scenes.flatMap(scene=>scene.shots.flatMap(shot=>shot.cues.map(cue=>({id:cue.id,number:cue.number,start:cue.start,end:cue.end,continuesFromPrevious:cue.continuesFromPrevious,continuesNext:cue.continuesNext,speaker:cue.speaker,text:cue.text,sceneId:scene.id}))));
  async function upload(){
    if(!file)return;
    setError('');setProgress({done:0,total:file.size});
    try{
      await uploadAudioSource(project.id,file,scope,scope==='scenes'?chosen:[],(done,total)=>setProgress({done,total}),request=>{xhr.current=request;});
      setFile(null);await reload();refresh();setStatus('Recording uploaded. Analysing it now.');
    }catch(e){setError(e instanceof Error?e.message:'Could not upload the recording.');}
    finally{setProgress(null);xhr.current=null;}
  }
  return <details className="audio-group recording-sources"><summary><i className="audio-group-icon" aria-hidden="true"><Upload size={17}/></i><strong>Upload a whole recording</strong><span>{sources.length?`${sources.length} uploaded`:'WAV or MP3'}</span></summary>
    <div className="form">
      <label>Recording<input type="file" accept=".wav,.mp3,audio/wav,audio/mpeg" aria-label="Choose a recording" disabled={busy||!!progress} onChange={event=>setFile(event.target.files?.[0]??null)}/></label>
      <fieldset className="caption-modes"><legend>It covers</legend>
        <label className="audio-enabled"><input type="radio" name="source-scope" checked={scope==='project'} onChange={()=>setScope('project')}/> Entire project (starts at 00:00.000)</label>
        <label className="audio-enabled"><input type="radio" name="source-scope" checked={scope==='scenes'} onChange={()=>setScope('scenes')}/> Chosen scenes (starts where the first chosen scene starts)</label>
        {scope==='scenes'&&plan.scenes.map(scene=><label key={scene.id} className="audio-enabled"><input type="checkbox" checked={chosen.includes(scene.id)} onChange={event=>setChosen(event.target.checked?[...chosen,scene.id]:chosen.filter(id=>id!==scene.id))}/> {scene.title}</label>)}
      </fieldset>
      <div className="audio-cue-actions"><button type="button" className="primary" disabled={!file||!!progress||busy||(scope==='scenes'&&!chosen.length)} onClick={()=>void upload()}><Upload size={15} aria-hidden="true"/> Upload recording</button>
        {progress&&<button type="button" onClick={()=>xhr.current?.abort()}>Cancel upload</button>}</div>
      {progress&&<progress aria-label="Upload progress" value={progress.done} max={progress.total}/>}
      {library.length>0&&<div className="audio-cue-actions"><label>Or use audio from Audio Production
        <select aria-label="Audio Production recording" value={libraryId} disabled={busy||!!progress} onChange={event=>setLibraryId(event.target.value)}><option value="">Choose a recording</option>
          {library.map(item=><option key={item.id} value={item.id}>{item.name} ({clock(item.duration)})</option>)}</select></label>
        <button type="button" disabled={!libraryId||busy||!!progress||(scope==='scenes'&&!chosen.length)} onClick={()=>void useLibrary()}>Use this recording</button></div>}
      {speech&&<section className="speech-setup" aria-label="Speech recognition">
        <strong>Place cues by listening (optional)</strong>
        {!speech.engine.found?<small className="muted">{speech.engine.hint}</small>
          :speech.model.installed?<small className="muted">Ready: {speech.model.name} runs on this computer only{speech.model.usesOwnFile?' (using your own model file)':''}. English and Filipino.</small>
          :<>
            <small>Needs one model file: <strong>{speech.model.file}</strong> ({speech.model.name}), about {mib(speech.model.bytes)}, from {new URL(speech.model.source).host}. Licence: {speech.model.licence}. After the download, recognition runs on this computer and your recordings are not sent anywhere.</small>
            <div className="audio-cue-actions"><InstallRecognitionModel disabled={downloading} onComplete={()=>void loadSpeech()} buttonLabel="Review model and download"/>
              {downloading&&<button type="button" onClick={()=>void request('/speech-recognition/cancel',{}).then(loadSpeech)}>Cancel download</button>}</div>
            {downloading&&<progress aria-label="Model download" value={speech.download.done} max={speech.download.total||speech.model.bytes}/>}
            {speech.download.state==='failed'&&<p role="alert" className="error">{speech.download.detail}</p>}
          </>}
      </section>}
      {sources.map(source=><Source key={source.id} production={production} source={source} cues={cues} speech={speech}/>)}
      <small className="muted">One recording can supply many cues. The file is kept exactly as uploaded, even if you delete a scene. Windows are cut into separate takes, so a cue never plays the same audio twice.</small>
    </div>
  </details>;
}
