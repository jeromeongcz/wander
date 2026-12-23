import {follows} from './follows.ts';
import {useState} from 'react';
import type {Creative,Routes,Provider} from '../shared/creative.ts';
import type {Job,Project} from '../shared/model.ts';
import {request} from './api.ts';
import {runLifecycle} from './action-lifecycle.ts';
import {Progress} from './progress.tsx';
import {AiConfirmDialog,type AiAsk} from './ai-confirm.tsx';
import {StickReferences} from './stick-references.tsx';

export type ReferenceDesk={document:Creative;routes:Routes;limits:Provider[];jobs:readonly Job[];refresh:()=>void};
/** The references panel on an approved plan: every change is saved as it is made. */
export function ProductionReferences({project,desk,style,online}:{project:Project;desk:ReferenceDesk;style:string;online:boolean}){
  const [saved,setSaved]=useState<Creative>(),[busy,setBusy]=useState(''),[error,setError]=useState('');
  const [asking,setAsking]=useState<{ask:AiAsk;run:()=>void}>();
  // The answer to a save is newer than the studio's copy until the studio catches up.
  const document=saved&&saved.version>desk.document.version?saved:desk.document;
  const job=desk.jobs.find(j=>j.project_id===project.id&&(j.state==='running'||j.state==='queued'));
  const send=(label:string,path:string,body:object)=>void runLifecycle({begin:()=>{setBusy(label);setError('');},fail:setError,end:()=>{setBusy('');desk.refresh();}},async()=>{
    const answer=await request<Creative>(`/projects/${project.id}/creative/${path}`,{version:document.version,...body});
    if(path==='draft')setSaved(answer);
  },'The references could not be updated.');
  const design=(designIds:string[],instruction:string,fresh=false)=>{
    const route=desk.routes.overrides.identity??desk.routes.default;
    if(!online||!route||desk.limits.includes(route.provider)){setError('Choose an available AI route first.');return;}
    setAsking({ask:{title:designIds.length===1?'Design this reference with AI?':`Design ${designIds.length} references with AI?`,
      route:`${route.provider} · ${route.model} · ${route.reasoning==='default'?'provider default':route.reasoning}`,provider:route.provider,confirm:'Design',
      lines:[follows(document.config),...(instruction?[`${fresh?'Drawn again from nothing, to be':'The drawing you have is changed'}: “${instruction}”`]:[]),...(designIds.length>1?[`${designIds.length} AI requests, run one after another. A design that already exists is replaced and needs approval again.`]:[]),...(job?['This waits its turn behind the design now running.']:[]),'The names and descriptions of the chosen references are sent, with the story\u2019s title and art direction and how the rest of the cast or places look. Adjust also sends the current design; Redraw does not.','The designs come back as drawing shapes. Nothing is uploaded and no image is generated.']},
      run:()=>send('Starting reference design','generate',{stage:'stick-design',designIds,instruction,...(fresh?{fresh:true}:{}),each:true})});
  };
  if(!document.draft)return null;
  return <div className="form vi stick-references">
    {busy&&<Progress label={busy}/>}{job&&<Progress label={job.stage||'Working'}/>}
    {error&&<p role="alert" className="error">{error}</p>}
    <StickReferences designing={document.designing} projectId={project.id} format={project.format} draft={document.draft} style={style} design={design} change={draft=>send('Saving references','draft',{draft})}/>
    {asking&&<AiConfirmDialog ask={asking.ask} onCancel={()=>setAsking(undefined)} onConfirm={()=>{const {run}=asking;setAsking(undefined);run();}}/>}
  </div>;
}
