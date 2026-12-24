import {useState} from 'react';
import {FileText,Plus,Trash2} from 'lucide-react';
import {readability,readingSeconds,validateInserts,type Insert} from '../../shared/stick/inserts.mjs';
import {chatLooks} from '../../shared/stick/chat-apps.mjs';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ins=Insert&Record<string,any>;
type Row=Record<string,string>;
export type InsertReview={kept:boolean;reason?:string;yours?:Ins[];proposed:Ins[]};
const names:Record<string,string>={document:'Document',phone:'Phone',sign:'Sign',card:'Card',notebook:'Notebook page',calendar:'Calendar'};
const days=(v:string)=>v.split(/[^0-9]+/).filter(Boolean).map(Number).slice(0,4);
const blank=(seconds:number):Ins=>({preset:'document',presentation:'overlay',purpose:'',start:0,duration:Math.min(4,seconds),title:'',rows:[{label:'',value:''}]});

/** The checks a person needs before saving: the same validator the server runs, plus how it reads on a phone. */
export function insertProblems(o:Ins,seconds:number,modelIds:string[]):{problems:string[];warnings:string[];seconds:number}{
  try{
    const [clean]=validateInserts([o],{seconds,title:'this shot',modelIds})??[];
    const sizes=[[390,219],[390,693]].map(([w,h])=>readability(clean!,w!,h!));
    return {problems:[...new Set(sizes.flatMap(r=>r.problems))],warnings:[...new Set(sizes.flatMap(r=>r.warnings))],seconds:readingSeconds(clean!)};
  }catch(e){return {problems:[(e as Error).message.replace(/^Shot [^:]*: insert /,'')],warnings:[],seconds:0};}
}

