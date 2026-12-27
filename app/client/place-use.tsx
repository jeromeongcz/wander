import {useState} from 'react';
import {Check,Plus,X} from 'lucide-react';
import {added,centreOf,changed,faces,seatKinds,thingKinds,usable,type Point,type Seat,type Thing,type Top,type Use,type UseKind} from '../shared/stick/furnish.mjs';
import type {PlaceView} from '../shared/stick/views.mjs';
import type {Handle,Mark} from './view-picture.tsx';

type Found=Seat|Top|Thing;
export type Outline='none'|'surface'|'front';
const groups:[UseKind,string][]=[['seats','Seats'],['tables','Tables and tops'],['things','Things on them']];
const looks:Record<string,string>={left:'Left',right:'Right',front:'Toward us',back:'Away from us'},stateNames={sure:'Certain',check:'Needs your check',approved:'Approved',rejected:'Not used'} as const;
const thingNames:Record<string,string>={mug:'Mug or cup',plate:'Plate',cover:'Food cover',food:'Food',vase:'Vase or plant',other:'Something else'};
export const allOf=(use:Use)=>groups.flatMap(([kind])=>(use[kind] as Found[]).map(found=>({kind,found})));
export const toCheck=(use:Use)=>allOf(use).filter(({found})=>found.state==='check').length;
const boxPoints=([a,b,c,d]:number[]):Point[]=>[[a!,b!],[c!,b!],[c!,d!],[a!,d!]];
/** Every seat, top and thing as an outline on the picture. */
export const marksOf=(use:Use,active:string):Mark[]=>allOf(use).flatMap(({kind,found}):Mark[]=>[{id:found.id,points:'surface' in found?found.surface:boxPoints(found.box),state:found.state,active:found.id===active,thing:kind==='things'},
  ...('front' in found&&found.front&&found.id===active?[{id:found.id,points:found.front,state:'front',active:true}]:[])]);
/** What can be dragged: the one that is picked, by its middle and its points. The others are picked by their outline or from the list, so points do not cover the picture. */
export function handlesOf(use:Use,active:string,outline:Outline):Handle[]{
  return allOf(use).filter(({found})=>found.id===active).flatMap(({kind,found}):Handle[]=>{
    const [x,y]=centreOf(kind,found),own:Handle={id:found.id,name:found.name,x,y,kind:found.state==='check'?'check':found.state==='rejected'?'off':'thing'};
    const line=(id:string,name:string,[px,py]:Point):Handle=>({id:`${found.id}|${id}`,name,x:px,y:py,kind:'line'}),points=outline==='front'?(found as Seat).front:outline==='surface'&&'surface' in found?found.surface:undefined;
    if(points)return points.map((p,i)=>line(outline+'.'+i,`Corner ${i+1}`,p));
    return [own,...('foot' in found?[line('foot','Feet of the seat',found.foot),...(found.capacity>1?[line('from','Left end',found.from),line('to','Right end',found.to)]:[])]:'grip' in found?[line('grip','Where a hand takes it',found.grip),line('base','Where it stands',found.base)]:[])];
  });
}
const put=(use:Use,kind:UseKind,found:Found):Use=>({...use,[kind]:(use[kind] as Found[]).some(r=>r.id===found.id)?(use[kind] as Found[]).map(r=>r.id===found.id?found:r):[...use[kind],found]});
const byHand={hand:true,state:'approved' as const};
/** One of those points was dragged. */
export function moveUse(view:PlaceView,use:Use,handle:string,to:{x:number;y:number}):Use{
  const [id,point]=handle.split('|'),own=allOf(use).find(r=>r.found.id===id);if(!own)return use;const {kind,found}=own;
  if(!point){const [x,y]=centreOf(kind,found);return put(use,kind,changed(view,kind,found,{dx:to.x-x,dy:to.y-y}));}
  const [key,n]=point.split('.') as [string,string|undefined],p:Point=[to.x,to.y];
  return put(use,kind,{...found,...byHand,[key]:n===undefined?p:(found as unknown as Record<string,Point[]>)[key]!.map((q,i)=>i===Number(n)?p:q)} as Found);
}

