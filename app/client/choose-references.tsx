import {useCallback,useEffect,useState} from 'react';
import {request} from './api.ts';
import {Popup} from './popup.tsx';
import {Progress} from './progress.tsx';
import {ProductionReferences} from './production-references.tsx';
import {migrateVisualConfig} from '../shared/image-generation-v2.ts';
import type {Job,Project} from '../shared/model.ts';
import type {Creative,Provider,Routes} from '../shared/creative.ts';

type Loaded={projects:Project[];jobs:Job[];creative:Record<string,Creative>;aiRoutes:Routes;aiLimits:Provider[]};
/** The references of a project whose run stopped for them, before the plan is approved. `turn` changes when its work does. */
export default function ChooseReferences({projectId,title,online,turn,refresh,onClose}:{projectId:string;title:string;online:boolean;turn:string;refresh:()=>void;onClose:()=>void}){
  const [data,setData]=useState<Loaded>(),[error,setError]=useState('');
  const load=useCallback(()=>request<Loaded>('/state?project='+encodeURIComponent(projectId)).then(next=>{setData(next);setError('');},()=>setError('The references could not be loaded. Close this and try again.')),[projectId]);
  useEffect(()=>{void load();},[load,turn]);
  const project=data?.projects.find(p=>p.id===projectId),document=data?.creative[projectId];
  return <Popup title={'References of '+title} onClose={onClose}>
    <p className="muted">Press Choose on a place or an object to use one of your saved designs. What you leave empty is drawn by the AI. When you are done, close this and press Continue.</p>
    {error&&<p role="alert" className="error">{error}</p>}
    {project&&document?<ProductionReferences project={project} style={migrateVisualConfig(document.config).renderingStyle} online={online} desk={{document,routes:data!.aiRoutes,limits:data!.aiLimits,jobs:data!.jobs,refresh:()=>{void load();refresh();}}}/>:!error&&<Progress label="Loading references"/>}
  </Popup>;
}