/** Presets and their fields for the drawn papers, phones, signs and cards shown over a shot. The custom drawing editor is not part of this release. */
export function StickInsertsEditor({inserts,seconds,busy,models,review,onChange}:{inserts:Ins[];seconds:number;busy:boolean;models:{id:string;name?:string}[];review?:InsertReview;onChange:(next:Ins[])=>void}){
  const [fresh,setFresh]=useState(-1);
  const set=(at:number,change:Partial<Ins>)=>onChange(inserts.map((o,i)=>i===at?{...o,...change}:o));
  const text=(label:string,value:string|undefined,change:(v:string)=>void,max=80)=><label>{label}<input type="text" maxLength={max} value={value??''} disabled={busy} onChange={e=>change(e.target.value)}/></label>;
  const num=(label:string,value:number,change:(v:number)=>void)=><label>{label}<input type="number" step={.5} min={0} value={value} disabled={busy} onChange={e=>change(Number(e.target.value))}/></label>;
  const pick=(label:string,value:string,options:[string,string][],change:(v:string)=>void)=><label>{label}<select value={value} disabled={busy} onChange={e=>change(e.target.value)}>{options.map(([v,t])=><option key={v} value={v}>{t}</option>)}</select></label>;
  const list=(at:number,key:'rows'|'messages'|'comments',label:string,fields:[string,string,[string,string][]?][],make:()=>Row,max:number)=>{
    const items=(inserts[at]![key]??[]) as Row[];
    return <fieldset className="insert-list"><legend>{label}</legend>
      {items.map((row,i)=><div className="stage-fields" key={i}>
        {fields.map(([field,fieldLabel,options])=>options?pick(`${fieldLabel} ${i+1}`,row[field]??options[0]![0],options,v=>set(at,{[key]:items.map((x,j)=>j===i?{...x,[field]:v}:x)})):
          text(`${fieldLabel} ${i+1}`,row[field],v=>set(at,{[key]:items.map((x,j)=>j===i?{...x,[field]:v}:x)}),140))}
        <button type="button" className="stage-remove" aria-label={`Remove ${label.toLowerCase()} ${i+1}`} disabled={busy} onClick={()=>set(at,{[key]:items.filter((_,j)=>j!==i)})}><Trash2 size={15} aria-hidden="true"/></button>
      </div>)}
      {items.length<max&&<button type="button" className="stage-add" disabled={busy} onClick={()=>set(at,{[key]:[...items,make()]})}><Plus size={15} aria-hidden="true"/>Add {label.toLowerCase().replace(/s$/,'')}</button>}
    </fieldset>;
  };
  return <section className="stage-card" aria-label="Inserts">
    <h4><FileText size={16} aria-hidden="true"/>Inserts <small className="muted">a paper, phone, sign or card over the shot</small></h4>
    {review&&<div role="status" className="stage-warnings insert-review">
      {review.kept?<p>This scene was planned again. Your edited inserts were kept. The new plan proposed {review.proposed.length?review.proposed.map(p=>`“${p.purpose}”`).join(', '):'no inserts'}.</p>
        :<p>This scene was planned again, and your edited inserts no longer fit it: {review.reason}. They are not applied.</p>}
      <div className="stage-save">
        {review.proposed.length>0&&<button type="button" disabled={busy} onClick={()=>onChange(review.proposed)}>Use the new plan’s inserts</button>}
        {!review.kept&&review.yours&&<button type="button" disabled={busy} onClick={()=>onChange(review.yours!)}>Bring back my inserts</button>}
      </div></div>}
    {inserts.map((o,i)=>{
      const {problems,warnings,seconds:needs}=insertProblems(o,seconds,models.map(m=>m.id));
      return <details className="stage-fold stage-action" key={i} open={i===fresh}>
        <summary><span><strong>{o.purpose||'New insert'}</strong><small>{names[o.preset]??o.preset} · {o.start}s to {Math.round((o.start+o.duration)*10)/10}s{o.edited?' · edited by you':''}</small></span></summary>
        <div className="stage-fields">
          {text('Why it is here',o.purpose,purpose=>set(i,{purpose}),120)}
          {pick('Kind',o.preset,Object.entries(names),preset=>set(i,{preset,...(['notebook','calendar'].includes(preset)?{presentation:'fullFrame' as const}:{}),...(preset==='calendar'&&!o.month?{month:1}:{})}))}
          {pick('Shown',o.presentation,[['overlay','Over the scene'],['fullFrame','Full frame']],presentation=>set(i,{presentation:presentation as Ins['presentation']}))}
          {num('Starts (s)',o.start,start=>set(i,{start}))}
          {num('Lasts (s)',o.duration,duration=>set(i,{duration}))}
        </div>
        {o.preset==='document'&&<>
          <div className="stage-fields">{text('Title',o.title,title=>set(i,{title}))}{text('Stamp',o.stamp,stamp=>set(i,{stamp}),40)}</div>
          {list(i,'rows','Rows',[['label','Label'],['value','Value']],()=>({label:'',value:''}),6)}
          {text('Note under the rows',o.text,t=>set(i,{text:t}),240)}</>}
        {o.preset==='notebook'&&<>
          <div className="stage-fields">{text('Title',o.title,title=>set(i,{title}))}{pick('Row the hand points at',String(o.mark??''),[['','Last row'],...(o.rows??[]).map((r:Row,n:number)=>[String(n+1),r.label||'Row '+(n+1)] as [string,string])],v=>set(i,{mark:v?Number(v):undefined}))}</div>
          {list(i,'rows','Rows',[['label','Label'],['value','Value']],()=>({label:'',value:''}),6)}
          {text('Taped slip',o.text,t=>set(i,{text:t}),40)}</>}
        {o.preset==='calendar'&&<div className="stage-fields">
          {pick('Month',String(o.month??1),Array.from({length:12},(_,n)=>[String(n+1),new Date(2026,n,1).toLocaleString('en',{month:'long'})]),v=>set(i,{month:Number(v)}))}
          {num('Year',o.year??2026,year=>set(i,{year}))}{text('Name at the top',o.title,title=>set(i,{title}),20)}
          <label>Days to circle<input type="text" inputMode="numeric" placeholder="8, 15" defaultValue={(o.circles??[]).join(', ')} disabled={busy} onBlur={e=>set(i,{circles:days(e.target.value)})}/></label></div>}
        {o.preset==='card'&&<>
          <div className="stage-fields">{text('Title',o.title,title=>set(i,{title}))}{pick('Design shown',o.model??'',[['','None'],...models.map(m=>[m.id,m.name??m.id] as [string,string])],model=>set(i,{model:model||undefined}))}</div>
          {list(i,'rows','Rows',[['label','Label'],['value','Value']],()=>({label:'',value:''}),6)}</>}
        {o.preset==='sign'&&<>
          {pick('Style',o.style??'plain',[['plain','Plain board'],['banner','Banner'],['celebration','Celebration']],style=>set(i,{style}))}
          {[0,1,2,3].slice(0,Math.min(4,(o.lines?.length??1)+1)).map(n=>text(`Line ${n+1}`,o.lines?.[n],v=>{const lines=[...(o.lines??[])];lines[n]=v;set(i,{lines:lines.filter((x:string,k:number)=>x||k<n)});},60))}</>}
        {o.preset==='phone'&&<>
          {pick('Screen',o.layout??'message',[['message','Message'],['post','Social post'],['comments','Comments'],['call','Incoming call']],layout=>set(i,{layout}))}
          {(o.layout??'message')==='message'&&<>{pick('App',o.app??'',[['','Simple phone'],...Object.entries(chatLooks).map(([id,l])=>[id,l.label] as [string,string])],app=>set(i,{app:app||undefined}))}{text('Name at the top',o.title,title=>set(i,{title}))}{list(i,'messages','Messages',[['from','From',[['them','Them'],['me','Me']]],['text','Message'],['note','Small line under it']],()=>({from:'them',text:''}),8)}</>}
          {o.layout==='call'&&<div className="stage-fields">{text('Who is calling',o.title,title=>set(i,{title}),24)}{text('Line above the name',o.text,t=>set(i,{text:t}),40)}</div>}
          {o.layout==='post'&&<>{text('Author',o.author,author=>set(i,{author}))}{text('Post text',o.text,t=>set(i,{text:t}),240)}{text('Likes and shares',o.stats,stats=>set(i,{stats}))}</>}
          {o.layout==='comments'&&<>{text('Name at the top',o.title,title=>set(i,{title}))}{list(i,'comments','Comments',[['author','Name'],['text','Comment']],()=>({author:'',text:''}),6)}</>}</>}
        {problems.length>0&&<p role="alert" className="warn-text">{problems[0]}</p>}
        {!problems.length&&warnings.length>0&&<ul role="status" className="stage-warnings">{warnings.map(w=><li key={w}>{w}</li>)}</ul>}
        {!problems.length&&needs>0&&<small className="muted">Needs about {needs.toFixed(1)}s on screen to be read.</small>}
        <button type="button" className="stage-remove" aria-label={'Remove insert '+(i+1)} disabled={busy} onClick={()=>onChange(inserts.filter((_,j)=>j!==i))}><Trash2 size={15} aria-hidden="true"/>Remove insert</button>
      </details>;
    })}
    {inserts.length<6&&<button type="button" className="stage-add" disabled={busy} onClick={()=>{setFresh(inserts.length);onChange([...inserts,blank(seconds)]);}}><Plus size={15} aria-hidden="true"/>Add insert</button>}
  </section>;
}