/** Look over what Wander found in a view: where people can sit, what things can rest on, and what hands can take. */
export function PlaceUse({view,use,active,outline,shown,busy,change,pick,setOutline,show}:{view:PlaceView;use:Use;active:string;outline:Outline;shown:boolean;busy:boolean;change:(use:Use)=>void;pick:(id:string)=>void;setOutline:(outline:Outline)=>void;show:(on:boolean)=>void}){
  const all=allOf(use),own=all.find(r=>r.found.id===active)??all[0],waiting=toCheck(use),[top,setTop]=useState('');
  const add=(kind:UseKind)=>{const on=use.tables.find(t=>t.id===top)??use.tables.find(t=>t.kind==='table')??use.tables[0];const made=added({...view,use},kind,on);change(put(use,kind,made));pick(made.id);setOutline('none');};
  const adding=<div className="inline"><button type="button" disabled={busy} onClick={()=>add('seats')}><Plus size={15}/> Seat</button><button type="button" disabled={busy} onClick={()=>add('tables')}><Plus size={15}/> Table</button><button type="button" disabled={busy||!use.tables.some(t=>t.item)} onClick={()=>add('things')}><Plus size={15}/> Thing on a table</button></div>;
  if(!own)return <><p className="muted">No seat, table or thing was found in this view. Add them where they are drawn, so people can sit and take things here.</p>{adding}</>;
  const {kind,found}=own,seat=kind==='seats'?found as Seat:null,thing=kind==='things'?found as Thing:null,set=(next:Partial<Seat>|Partial<Top>|Partial<Thing>)=>change(put(use,kind,{...found,...next} as Found)),alter=(by:{size?:number;turn?:number})=>change(put(use,kind,changed({...view,use},kind,found,by)));
  return <>
    <p role="status" className={waiting?'warn-text':'muted'}>{waiting?`${waiting} ${waiting===1?'needs':'need'} your check. Until then nobody sits on ${waiting===1?'it':'them'} or takes ${waiting===1?'it':'them'}.`:'Everything here is certain or was checked by you.'}</p>
    <label>Seat, table or thing<select aria-label="Seat, table or thing" value={found.id} onChange={e=>{pick(e.target.value);setOutline('none');}}>{groups.map(([group,label])=>use[group].length>0&&<optgroup key={group} label={label}>{(use[group] as Found[]).map(r=><option key={r.id} value={r.id}>{(r.state==='check'?'? ':r.state==='rejected'?'× ':'✓ ')+r.name}</option>)}</optgroup>)}</select></label>
    <p className={'use-state '+found.state}><strong>{stateNames[found.state]}</strong> <span>{found.hand?'Set by you':`${Math.round(found.sure*100)}% sure`}. {found.how.join('. ')}.</span></p>
    <div className="inline">
      <button type="button" className={usable(found)?'':'primary'} disabled={busy||found.state==='approved'} onClick={()=>set({state:'approved'})}><Check size={15}/> Approve</button>
      <button type="button" disabled={busy||found.state==='rejected'} onClick={()=>set({state:'rejected'})}><X size={15}/> {seat?'Not a seat':thing?'Leave it alone':'Not a table'}</button></div>
    <label>Name<input value={found.name} maxLength={80} onChange={e=>set({name:e.target.value,...byHand})}/></label>
    {seat&&<><label>Kind<select value={seat.kind} onChange={e=>set({kind:e.target.value as Seat['kind'],...byHand})}>{seatKinds.map(k=><option key={k} value={k}>{k[0]!.toUpperCase()+k.slice(1)}</option>)}</select></label>
      <label>Whoever sits here looks<select aria-label="Whoever sits here looks" value={seat.face} onChange={e=>set({face:e.target.value as Seat['face'],...byHand})}>{faces.map(f=><option key={f} value={f}>{looks[f]}</option>)}</select></label>
      <label>Room for<select aria-label="Room for" value={seat.capacity} onChange={e=>{const n=Number(e.target.value),[x1,y]=seat.from,[x2]=seat.to;set({capacity:n,...byHand,...(n>1&&x2-x1<.2?{from:[x1-.6,y] as Point,to:[x2+.6,seat.to[1]] as Point}:{})});}}>{[1,2,3,4,5,6].map(n=><option key={n} value={n}>{n===1?'1 person':n+' people'}</option>)}</select></label>
      <label className="checkline"><input type="checkbox" checked={shown} onChange={e=>show(e.target.checked)}/> Show somebody on it</label></>}
    {thing&&<><label>Kind<select value={thing.kind} onChange={e=>set({kind:e.target.value,moves:['mug','plate','food'].includes(e.target.value),...byHand})}>{thingKinds.map(k=><option key={k} value={k}>{thingNames[k]??k}</option>)}</select></label>
      <label className="checkline"><input type="checkbox" checked={thing.moves} onChange={e=>set({moves:e.target.checked,...byHand})}/> A hand can lift it</label>
      {!thing.shapes.length&&<p role="alert" className="warn-text">Nothing is drawn inside this box. Move or resize it until it covers the thing.</p>}</>}
    <div className="inline" role="group" aria-label="Size and turn"><button type="button" onClick={()=>alter({size:.92})}>Smaller</button><button type="button" onClick={()=>alter({size:1/.92})}>Larger</button>{!thing&&<><button type="button" onClick={()=>alter({turn:.06})}>Turn left</button><button type="button" onClick={()=>alter({turn:-.06})}>Turn right</button></>}</div>
    {!thing&&<div className="inline" role="group" aria-label="Outline"><button type="button" aria-pressed={outline==='surface'} onClick={()=>setOutline(outline==='surface'?'none':'surface')}>Move its corners</button>
      {seat&&(seat.front?<><button type="button" aria-pressed={outline==='front'} onClick={()=>setOutline(outline==='front'?'none':'front')}>Edge in front</button><button type="button" onClick={()=>{const {front:_front,...rest}=seat;change(put(use,kind,{...rest,...byHand}));setOutline('none');}}>Remove that edge</button></>
        :<button type="button" disabled={!seat.item} onClick={()=>{const [x,y]=seat.from;set({front:([[x-.5,y-.4],[x,y-.4],[x,y+.4],[x-.5,y+.4]] as Point[]),...byHand});setOutline('front');}}>Add an edge in front</button>)}</div>}
    {seat&&<small className="muted">An edge in front, such as an armrest, is drawn over whoever sits there. The low blue point is the floor under the seat.</small>}
    <div role="group" aria-label="Add what is missing"><small className="muted">Something missing?</small>{adding}
      {use.tables.filter(t=>t.item).length>1&&<label>New things go on<select aria-label="New things go on" value={top||use.tables.find(t=>t.kind==='table')?.id||use.tables[0]!.id} onChange={e=>setTop(e.target.value)}>{use.tables.filter(t=>t.item).map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>}</div>
  </>;
}
