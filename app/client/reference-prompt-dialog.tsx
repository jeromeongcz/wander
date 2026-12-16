import {useEffect,useState} from 'react';
import {copyArmed,copyIsArmed,copyText,dropArmedCopy} from './copy-text.ts';
import {request} from './api.ts';
import {Popup} from './popup.tsx';
import {Progress} from './progress.tsx';
import {zipFiles} from './zip.ts';
import {externalClipboardText} from '../shared/external-prompts/profiles.ts';
import {referenceFileName} from '../shared/shot-references.ts';
import {referenceRequestFile,referenceSetPrompt,referenceType,type ReferenceRequest,type ReferenceType} from '../shared/reference-request.ts';
import {projectSuffix} from '../shared/shot-file-names.ts';
import type {ImageGenRequirement} from '../shared/model.ts';

/** 'counted' is exactly the references named in `ids`: what the button that opened the dialog counted. */
export type ReferencePromptScope={mode:'all'|'missing'|'counted';group:'all'|ReferenceType;id?:string;ids?:string[]};
type Props={project:{id:string;title:string};rows:ImageGenRequirement[];renderingStyle?:string;artisticDirection?:string;scope:ReferencePromptScope;close:()=>void};
type Fetched={prompt:string;aspectRatio?:string;authored?:boolean;failed?:boolean};

const GROUPS=[['all','All types'],['environment','Environments'],['character','Characters'],['object','Objects'],['face','Faces']] as const;
/** References that own their picture; an identity shared with another has nothing of its own to make. */
export const ownReferences=(rows:readonly ImageGenRequirement[])=>rows.filter(row=>!row.identity_source);
export const missingApproval=(row:ImageGenRequirement)=>row.referenceStatus!=='approved';
/** Where an uploaded picture can go: one target per reference that owns its picture. */
export const referenceTargets=(rows:readonly ImageGenRequirement[])=>ownReferences(rows).map(row=>{const type=referenceType(row);
  return {key:'ref:'+row.id,label:`${type[0]!.toUpperCase()+type.slice(1)} · ${row.name}`,keep:true,approved:row.referenceStatus==='approved',reference:{id:row.id,type,name:row.name}};});

