import {useEffect,useRef,useState} from 'react';
import {AlertTriangle,ListMusic,Pencil,Play,Plus,Scissors,Trash2} from 'lucide-react';
import {request,uploadMixAudio} from '../api.ts';
import {Progress} from '../progress.tsx';
import {Popup} from '../popup.tsx';
import {timeText,type Placement,type PlacementScope} from '../../shared/audio-placements.ts';
import {MusicPicker,type MixAsset,type MixUpload} from './audio-mixing-picker.tsx';
import {ClipSelection,type ClipDraft} from './audio-mixing-clip.tsx';
import {mixAudio,mixMime} from './mix-files.ts';
import {RenameAudio} from './rename-audio.tsx';
import {IntroAudio} from './intro-audio.tsx';
import {BackgroundMusic,type MusicTrack} from './background-music.tsx';
import type {Production} from './use-production.ts';
import type {SavedPlacement} from './production-types.ts';
import './audio-mixing.css';

/** Audio tab: MP3s and WAVs laid over the whole video, a scene or a shot, on top of narration and everything else. */
export function AudioMixingCard({production}:{production:Production}){
  const {sheet,busy,act,reload,project,scene,shot,timelinePosition,preview}=production;
  const [picking,setPicking]=useState<{replace?:ClipDraft}|null>(null),[editing,setEditing]=useState<{draft:ClipDraft;asset:MixAsset}|null>(null),[removing,setRemoving]=useState('');
  const [assets,setAssets]=useState<MixAsset[]|null>(null),[unusable,setUnusable]=useState<string[]>([]),[uploads,setUploads]=useState<MixUpload[]>([]),[problem,setProblem]=useState('');
  const queue=useRef(Promise.resolve()),live=useRef(true);
  useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
  // The track under the whole video is kept apart from the placements, and read again when one appears or goes.
  const [music,setMusic]=useState<MusicTrack|null>(null),hasMusic=sheet?.stickSounds?.music;
  useEffect(()=>{let on=true;request<MusicTrack|null>('/projects/'+project.id+'/music').then(m=>{if(on)setMusic(m);}).catch(e=>{if(on)setProblem(e instanceof Error?e.message:'The background music could not be read.');});return()=>{on=false;};},[project.id,hasMusic]);
  const load=async()=>{
    try{
      const list=(await request<(MixAsset&{mime:string;status:string;kind:string;role:string})[]>('/audio-production/library')).filter(a=>a.kind==='audio'&&a.status==='ready'&&a.role!=='sample');
      // Single spoken sentences come last, below what is usually looked for here.
      if(live.current){setAssets(list.filter(a=>mixAudio.includes(a.mime)).map(a=>({...a,spoken:a.role==='generated'})).sort((a,b)=>Number(a.spoken)-Number(b.spoken)));setUnusable(list.filter(a=>!mixAudio.includes(a.mime)).map(a=>a.name));}
    }
    catch(e){if(live.current)setProblem(e instanceof Error?e.message:'Your saved audio could not be read.');}
  };
  useEffect(()=>{void load();},[]);
  if(!sheet)return null;
  // One after another: the server takes a single file at a time, and each keeps its own result.
  const upload=(files:File[])=>{
    setProblem('');
    for(const file of files){
      const key=crypto.randomUUID(),mime=mixMime(file),change=(part:Partial<MixUpload>)=>{if(live.current)setUploads(list=>list.map(u=>u.key===key?{...u,...part}:u));};
      setUploads(list=>[...list,{key,name:file.name,video:!!mime?.startsWith('video/'),state:mime?'waiting':'failed',done:0,total:file.size,...(mime?{}:{error:'Use an MP3 or WAV, or an MP4, MOV or WebM video.'})}]);
      if(mime)queue.current=queue.current.then(async()=>{
        change({state:'sending'});
        try{
          const saved=await uploadMixAudio(file,mime,(done,total)=>change({done,total,state:done>=total&&mime.startsWith('video/')?'extracting':'sending'})) as MixAsset&{existing?:boolean};
          change({state:'done',assetId:saved.id,existing:!!saved.existing});await load();
        }catch(e){change({state:'failed',error:e instanceof Error?e.message:'The upload did not finish.'});}
      });
    }
  };
  const open=(replace?:ClipDraft)=>{setProblem('');void load();setUploads(list=>list.filter(u=>u.state==='waiting'||u.state==='sending'||u.state==='extracting'));setPicking({replace});};
  const scenes=[...new Set(sheet.shots.map(q=>q.sceneId))].map((id,i)=>({id,name:`Scene ${i+1} · ${sheet.shots.find(q=>q.sceneId===id)!.sceneTitle}`,shots:sheet.shots.filter(q=>q.sceneId===id)}));
  const all=sheet.placements??[],relevant=all.filter(p=>p.scope==='all'||p.problems.length>0||(!scene&&!shot)||(p.scope==='scene'?p.sceneId===(scene||sheet.shots.find(q=>q.id===shot)?.sceneId):shot?p.shotId===shot:p.sceneId===scene));
  const place=(p:Pick<Placement,'scope'|'sceneId'|'shotId'>)=>{
    if(p.scope==='all')return 'All scenes';
    const at=scenes.findIndex(s=>s.id===p.sceneId);if(p.scope==='scene')return at<0?'Missing scene':`Scene ${at+1}`;
    const own=scenes.find(s=>s.shots.some(q=>q.id===p.shotId));return own?`Scene ${scenes.indexOf(own)+1} · Shot ${own.shots.findIndex(q=>q.id===p.shotId)+1}`:'Missing shot';
  };
  const pick=(asset:MixAsset)=>{
    const old=picking?.replace,scope:PlacementScope=shot?'shot':scene?'scene':'all';
    setPicking(null);
    if(old)setEditing({asset,draft:{...old,assetId:asset.id,sourceStart:Math.min(old.sourceStart,Math.max(0,asset.duration-.1)),sourceEnd:Math.min(old.sourceEnd,asset.duration)}});
    else{
      const room=sheet.shots.filter(q=>(!scene||q.sceneId===scene)&&(!shot||q.id===shot)).reduce((n,q)=>n+q.seconds,0),start=preview&&timelinePosition<room-.5?Math.round(timelinePosition*100)/100:0,length=Math.min(asset.duration,room-start);
      setEditing({asset,draft:{scope,sceneId:scene||null,shotId:shot||null,assetId:asset.id,start,sourceStart:0,sourceEnd:Math.round(length*1000)/1000,gain:.6,fadeIn:Math.min(.5,length/4),fadeOut:Math.min(1,length/4)}});
    }
  };
  const edit=(p:SavedPlacement)=>{const {assetName,assetSeconds,problems,...draft}=p;if(assetSeconds===null)open(draft);else setEditing({draft,asset:{id:p.assetId,name:assetName??'Audio',duration:assetSeconds}});};
  // Plays what there is: a voice line that is not recorded yet is silent instead of stopping the preview.
  // Video Production plays the video as it will be exported.
  const hear=()=>production.reviewOnly?production.makePreview():act('Assembling preview','/preview',{all:!(scene||shot),sceneId:scene||undefined,shotId:shot||undefined,fps:production.fps,visualOnly:true},true);
  const change=async(name:string,path:string,body:unknown)=>{const open=!!preview,ok=await act(name,path,body);if(ok&&open)await hear();return ok;};
  const save=async(draft:ClipDraft)=>{const ok=await change(draft.id?'Saving audio placement':'Adding audio placement','/audio-placement',draft);if(ok)setEditing(null);return ok;};
  const working=uploads.find(u=>u.state==='sending'||u.state==='extracting'),flagged=all.filter(p=>p.problems.length).length,intro=sheet.intro??null,count=all.length+(music?1:0);
  const changeMusic=(next:MusicTrack|null)=>{setMusic(next);void reload().then(()=>{if(preview)void hear();}).catch(e=>setProblem((e as Error).message));};
  return <details className="audio-group audio-mixing" aria-label="Audio Mixing" open={!production.reviewOnly&&(count>0||!!intro)||undefined}>
    <summary><i className="audio-group-icon" aria-hidden="true"><ListMusic size={17}/></i><strong>Audio Mixing</strong><span>{[intro&&'Intro',count&&`${count} ${count===1?'placement':'placements'}`,flagged&&`${flagged} to fix`].filter(Boolean).join(' · ')||'Nothing added'}</span></summary>
    <small className="muted">Lay music or sound over the whole video, a scene or a shot. It plays together with narration and everything else, at the volume you set.</small>
    {problem&&<p role="alert" className="error">{problem}</p>}
    <IntroAudio key={intro?.assetId??'none'} intro={intro} usual={sheet.usualIntro??null} assets={assets} busy={busy} over={intro?all.filter(p=>p.scope==='all'&&p.start<(intro.seconds??0)-1):[]} onSave={body=>change('Saving intro audio','/intro-audio',body)}/>
    {(music||relevant.length>0)&&<ul className="mix-list">{music&&<BackgroundMusic key={music.id} projectId={project.id} track={music} busy={busy} onChange={changeMusic}/>}{relevant.map(p=>{
      const length=p.sourceEnd-p.sourceStart;
      return <li key={p.id} data-flagged={p.problems.length>0||undefined} aria-label={`${p.assetName??'Missing audio'}, ${place(p)}`}>
        <div className="mix-row"><strong>{p.assetName??'Missing audio'}</strong><span className="vi-pill">{place(p)}</span></div>
        <small className="muted">Plays {timeText(p.start)} to {timeText(p.start+length)} · uses {timeText(p.sourceStart)} to {timeText(p.sourceEnd)} of the audio · {Math.round(p.gain*100)}%{p.fadeIn>0?` · fade in ${+p.fadeIn.toFixed(2)}s`:''}{p.fadeOut>0?` · fade out ${+p.fadeOut.toFixed(2)}s`:''}</small>
        {p.problems.map(text=><p key={text} className="warn-text mix-problem"><AlertTriangle size={14} aria-hidden="true"/> {text}</p>)}
        <div className="audio-cue-actions">{removing===p.id
          ?<><button type="button" className="danger" disabled={busy} onClick={()=>{setRemoving('');void change('Removing audio placement','/audio-placement-remove',{id:p.id});}}>Remove</button><button type="button" onClick={()=>setRemoving('')}>Keep</button><small className="muted">The file stays in Assets.</small></>
          :<><button type="button" disabled={busy} onClick={()=>edit(p)}>{p.problems.length?<><Pencil size={14} aria-hidden="true"/> Fix</>:<><Scissors size={14} aria-hidden="true"/> Trim and edit</>}</button>
            <button type="button" disabled={busy} onClick={()=>{const {assetName,assetSeconds,problems,...draft}=p;open(draft);}}  aria-label="Replace audio">Replace</button>
            {p.assetName&&<RenameAudio id={p.assetId} name={p.assetName} onRenamed={reload}/>}
            <button type="button" disabled={busy} onClick={()=>setRemoving(p.id)}><Trash2 size={14} aria-hidden="true"/> Remove</button></>}</div>
      </li>;})}</ul>}
    {all.length>relevant.length&&<small className="muted">{all.length-relevant.length} more in other scenes and shots. Choose All scenes to see every one.</small>}
    <div className="audio-cue-actions"><button type="button" className="primary" disabled={busy||!sheet.shots.length} onClick={()=>open()}><Plus size={15} aria-hidden="true"/> Add / upload music</button>
      {(count>0||intro)&&<button type="button" disabled={busy} onClick={()=>void hear()}><Play size={14} aria-hidden="true"/> Preview the mix</button>}</div>
    {!picking&&working&&<Progress label={(working.state==='extracting'?'Taking the sound from ':'Uploading ')+working.name} done={working.done} total={working.total}/>}
    {picking&&<Popup title={picking.replace?'Replace audio':'Add music'} className="mix-popup" onClose={()=>setPicking(null)}><MusicPicker assets={assets} unusable={unusable} uploads={uploads} problem={problem} onFiles={upload} onPick={pick} onRenamed={()=>Promise.all([load(),reload()])}/></Popup>}
    {editing&&<Popup title={editing.draft.id?'Edit audio placement':'Choose the part to use'} className="mix-popup" onClose={()=>setEditing(null)}>
      <ClipSelection key={editing.asset.id} asset={editing.asset} initial={editing.draft} scenes={scenes} shots={sheet.shots} busy={busy} error={production.error} onChange={draft=>{setEditing(null);open(draft);}} onCancel={()=>setEditing(null)} onApply={save}/></Popup>}
  </details>;
}
