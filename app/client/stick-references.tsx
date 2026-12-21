import { Popup } from './popup.tsx';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Package, Sparkles } from 'lucide-react';
import type { Draft } from '../shared/creative.ts';
import { drawStage } from '../shared/stick/draw.ts';
import { designKey } from '../shared/stick/designs.mjs';
import { effectKinds, effectFor } from '../shared/stick/effects.mjs';
import { request } from './api.ts';
import { runLifecycle } from './action-lifecycle.ts';
import { Progress } from './progress.tsx';

type Kind='character'|'object'|'place'|'effect';
type Design={id:string};
const kindLabel:Record<Kind,string>={character:'Character',object:'Object',place:'Environment',effect:'Effect'};
export function StickPreview({kind,designs,id,style,label,width=320}:{kind:Kind;designs:NonNullable<Draft['stickDesigns']>;id:string;style:string;label:string;width?:number}){
  const canvas=useRef<HTMLCanvasElement>(null),[failed,setFailed]=useState('');
  useEffect(()=>{
    const context=canvas.current?.getContext('2d');
    if(!context)return;
    const stage={environment:'stage',effect:kind==='effect'?id:'none',camera:'static',
      actors:kind==='character'?[{id,x:0,face:1,scale:1,color:'#d5a64e'}]:[],
      objects:kind==='object'?[{id:'preview',model:id,x:0,y:0,scale:1,face:1}]:[],
      ...(kind==='place'?{place:id}:{})};
    try{drawStage(context,width,width*3/4,{seconds:4,stick:{stage,designs,style}} as unknown as Parameters<typeof drawStage>[3],1);setFailed('');}
    catch(e){setFailed(e instanceof Error?e.message:'This reference could not be drawn.');}
  },[kind,designs,id,style]);
  return <><canvas ref={canvas} width={width} height={width*3/4} role="img" aria-label={label+' reference'} style={{width:'100%',maxWidth:width,borderRadius:8}}/>{failed&&<p className="message" role="alert">{failed}</p>}</>;
}
export function StickReferences({draft,change,style,design,projectId}:{projectId:string;draft:Draft;change:(next:Draft)=>void;style:string;design:(ids:string[],instruction:string)=>void}){
  const [notes,setNotes]=useState<Record<string,string>>({});
  const targets=[
    ...draft.characters.flatMap(c=>c.identity?[{id:c.identity.id,name:c.name,kind:'character' as Kind}]:[]),
    ...(draft.props??[]).map(p=>({id:p.id,name:p.name,kind:'object' as Kind})),
    ...draft.environments.flatMap(e=>e.identity?[{id:'place-'+e.identity.id,name:e.name,kind:'place' as Kind}]:[]),
  ];
  const designs=draft.stickDesigns??{characters:[],models:[],movements:[],effects:[],approved:{}};
  // The cast order picks each built-in look, the same way the shots do. It is for drawing only and is never saved.
  const shownDesigns=useMemo(()=>({...designs,cast:draft.characters.map(c=>c.identity?.id)}),[draft]);
  const effects=designs.effects as {id:string;name:string;kind:string}[];
  const found=(id:string):Design|undefined=>[...designs.characters,...designs.models,...effects].find(d=>d.id===id);
  const [busy,setBusy]=useState(''),[message,setMessage]=useState(''),[enlarged,setEnlarged]=useState('');
  const save=(id:string,name:string)=>void runLifecycle({begin:()=>{setBusy('Saving '+name+' to the library');setMessage('');},fail:setMessage,end:()=>setBusy('')},async()=>{
    await request('/stick-library',{projectId,designId:id});
    setMessage(name+' saved to the library, as last saved in the plan.');
  },'The design could not be saved to the library.');
  const removeEffect=(id:string)=>change({...draft,stickDesigns:{...designs,effects:effects.filter(e=>e.id!==id)}});
  const missing=targets.filter(t=>!found(t.id)).map(t=>t.id);
  const approve=(id:string,key:string|null)=>{
    const approved={...designs.approved};
    if(key)approved[id]=key;else delete approved[id];
    change({...draft,stickDesigns:{...designs,approved}});
  };
  return <section className="vi-group"><div className="vi-group-head"><h3>Three.js references</h3><span className="chip">{targets.length-missing.length} of {targets.length} designed</span><span className="vi-spacer"/>
    {!!missing.length&&<button type="button" className="ai-button" onClick={()=>design(missing.slice(0,24),'')}><Sparkles size={15}/> Design missing references</button>}</div>
    <label>Add atmosphere effect<select value="" onChange={e=>{const added=effectFor(e.target.value);if(added)change({...draft,stickDesigns:{...designs,effects:[...effects,added]}});}}>
      <option value="" disabled>Choose an effect</option>{effectKinds.filter(k=>!effects.some(e=>e.kind===k)).map(k=><option key={k} value={k}>{k}</option>)}</select></label>
    {busy&&<Progress label={busy}/>}{message&&<p className="message" role="status">{message}</p>}
    <small className="muted">Drawn from shapes in the project’s artwork style. Approve each one before you approve the shots that use it. An undesigned character uses the built-in stickman.</small>
    <div className="ref-gallery">{[...targets,...effects.map(e=>({id:e.id,name:e.name,kind:'effect' as Kind}))].map(t=>{
      const current=found(t.id),approved=!!current&&designs.approved[t.id]===designKey(current);
      // An undesigned character is drawn anyway, as the built-in figure; other things have nothing to show yet.
      return <div className="ref-tile" key={t.id} role="group" aria-label={t.name}>
        {current||t.kind==='character'?<button type="button" className="ref-zoom" aria-label={'Enlarge '+t.name} onClick={()=>setEnlarged(t.id)}><StickPreview kind={t.kind} designs={shownDesigns} id={t.id} style={style} label={t.name}/></button>:<span className="ref-blank" aria-hidden="true"><Package size={28}/></span>}
        <span className="ref-kind">{kindLabel[t.kind]}</span><strong>{t.name}</strong><span className={'vi-pill '+(approved?'approved':'draft')}>{current?(approved?'approved':'draft'):'not designed'}</span>
        <div className="ref-actions">
          {current&&<input maxLength={500} value={notes[t.id]??''} aria-label={'Change request for '+t.name} placeholder="Change request" onChange={e=>setNotes({...notes,[t.id]:e.target.value})}/>}
          <button type="button" className="ai-button" onClick={()=>design([t.id],current?notes[t.id]??'':'')}><Sparkles size={15}/> {!current?'Design':notes[t.id]?.trim()?'Refine':'Regenerate'}</button>
          {current&&<button type="button" className={approved?'subtle':'primary'} onClick={()=>approve(t.id,approved?null:designKey(current))}><Check size={15}/> {approved?'Revoke':'Approve'}</button>}
          {current&&<button type="button" disabled={!!busy} onClick={()=>save(t.id,t.name)}>Save to library</button>}
          {t.kind==='effect'&&<button type="button" className="subtle" onClick={()=>removeEffect(t.id)}>Remove</button>}
        </div>
      </div>;
    })}</div>
    {targets.concat(effects.map(e=>({id:e.id,name:e.name,kind:'effect' as Kind}))).filter(t=>t.id===enlarged).map(t=><Popup key={t.id} title={t.name} onClose={()=>setEnlarged('')}>
      <div className="ref-large"><StickPreview kind={t.kind} designs={shownDesigns} id={t.id} style={style} label={t.name} width={1280}/></div>
    </Popup>)}
  </section>;
}