/** Copy a generation prompt for all, the missing, one group or one reference, and collect the approved pictures to attach with it. */
export function ReferencePromptDialog({project,rows,renderingStyle,artisticDirection,scope,close}:Props){
  const [mode,setMode]=useState(scope.mode),[group,setGroup]=useState(scope.group);
  const [fetched,setFetched]=useState<Record<string,Fetched>>({});
  const [status,setStatus]=useState(''),[quiet,setQuiet]=useState(copyIsArmed);
  const own=ownReferences(rows);
  const single=scope.id?own.find(row=>row.id===scope.id):undefined;
  const chosen=single?[single]:own.filter(row=>(group==='all'||referenceType(row)===group)&&(mode==='counted'?!!scope.ids?.includes(row.id):mode==='all'||missingApproval(row)));
  // A face is made from its character, so it comes after everything else.
  chosen.sort((a,b)=>Number(!!a.face_of)-Number(!!b.face_of));
  const ids=chosen.map(row=>row.id).join('|');
  useEffect(()=>{
    let live=true;
    for(const row of chosen)if(!fetched[row.id])void request<{positive:string;negative:string;aspectRatio?:string;authored?:boolean}>('/asset-list/'+row.id+'/external-prompt?profile=universal')
      .then(result=>{if(live)setFetched(old=>({...old,[row.id]:{prompt:externalClipboardText(result.positive,result.negative,'universal'),aspectRatio:result.aspectRatio,authored:result.authored}}));})
      .catch(()=>{if(live)setFetched(old=>({...old,[row.id]:{prompt:'',failed:true}}));});
    return()=>{live=false;};
  },[ids]);

  const loading=chosen.some(row=>!fetched[row.id]);
  const usable=(row:ImageGenRequirement)=>!!fetched[row.id]?.prompt&&fetched[row.id]?.authored!==false;
  const skipped=chosen.filter(row=>fetched[row.id]&&!usable(row)).map(row=>`${row.name}: ${fetched[row.id]?.failed?'its prompt could not be loaded':'no authored reference description'}`);
  const file=(row:ImageGenRequirement)=>referenceRequestFile(project.id,{id:row.id,name:row.name,type:referenceType(row)});
  // Approved pictures that are not being remade are offered as consistency attachments, each under its own filename.
  const used=new Set<string>();
  const approved=own.filter(row=>!missingApproval(row)&&!!row.chosen_asset_id&&!chosen.includes(row)).map(row=>{
    const base=referenceFileName(row.name,(row as {chosenMime?:string|null}).chosenMime);
    let name=base;for(let n=2;used.has(name.toLowerCase());n++)name=base.replace(/(\.[^.]+)$/,`-${n}$1`);
    used.add(name.toLowerCase());
    return {row,name,type:referenceType(row)};
  });
  const requests:ReferenceRequest[]=chosen.filter(usable).map(row=>{
    const body=row.face_of?own.find(other=>other.id===row.face_of):undefined;
    const after=body?chosen.filter(usable).findIndex(other=>other.id===body.id):-1;
    return {id:row.id,name:row.name,type:referenceType(row),file:file(row),prompt:fetched[row.id]!.prompt,aspectRatio:fetched[row.id]!.aspectRatio,
      dependencies:body?after>=0?`Generate after REFERENCE ${after+1} and match that accepted picture of ${body.name}.`:`Match the approved picture of ${body.name}.`:undefined};
  });
  const prompt=loading?'':referenceSetPrompt(requests,{projectId:project.id,projectName:project.title,renderingStyle,artisticDirection,
    approved:approved.map(item=>({file:item.name,name:item.row.name,type:item.type}))});

  useEffect(()=>dropArmedCopy,[]);
  const requested=requests.length;
  useEffect(()=>{
    if(loading)return;
    if(!requested){dropArmedCopy();setQuiet(false);return;}
    void copyArmed(prompt)?.then(copied=>{
      if(copied){close();return;}
      setQuiet(false);setStatus('Tap Copy prompt to copy it.');
    });
  },[loading,requested,prompt]);
  async function copy(){
    try{await copyText(prompt);setStatus(`Copied the prompt for ${requests.length} ${requests.length===1?'reference':'references'}.`);}
    catch{setStatus('The clipboard is not available here. Select the text below and copy it by hand.');}
  }
  async function download(){
    setStatus('Preparing download…');
    try{
      const files=await Promise.all(approved.map(async item=>{
        const response=await fetch('/api/assets/'+encodeURIComponent(item.row.chosen_asset_id!),{headers:{'X-Wanderer':'1'}});
        if(!response.ok)throw new Error(item.row.name+' could not be downloaded.');
        return {name:item.name,bytes:new Uint8Array(await response.arrayBuffer())};
      }));
      const url=URL.createObjectURL(new Blob([zipFiles(files)],{type:'application/zip'})),link=document.createElement('a');
      link.href=url;link.download=projectSuffix(project.id)+'-approved-references.zip';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
      setStatus(`Downloaded ${files.length} approved ${files.length===1?'reference':'references'}.`);
    }catch(e){setStatus((e as Error).message);}
  }

  if(quiet)return null;
  return <Popup title={single?'Reference prompt · '+single.name:'Reference prompt'} onClose={close}>
    <div className="reference-prompt-dialog">
      {!single&&<div className="reference-prompt-scope">
        <label>Which<select value={mode} onChange={event=>setMode(event.target.value as ReferencePromptScope['mode'])}>{scope.ids&&<option value="counted">Missing in this view only</option>}<option value="all">All references</option><option value="missing">Missing approval only</option></select></label>
        <label>Type<select value={group} onChange={event=>setGroup(event.target.value as typeof group)}>{GROUPS.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
      </div>}
      {loading?<Progress label="Preparing reference prompts…"/>:<p>{requests.length} {requests.length===1?'reference':'references'} requested.{mode==='all'&&!single?' Approved pictures stay as they are; new versions upload as candidates.':''}</p>}
      {skipped.length>0&&<p role="alert" className="warn-text">Left out. {skipped.join('; ')}.</p>}
      <textarea readOnly aria-label="Reference prompt text" rows={10} value={prompt}/>
      <div className="reference-prompt-actions">
        <button type="button" className="primary" disabled={!prompt} onClick={()=>void copy()}>Copy prompt</button>
        <button type="button" disabled={!approved.length} onClick={()=>void download()}>Download approved references ({approved.length})</button>
      </div>
      <p role="status">{status}</p>
    </div>
  </Popup>;
}
