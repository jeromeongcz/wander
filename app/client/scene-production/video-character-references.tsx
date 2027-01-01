import {useEffect,useMemo,useState} from 'react';
import {Users} from 'lucide-react';
import {choices,StickPreview} from '../stick-references.tsx';
import type {ReferenceDesk} from '../production-references.tsx';
import type {Draft} from '../../shared/creative.ts';
import {castHints,peopleOf} from '../../shared/stick/hints.mjs';
import {drawsPeople} from '../../shared/stick/build.mjs';
import {request} from '../api.ts';
import {Progress} from '../progress.tsx';
import {runLifecycle} from '../action-lifecycle.ts';
import type {Production} from './use-production.ts';

type Selection={source:string;label:string};
type References={version:string;characters:{id:string;name:string}[];library:{id:string;name:string}[];selections:Record<string,Selection>};
type Design=NonNullable<Draft['stickDesigns']>['characters'][number];

/** Choose the video look independently of the original scene design. */
export function VideoCharacterReferences({production,references}:{production:Production;references?:ReferenceDesk}){
  const [open,setOpen]=useState(false),[data,setData]=useState<References>(),[error,setError]=useState('');
  const {project,setWork,setPreview,refresh,busy}=production;
  useEffect(()=>{
    if(!open)return;
    let live=true,reading=true;
    setWork('Reading character references');
    request<References>('/projects/'+project.id+'/sequences/video-characters').then(x=>{if(live){setData(x);setError('');}},e=>{if(live)setError(e.message);}).finally(()=>{reading=false;if(live)setWork('');});
    return()=>{live=false;if(reading)setWork('');};
  },[open,project.id]);
  const save=(target:string,source:string|null)=>{
    if(!data)return;
    void runLifecycle({begin:()=>{setWork('Saving character look');setError('');},fail:setError,end:()=>setWork('')},async()=>{
      const next=await request<References>('/projects/'+project.id+'/sequences/video-characters',{version:data.version,target,source});
      setData(next);setPreview(null);refresh();
    },'The character look could not be saved.');
  };
  return <details className="soft-details" onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary><Users size={15} aria-hidden="true"/> Character References</summary>
    {open&&<div className="form">
      <p className="muted">Choose a different look for a character across the assembled video. The scene designs and dialogue stay unchanged. Uploaded video clips keep their original appearance.</p>
      {error&&<p className="error" role="alert">{error}</p>}
      {!data&&!error&&<Progress label="Reading character references"/>}
      {data?.characters.length===0&&<p className="muted">There are no characters in this plan.</p>}
      {data?.characters.map(c=><CharacterChoice key={c.id} character={c} data={data} references={references} style={production.sheet?.renderingStyle??'Cinematic Cartoon'} format={project.format} disabled={busy} save={save}/>)}
    </div>}
  </details>;
}

function CharacterChoice({character,data,references,style,format,disabled,save}:{character:{id:string;name:string};data:References;references?:ReferenceDesk;style:string;format:string;disabled:boolean;save:(id:string,source:string|null)=>void}){
  const current=data.selections[character.id]?.source??'';
  const [choice,setChoice]=useState(current),[library,setLibrary]=useState<Design|null>(null),[problem,setProblem]=useState('');
  useEffect(()=>{setChoice(current);},[current]);
  useEffect(()=>{
    setLibrary(null);setProblem('');
    if(!choice.startsWith('library:'))return;
    let live=true;
    request<{design:Design}>('/stick-library/'+encodeURIComponent(choice.slice(8))).then(x=>{if(live)setLibrary(x.design);},()=>{if(live)setProblem('This saved reference could not be read.');});
    return()=>{live=false;};
  },[choice]);
  const looks=useMemo(()=>{
    const seen=new Set<number>();
    return [...choices(style,true),...choices(style,false)].flatMap(g=>{
      const list=g.looks.filter(l=>{if(l.head!==undefined||seen.has(l.n))return false;seen.add(l.n);return true;});
      return list.length?[{title:g.title,looks:list}]:[];
    });
  },[style]);
  const draft=references?.document.draft,base=draft?.stickDesigns??{characters:[],models:[],movements:[],effects:[],approved:{}};
  const sceneId=choice.startsWith('scene:')?choice.slice(6):'',previewId=sceneId||character.id;
  const shown=useMemo(()=>{
    const result={...base,cast:draft?.characters.map(c=>c.identity?.id),hints:castHints(draft?.characters??[]),...(drawsPeople(style)?{people:peopleOf(style,draft?.characters??[])}:{})};
    if(!choice.startsWith('look:')&&!choice.startsWith('library:'))return result;
    const {[character.id]:_look,...looks}=base.looks??{},{[character.id]:_head,...heads}=base.heads??{},{[character.id]:_hair,...hairs}=base.hairs??{};
    return {...result,heads,hairs,looks:choice.startsWith('look:')?{...looks,[character.id]:Number(choice.slice(5))}:looks,
      characters:[...base.characters.filter(c=>c.id!==character.id),...(library&&choice.startsWith('library:')?[{...library,id:character.id}]:[])]};
  },[base,draft,style,choice,character.id,library]);
  const canPreview=!!draft&&!!choice&&(!choice.startsWith('library:')||!!library);
  return <div className="ref-tile">
    <strong>{character.name}</strong>
    <small className="muted">{data.selections[character.id]?'Video look · '+data.selections[character.id]!.label:'Using the scene look'}</small>
    <label>Character look<select value={choice} disabled={disabled} onChange={e=>setChoice(e.target.value)}>
      <option value="">Use scene look</option>
      {current&&!data.characters.some(c=>'scene:'+c.id===current)&&!data.library.some(c=>'library:'+c.id===current)&&!looks.some(g=>g.looks.some(l=>'look:'+l.n===current))&&<option value={current}>Saved selection</option>}
      <optgroup label="Scene characters">{data.characters.map(c=><option key={c.id} value={'scene:'+c.id}>{c.name}</option>)}</optgroup>
      {!!data.library.length&&<optgroup label="My library">{data.library.map(c=><option key={c.id} value={'library:'+c.id}>{c.name}</option>)}</optgroup>}
      {looks.map(g=><optgroup key={g.title} label={g.title}>{g.looks.map(l=><option key={l.n} value={'look:'+l.n}>{l.name}</option>)}</optgroup>)}
    </select></label>
    {canPreview&&<StickPreview kind="character" designs={shown} id={previewId} style={style} label={character.name} format={format}/>}
    {problem&&<p role="alert" className="error">{problem}</p>}
    <button type="button" disabled={disabled||(!choice&&!current)||!!problem||(choice.startsWith('library:')&&!library)} onClick={()=>save(character.id,choice||null)}>{choice===current&&choice?'Refresh look':choice?'Apply look':'Restore scene look'}</button>
  </div>;
}
