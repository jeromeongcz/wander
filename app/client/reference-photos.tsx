import {useEffect,useRef,useState} from 'react';
import {Search,Sparkles} from 'lucide-react';
import {request} from './api.ts';
import {runLifecycle} from './action-lifecycle.ts';
import {Popup} from './popup.tsx';
import {Progress} from './progress.tsx';

type Photo={id:string;title:string;maker:string;licence:string;page:string};
type Found={words:string;photos:Photo[];note?:string};
/** Photos found on the internet for one object or environment. The chosen one is only shown to the AI; it never goes into the video. */
export function ReferencePhotos({projectId,target,name,route,draw,close}:{projectId:string;target:string;name:string;route:string;draw:(photo?:string)=>void;close:()=>void}){
  const [found,setFound]=useState<Found>(),[words,setWords]=useState(''),[chosen,setChosen]=useState(''),[busy,setBusy]=useState(''),[error,setError]=useState('');
  const path=`/projects/${projectId}/reference-photos`,started=useRef(false);
  const show=(next:Found)=>{setFound(next);setWords(next.words);setChosen(old=>next.photos.some(p=>p.id===old)?old:'');};
  const life={begin:()=>{setBusy('Searching for photos');setError('');},fail:setError,end:()=>setBusy('')};
  const search=(text:string,more:boolean)=>runLifecycle(life,async()=>show(await request<Found>(path,{target,words:text,more})),'The photos could not be searched.');
  // What was found before is shown without a new search.
  useEffect(()=>{
    if(started.current)return;started.current=true;
    void runLifecycle(life,async()=>{const known=await request<Found>(`${path}?target=${encodeURIComponent(target)}`);show(known);if(!known.photos.length&&known.words)show(await request<Found>(path,{target,words:known.words}));},'The photos could not be searched.');
  },[]);
  const more=!!found?.photos.length&&words.trim()===found.words;
  return <Popup title={'Photos for '+name} className="ref-photos" onClose={close}>
    <form className="ref-photo-search" onSubmit={e=>{e.preventDefault();if(words.trim()&&!busy)void search(words,more);}}>
      <label>Search words<input value={words} maxLength={60} onChange={e=>setWords(e.target.value)}/></label>
      <button type="submit" disabled={!!busy||!words.trim()}><Search size={15}/> {more?'Search more':'Search'}</button></form>
    <small className="muted">Short English words find more, such as “fried chicken”. Only these words go to Wikimedia and Openverse.</small>
    {busy&&<Progress label={busy}/>}{error&&<p role="alert" className="error">{error}</p>}{found?.note&&!busy&&<p role="status" className="message">{found.note}</p>}
    <div className="ref-gallery" role="group" aria-label="Found photos">{found?.photos.map(p=><div className="ref-tile" key={p.id}>
      <button type="button" className="ref-photo" aria-pressed={chosen===p.id} aria-label={'Choose '+p.title} onClick={()=>setChosen(chosen===p.id?'':p.id)}><img src={`/api${path}/${p.id}`} alt="" loading="lazy" onError={e=>{e.currentTarget.closest('.ref-tile')?.setAttribute('hidden','');}}/></button>
      <strong>{p.title}</strong><small className="muted">{[p.maker,p.licence].filter(Boolean).join(' · ')} · <a href={p.page} target="_blank" rel="noreferrer">Page</a></small></div>)}</div>
    <div className="ref-photo-actions"><small className="muted">About 2 AI requests with {route}. The AI looks at the photo and draws its own version. The photo never goes into your video.</small>
      <div className="inline"><button type="button" className="primary" disabled={!chosen} onClick={()=>draw(chosen)}><Sparkles size={15}/> Draw from this</button>
        <button type="button" className="ai-button" onClick={()=>draw()}><Sparkles size={15}/> Draw without a photo</button></div></div>
  </Popup>;
}
