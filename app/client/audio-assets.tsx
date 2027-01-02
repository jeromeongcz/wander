import {useCallback,useEffect,useRef,useState} from 'react';
import {Plus} from 'lucide-react';
import {request} from './api.ts';
import {VoiceProfiles} from './audio-voices.tsx';
import {MyVoices} from './audio-clone.tsx';
import {AudioLibrary} from './audio-library.tsx';
import {SamplesList} from './audio-samples-tab.tsx';
import type {Job} from '../shared/model.ts';

const categories=[['profiles','Voice profiles'],['clones','Cloned voices'],['recordings','Recordings & audio'],['samples','Reference samples'],['generated','Generated audio']] as const;
type Category=typeof categories[number][0];
/** Shared audio records and their existing review/dependency rules, accessible from Assets. */
export function AudioAssets({jobs,onChange,onSetup,onNarrate}:{jobs:Job[];onChange:()=>void;onSetup:()=>void;onNarrate?:(versionId:string)=>void}){
  const [category,setCategory]=useState<Category>('profiles'),[files,setFiles]=useState(0),[details,setDetails]=useState<string|null>(null),[error,setError]=useState('');
  const [adding,setAdding]=useState<File|null>(null),[sending,setSending]=useState(false),input=useRef<HTMLInputElement>(null);
  const refresh=useCallback(()=>{onChange();void request<{globalAssets:number}>('/audio-production').then(data=>{setFiles(data.globalAssets);setError('');}).catch(e=>setError(e instanceof Error?e.message:'Audio assets could not be loaded.'));},[onChange]);
  useEffect(()=>{void request<{globalAssets:number}>('/audio-production').then(data=>setFiles(data.globalAssets)).catch(e=>setError(String(e.message)));},[]);
  const select=(id:Category)=>{setDetails(null);setCategory(id);};
  const keyDown=(event:React.KeyboardEvent)=>{const index=categories.findIndex(([id])=>id===category),next=event.key==='ArrowRight'?(index+1)%categories.length:event.key==='ArrowLeft'?(index+categories.length-1)%categories.length:event.key==='Home'?0:event.key==='End'?categories.length-1:-1;if(next<0)return;event.preventDefault();select(categories[next]![0]);document.getElementById('audio-asset-'+categories[next]![0])?.focus();};
  return <section className="audio-assets" aria-label="Audio assets"><header className="production-settings-note"><div className="audio-assets-head"><h2>Audio assets</h2>
    <button type="button" className="primary" disabled={sending} onClick={()=>input.current?.click()}><Plus size={16} aria-hidden="true"/> Add audio</button>
    <input ref={input} type="file" hidden aria-label="Audio or video file to add" accept="audio/*,video/*,.wav,.mp3,.m4a,.flac,.ogg,.mp4,.mov,.webm" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file){setAdding(file);select('recordings');}}}/></div><p>Reusable voice profiles, cloned voice versions, reference samples, recordings and generated audio. These are the same saved assets used in Audio Production.</p><p className="muted">Recordings &amp; audio also includes uploaded music, extracted audio, enhanced copies and mixes. Review and approval rules apply wherever you open an asset.</p></header>
    <div className="production-setting-tabs" role="tablist" aria-label="Audio asset categories" onKeyDown={keyDown}>{categories.map(([id,label])=><button type="button" role="tab" id={'audio-asset-'+id} aria-controls={'audio-asset-panel-'+id} aria-selected={category===id} tabIndex={category===id?0:-1} key={id} onClick={()=>select(id)}>{label}</button>)}</div>
    {error&&<p role="alert" className="audio-error">{error}</p>}
    <div role="tabpanel" id={'audio-asset-panel-'+category} aria-labelledby={'audio-asset-'+category}>
      {category==='profiles'&&<VoiceProfiles jobs={jobs} files={files} onChange={refresh} onGo={()=>select('recordings')} only={details} folded/>}
      {category==='clones'&&<MyVoices jobs={jobs} files={files} onChange={refresh} onSetup={onSetup} onNarrate={onNarrate} onDetails={id=>{setDetails(id);setCategory('profiles');}} folded/>}
      {(category==='recordings'||category==='generated')&&<AudioLibrary key={category} jobs={jobs} onChange={refresh} initialShow={category==='generated'?'ai':'all'} adding={adding} onTaken={()=>setAdding(null)} onSending={setSending}/>}
      {category==='samples'&&<SamplesList jobs={jobs} onChange={refresh} onGo={tab=>select(tab==='voices'?'profiles':'recordings')}/>}
    </div>
  </section>;
}
