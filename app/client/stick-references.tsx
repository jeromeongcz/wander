import { useEffect, useRef, useState } from 'react';
import { Check, Sparkles } from 'lucide-react';
import type { Draft } from '../shared/creative.ts';
import { drawStage } from '../shared/stick/draw.ts';
import { designKey } from '../shared/stick/designs.mjs';

type Kind='character'|'object'|'place';
type Design={id:string};
function Preview({kind,designs,id,style,label}:{kind:Kind;designs:NonNullable<Draft['stickDesigns']>;id:string;style:string;label:string}){
  const canvas=useRef<HTMLCanvasElement>(null),[failed,setFailed]=useState('');
  useEffect(()=>{
    const context=canvas.current?.getContext('2d');
    if(!context)return;
    const stage={environment:'stage',effect:'none',camera:'static',
      actors:kind==='character'?[{id,x:0,face:1,scale:1,color:'#d5a64e'}]:[],
      objects:kind==='object'?[{id:'preview',model:id,x:0,y:0,scale:1,face:1}]:[],
      ...(kind==='place'?{place:id}:{})};
    try{drawStage(context,320,240,{seconds:4,stick:{stage,designs,style}} as unknown as Parameters<typeof drawStage>[3],1);setFailed('');}
    catch(e){setFailed(e instanceof Error?e.message:'This reference could not be drawn.');}
  },[kind,designs,id,style]);
  return <><canvas ref={canvas} width={320} height={240} role="img" aria-label={label+' reference'} style={{width:'100%',maxWidth:320,borderRadius:8}}/>{failed&&<p className="message" role="alert">{failed}</p>}</>;
}
export function StickReferences({draft,change,style,design}:{draft:Draft;change:(next:Draft)=>void;style:string;design:(ids:string[],instruction:string)=>void}){
  const [notes,setNotes]=useState<Record<string,string>>({});
  const targets=[
    ...draft.characters.flatMap(c=>c.identity?[{id:c.identity.id,name:c.name,kind:'character' as Kind}]:[]),
    ...(draft.props??[]).map(p=>({id:p.id,name:p.name,kind:'object' as Kind})),
    ...draft.environments.flatMap(e=>e.identity?[{id:'place-'+e.identity.id,name:e.name,kind:'place' as Kind}]:[]),
  ];
  const designs=draft.stickDesigns??{characters:[],models:[],movements:[],effects:[],approved:{}};
  const found=(id:string):Design|undefined=>[...designs.characters,...designs.models].find(d=>d.id===id);
  const missing=targets.filter(t=>!found(t.id)).map(t=>t.id);
  const approve=(id:string,key:string|null)=>{
    const approved={...designs.approved};
    if(key)approved[id]=key;else delete approved[id];
    change({...draft,stickDesigns:{...designs,approved}});
  };
  return <section className="vi-group"><div className="vi-group-head"><h3>Three.js references</h3><span className="chip">{targets.length-missing.length} of {targets.length} designed</span><span className="vi-spacer"/>
    {!!missing.length&&<button type="button" className="ai-button" onClick={()=>design(missing.slice(0,24),'')}><Sparkles size={15}/> Design missing references</button>}</div>
    <small className="muted">Drawn from shapes in the project’s artwork style. Approve each one, then save the plan. An undesigned character uses the built-in stickman.</small>
    <div className="vi-grid">{targets.map(t=>{
      const current=found(t.id),approved=!!current&&designs.approved[t.id]===designKey(current);
      return <div className="vi-card" key={t.id}><strong>{t.name}</strong> <span className={'vi-pill '+(approved?'approved':'draft')}>{current?(approved?'approved':'draft'):'not designed'}</span>
        {current&&<Preview kind={t.kind} designs={designs} id={t.id} style={style} label={t.name}/>}
        {current&&<label>Change request<input maxLength={500} value={notes[t.id]??''} placeholder="For example: taller, red scarf" onChange={e=>setNotes({...notes,[t.id]:e.target.value})}/></label>}
        <div className="vi-controls">
          <button type="button" className="ai-button" onClick={()=>design([t.id],current?notes[t.id]??'':'')}><Sparkles size={15}/> {!current?'Design':notes[t.id]?.trim()?'Refine':'Regenerate'} {t.name}</button>
          {current&&<button type="button" className={approved?'subtle':'primary'} onClick={()=>approve(t.id,approved?null:designKey(current))}><Check size={15}/> {approved?'Revoke':'Approve'}</button>}
        </div>
      </div>;
    })}</div>
  </section>;
}
