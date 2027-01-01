import {worldReferences} from '../shared/worlds/provided.mjs';
import {follows} from './follows.ts';
import {useEffect,useState} from 'react';
import type {Creative,Routes,Provider} from '../shared/creative.ts';
import type {Job,Project} from '../shared/model.ts';
import {request} from './api.ts';
import {runLifecycle} from './action-lifecycle.ts';
import {Progress} from './progress.tsx';
import {AiConfirmDialog,type AiAsk} from './ai-confirm.tsx';
import {ReferencePhotos} from './reference-photos.tsx';
import {StickReferences} from './stick-references.tsx';

export type ReferenceDesk={document:Creative;routes:Routes;limits:Provider[];jobs:readonly Job[];refresh:()=>void};
/** The references panel on an approved plan: every change is saved as it is made. */
export function ProductionReferences({project,desk,style,online}:{project:Project;desk:ReferenceDesk;style:string;online:boolean}){
  const [saved,setSaved]=useState<Creative>(),[busy,setBusy]=useState(''),[error,setError]=useState('');
  const [asking,setAsking]=useState<{ask:AiAsk;run:(photo?:string)=>void;photoFor?:{id:string;name:string}}>();
  const [withPhoto,setWithPhoto]=useState(false),[finding,setFinding]=useState(false);
  // The answer to a save is newer than the studio's copy until the studio catches up.
  const document=saved&&saved.version>desk.document.version?saved:desk.document;
  // With a story town, the environments it already has are not asked for.
  const [towns,setTowns]=useState<{id:string;world:{name:string;items:object[]}}[]>([]),townId=document.config.town;
  const [readingWorld,setReadingWorld]=useState(false),[worldError,setWorldError]=useState(''),[worldRetry,setWorldRetry]=useState(0);
  useEffect(()=>{
    if(!townId)return;
    let live=true;setReadingWorld(true);setWorldError('');
    void request<typeof towns>('/worlds').then(x=>{if(live)setTowns(x);},e=>{if(live)setWorldError(e.message);}).finally(()=>{if(live)setReadingWorld(false);});
    return()=>{live=false;};
  },[townId,worldRetry]);
  const town=towns.find(t=>t.id===townId),projectWorld=(document.draft as (typeof document.draft & {projectTown?:{items:object[]}}))?.projectTown;
  const world=townId==='built-in-isidro'&&projectWorld?projectWorld:town?.world;
  const provided=worldReferences(document.draft,document.config,world);
  const inTown=new Set(Object.keys(provided.environments));
  const job=desk.jobs.find(j=>j.project_id===project.id&&(j.state==='running'||j.state==='queued'));
  const send=(label:string,path:string,body:object)=>void runLifecycle({begin:()=>{setBusy(label);setError('');},fail:setError,end:()=>{setBusy('');desk.refresh();}},async()=>{
    const answer=await request<Creative>(`/projects/${project.id}/creative/${path}`,{version:document.version,...body});
    if(path==='draft')setSaved(answer);
  },'The references could not be updated.');
  const design=(designIds:string[],instruction:string,fresh=false,view=false)=>{
    if(townId&&(readingWorld||worldError||!world)){setError('Load the 3D world references before designing.');return;}
    const route=desk.routes.overrides.identity??desk.routes.default;
    if(!online||!route||desk.limits.includes(route.provider)){setError('Choose an available AI route first.');return;}
    // A photo helps to draw something from nothing. Adjust changes a detail of the drawing there is.
    const one=designIds.length===1&&(fresh||!instruction)?[...(document.draft?.props??[]).map(p=>({id:p.id,name:p.name})),...(document.draft?.environments??[]).flatMap(e=>e.identity?[{id:'place-'+e.identity.id,name:e.name}]:[])].find(t=>t.id===designIds[0]):undefined;
    // One look through the saved designs for all of them, then one request each, and one more for a place that is drawn new.
    const anew=view||instruction&&!fresh?[]:designIds.filter(id=>id.startsWith('place-')||document.draft?.props?.some(p=>p.id===id)),most=designIds.length+(anew.length?1+anew.filter(id=>id.startsWith('place-')).length:0);
    setWithPhoto(false);setAsking({photoFor:one,ask:{title:view?'Draw a reference view with AI?':designIds.length===1?'Design this reference with AI?':`Design ${designIds.length} references with AI?`,
      route:`${route.provider} · ${route.model} · ${route.reasoning==='default'?'provider default':route.reasoning}`,provider:route.provider,confirm:'Design',
      lines:[follows(document.config),...(instruction?[`${fresh?'Drawn again from nothing, to be':'The drawing you have is changed'}: “${instruction}”`]:[]),...(most>1?[`Up to ${most} AI requests, run one after another. A design that already exists is replaced and needs approval again.`]:[]),...(anew.length?['Your saved designs come first: one that fits is used as it is, without another request. When none fits, the AI changes a copy of the closest house, or draws a new place, also from a corner. Your saved designs stay as they are.','With a photo from the internet the saved designs are not used.']:[]),...(job?['This waits its turn behind the design now running.']:[]),...(view?['The place is drawn from one corner, with its furniture, walls and doorways where the reference has them. Its flat drawing stays as it is.']:[]),'The names and descriptions of the chosen references are sent, with the story\u2019s title and art direction and how the rest of the cast or places look. Adjust also sends the current design; Redraw does not.',...(anew.length?['The names and main colours of your saved places and things are sent too.']:[]),'The designs come back as drawing shapes. No image is generated.']},
      run:photo=>send('Starting reference design','generate',{stage:'stick-design',designIds,instruction,...(fresh?{fresh:true}:{}),...(view?{view:true}:{}),...(photo?{photo}:{}),each:true})});
  };
  if(!document.draft)return null;
  return <div className="form vi stick-references">
    {readingWorld&&<Progress label="Reading 3D world references"/>}
    {worldError&&<p role="alert" className="error">{worldError} <button type="button" onClick={()=>setWorldRetry(n=>n+1)}>Reload world references</button></p>}
    {busy&&<Progress label={busy}/>}{job&&<Progress label={job.stage||'Working'}/>}
    {error&&<p role="alert" className="error">{error}</p>}
    {!!inTown.size&&<p className="muted">World-provided references use the 3D world’s existing scenery and furnishings.</p>}
    <StickReferences provided={provided} designing={document.designing} projectId={project.id} format={project.format} draft={document.draft} style={style} design={design} change={draft=>send('Saving references','draft',{draft})}/>
    {asking&&!finding&&<AiConfirmDialog ask={asking.ask} confirmLabel={withPhoto?'Find photos':undefined} onCancel={()=>setAsking(undefined)} onConfirm={()=>{if(withPhoto){setFinding(true);return;}const {run}=asking;setAsking(undefined);run();}}>
      {asking.photoFor&&<label className="checkline"><input type="checkbox" checked={withPhoto} disabled={asking.ask.provider==='OpenRouter Free'} onChange={e=>setWithPhoto(e.target.checked)}/> <span>Search the internet for a reference<small className="muted">{asking.ask.provider==='OpenRouter Free'?'OpenRouter Free cannot look at pictures. Choose Codex or Claude Code for References.':'You choose a photo first, then the AI looks at it and draws. Searching uses no AI.'}</small></span></label>}</AiConfirmDialog>}
    {asking?.photoFor&&finding&&<ReferencePhotos projectId={project.id} target={asking.photoFor.id} name={asking.photoFor.name} route={asking.ask.route} close={()=>{setFinding(false);setAsking(undefined);}} draw={photo=>{const {run}=asking;setFinding(false);setAsking(undefined);run(photo);}}/>}
  </div>;
}
