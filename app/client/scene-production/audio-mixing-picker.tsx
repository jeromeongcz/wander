import {useState} from 'react';
import {Check,FileAudio,FileVideo,Scissors,Tag,Upload} from 'lucide-react';
import {Progress} from '../progress.tsx';
import {RenameAudio} from './rename-audio.tsx';
import {TrimAudio} from '../audio-trim.tsx';
import {AudioLabels,TagPills,TypeTabs} from '../audio-labels.tsx';
import {timeText} from '../../shared/audio-placements.ts';
import {audioTypes,type AudioType} from '../../shared/audio-labels.ts';

export type MixAsset={id:string;name:string;duration:number;mime?:string;bytes?:number;category?:AudioType;tags?:string[]};
export type MixUpload={key:string;name:string;video:boolean;state:'waiting'|'sending'|'extracting'|'done'|'failed';done:number;total:number;error?:string;assetId?:string;existing?:boolean};

/** Drop or choose audio and videos, several at once, or use an MP3 or WAV that is already in Assets. */
export function MusicPicker({assets,unusable,uploads,problem,replacing,onFiles,onPick,onRenamed}:{/** The sound another one is chosen for: its tab opens first. */replacing?:string;assets:MixAsset[]|null;/** Names of saved audio of another type. */unusable:string[];uploads:MixUpload[];problem:string;onFiles:(files:File[])=>void;onPick:(asset:MixAsset)=>void;onRenamed:()=>unknown}){
  const [over,setOver]=useState(false),[find,setFind]=useState(''),[trimming,setTrimming]=useState<MixAsset|null>(null),[note,setNote]=useState(''),[type,setType]=useState<AudioType|null>(null),[tag,setTag]=useState(''),[tagging,setTagging]=useState('');
  const fresh=new Set(uploads.map(u=>u.assetId)),all=assets??[],words=find.trim().toLowerCase();
  // The first tab that holds something is open until one is chosen. Find looks through every tab.
  const open=type??all.find(a=>a.id===replacing)?.category??audioTypes.find(([id])=>all.some(a=>a.category===id))?.[0]??'music',here=all.filter(a=>a.category===open);
  const used=[...new Set(here.flatMap(a=>a.tags??[]))].sort((a,b)=>a.localeCompare(b)),picked=used.includes(tag)?tag:'';
  const shown=(words?all.filter(a=>[a.name,...a.tags??[]].some(t=>t.toLowerCase().includes(words))):here.filter(a=>!picked||a.tags?.includes(picked))).sort((a,b)=>Number(fresh.has(b.id))-Number(fresh.has(a.id)));
  return <div className="mix-picker">
    <label className={'mix-drop'+(over?' is-over':'')} onDragOver={e=>{e.preventDefault();setOver(true);}} onDragLeave={()=>setOver(false)} onDrop={e=>{e.preventDefault();setOver(false);const files=[...e.dataTransfer.files];if(files.length)onFiles(files);}}>
      <Upload size={26} aria-hidden="true"/><strong>Drop MP3s, WAVs or videos here</strong><span>or tap to choose files. You can add several at once.</span>
      <small className="muted">From a video, only the sound is kept, as an MP3. The video is deleted.</small>
      <input type="file" multiple aria-label="Choose audio or video files" accept=".mp3,.wav,.mp4,.m4v,.mov,.webm,audio/mpeg,audio/wav,video/mp4,video/quicktime,video/webm" onChange={e=>{const files=[...e.target.files??[]];e.target.value='';if(files.length)onFiles(files);}}/>
    </label>
    {uploads.length>0&&<ul className="mix-uploads" aria-label="Uploads">{uploads.map(u=>{const asset=assets?.find(a=>a.id===u.assetId);
      return <li key={u.key} data-state={u.state}>{u.video?<FileVideo size={16} aria-hidden="true"/>:<FileAudio size={16} aria-hidden="true"/>}<div><strong>{asset?.name??u.name}</strong>
        {u.state==='waiting'&&<small className="muted">Waiting its turn</small>}
        {u.state==='sending'&&<Progress label="Uploading" done={u.done} total={u.total}/>}
        {u.state==='extracting'&&<Progress label="Taking the sound out as an MP3"/>}
        {u.state==='done'&&<small role="status"><Check size={13} aria-hidden="true"/> {u.existing?'Already in Assets':u.video?'Saved as an MP3. The video was removed.':'Saved to Assets'}</small>}
        {u.state==='failed'&&<small role="alert" className="error">{u.error}</small>}</div>
        {u.state==='done'&&asset&&<button type="button" className="primary" aria-label={'Use '+asset.name} onClick={()=>onPick(asset)}>Use</button>}</li>;})}</ul>}
    {problem&&<p role="alert" className="error">{problem}</p>}
    <section aria-label="Audio in Assets"><div className="line"><h3>Audio in Assets</h3>{(assets?.length??0)>5&&<input type="search" aria-label="Find audio" placeholder="Find" value={find} onChange={e=>setFind(e.target.value)}/>}</div>
      {all.length>0&&<TypeTabs<AudioType> open={words?null:open} sounds={all} onOpen={id=>{setType(id);setFind('');setTag('');setNote('');}}/>}
      {!words&&used.length>0&&<div className="song-mood" role="group" aria-label="Show one tag"><div>{used.map(t=><button type="button" key={t} aria-pressed={t===picked} onClick={()=>setTag(t===picked?'':t)}>{t}</button>)}</div></div>}
      {note&&<p role="status" className="message">{note}</p>}
      {!assets?<Progress label="Reading your saved audio"/>:!shown.length?<p className="muted">{!all.length?'None yet. Upload one above.':words?'Nothing matches.':'Nothing here yet. To move a sound here, press Tags on it and change its type.'}</p>
      :<ul className="mix-assets">{shown.map(a=><li key={a.id}><div><strong>{a.name}</strong><small className="muted">{timeText(a.duration)}{words?' · '+audioTypes.find(([id])=>id===a.category)?.[1]:''}</small><TagPills tags={a.tags??[]}/></div>
        <audio controls preload="none" src={'/api/assets/'+encodeURIComponent(a.id)} aria-label={'Play '+a.name}/>
        <button type="button" aria-label={'Use '+a.name+' from Assets'} onClick={()=>onPick(a)}>Use</button><button type="button" aria-label={'Trim '+a.name} onClick={()=>{setNote('');setTrimming(a);}}><Scissors size={14} aria-hidden="true"/> Trim</button><RenameAudio id={a.id} name={a.name} onRenamed={onRenamed}/><button type="button" aria-label={'Tags of '+a.name} aria-expanded={tagging===a.id} onClick={()=>setTagging(tagging===a.id?'':a.id)}><Tag size={14} aria-hidden="true"/> Tags</button>
        {tagging===a.id&&a.category&&<AudioLabels id={a.id} name={a.name} category={a.category} tags={a.tags??[]} known={all.flatMap(x=>x.tags??[])} onSaved={change=>{if(change.category&&change.category!==a.category)setNote(`“${a.name}” is now in ${audioTypes.find(([id])=>id===change.category)![1]}.`);return onRenamed();}}/>}</li>)}</ul>}
      {unusable.length>0&&<p className="muted">Not usable here: {unusable.join(', ')}. Save {unusable.length===1?'it':'them'} as MP3 or WAV and add {unusable.length===1?'it':'them'} above.</p>}
    </section>
    {trimming&&<TrimAudio entry={trimming} onClose={()=>setTrimming(null)} onSaved={name=>{setTrimming(null);setNote(`“${name}” was added.`);void onRenamed();}}/>}
  </div>;
}
