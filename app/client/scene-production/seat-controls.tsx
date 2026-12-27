import {Armchair} from 'lucide-react';
import {faces,placesOf,usable,useOf} from '../../shared/stick/furnish.mjs';
import type {Match,PlaceView} from '../../shared/stick/views.mjs';
import type {Stage} from './stick-stage-editor.tsx';

export type Stand={id:string;x:number;y:number;seat?:string;n?:number};
const looks:Record<string,string>={left:'Left',right:'Right',front:'Toward us',back:'Away from us'};
export const sits=(stage:Stage,id:string)=>stage.actions.some(a=>a.subject===id&&a.kind==='sit');
/** They sit down after they walked in, and from the start when they do not walk. */
const sitting=(stage:Stage,id:string)=>{const start=Math.max(0,...stage.actions.filter(a=>a.subject===id&&['walk','run'].includes(a.kind)).map(a=>a.start+a.duration));return {subject:id,kind:'sit',start,duration:start?.8:.5};};
/** Every place on a seat people may take, with its place in the picture. */
export const openSeats=(view:PlaceView)=>useOf(view).seats.filter(usable).flatMap(seat=>placesOf(view,seat).map(p=>({...p,name:seat.name+(seat.capacity>1?`, place ${p.n+1}`:'')})));
/** Somebody who sits is moved from seat to seat, never beside one: the nearest free one takes them. */
export function seatNear(view:PlaceView,stands:Stand[],id:string,to:{x:number;y:number}){
  return openSeats(view).filter(p=>!stands.some(s=>s.id!==id&&s.seat===p.seat&&s.n===p.n)).map(p=>({p,far:Math.min(Math.hypot(p.x-to.x,p.y-to.y),Math.hypot(p.x-to.x,p.floor-to.y))})).sort((a,b)=>a.far-b.far)[0]?.p;
}

/** Who sits where in this shot. Without a choice Wander seats people itself, on the furniture the place has. */
export function SeatControls({stage,view,stands,busy,problems,name,change,share}:{stage:Stage;view:PlaceView;stands:Stand[];busy:boolean;problems:string[];name:(id:string)=>string;change:(stage:Stage)=>void;/** Copies these seats to the other shots of the scene, once this shot is saved. */share?:()=>void}){
  const seats=openSeats(view),waiting=useOf(view).seats.filter(s=>s.state==='check').length,match=stage.matchView??{},sit=match.sit??{};
  const set=(id:string,next:NonNullable<Match['sit']>[string]|null)=>{const {[id]:_old,...others}=sit,{sit:_sit,at,...rest}=match,{[id]:_at,...spots}=at??{},all=next&&Object.keys(next).length?{...others,[id]:next}:others;
    return {...rest,...(Object.keys(spots).length?{at:spots}:{}),...(Object.keys(all).length?{sit:all}:{})};};
  const seated=(id:string,on:boolean)=>on?[...stage.actions.filter(a=>!(a.subject===id&&a.kind==='stand')),sitting(stage,id)]:stage.actions.filter(a=>!(a.subject===id&&a.kind==='sit'));
  const everybody=()=>{const {sit:_sit,at:_at,...rest}=match;change({...stage,matchView:rest,actions:[...stage.actions.filter(a=>!['sit','stand'].includes(a.kind)),...stage.actors.map(a=>sitting(stage,a.id))]});};
  if(!seats.length&&!waiting)return problems.length?<ul role="status" className="stage-warnings">{problems.map(p=><li key={p}>{p}</li>)}</ul>:null;
  return <section className="stage-seats" aria-label="Seats"><h5><Armchair size={15} aria-hidden="true"/>Seats</h5>
    {problems.length>0&&<ul role="status" className="stage-warnings">{problems.map(p=><li key={p}>{p}</li>)}</ul>}
    {waiting>0&&<small className="muted">{waiting} {waiting===1?'seat of this place needs':'seats of this place need'} your check in References before anybody sits there.</small>}
    {stage.actors.map(a=>{const on=sits(stage,a.id),own=sit[a.id],now=stands.find(s=>s.id===a.id);return <div className="stage-fields" key={a.id} role="group" aria-label={'Seat of '+name(a.id)}>
      <label>{name(a.id)}<select aria-label={'Where '+name(a.id)+' is'} value={!on?'stand':own?.seat?`${own.seat}:${own.n??0}`:'auto'} disabled={busy} onChange={e=>{const v=e.target.value;if(v==='stand')change({...stage,matchView:set(a.id,null),actions:seated(a.id,false)});
        else{const {seat:_seat,n:_n,...rest}=own??{},[seat,n]=v.split(':');change({...stage,matchView:set(a.id,v==='auto'?rest:{...rest,seat:seat!,n:Number(n)}),actions:on?stage.actions:seated(a.id,true)});}}}>
        <option value="stand">Stands</option><option value="auto">Sits, seat chosen by Wander{on&&!own?.seat&&now?.seat?`: ${seats.find(s=>s.seat===now.seat&&s.n===now.n)?.name??''}`:''}</option>
        {own?.seat&&!seats.some(s=>s.seat===own.seat&&s.n===(own.n??0))&&<option value={`${own.seat}:${own.n??0}`}>A seat that is no longer there</option>}
        {seats.map(s=><option key={s.seat+s.n} value={`${s.seat}:${s.n}`}>{s.name}</option>)}</select></label>
      {on&&<label>Turned<select aria-label={'Which way '+name(a.id)+' is turned'} value={own?.face??''} disabled={busy||!now?.seat} onChange={e=>{const {face:_face,...rest}=own??{};change({...stage,matchView:set(a.id,{...rest,seat:rest.seat??now!.seat!,n:rest.n??now!.n??0,...(e.target.value?{face:e.target.value}:{})})});}}><option value="">As the seat is</option>{faces.map(f=><option key={f} value={f}>{looks[f]}</option>)}</select></label>}
      {on&&<label>Size<input type="range" aria-label={'Size of '+name(a.id)} min={.8} max={1.2} step={.02} value={own?.size??1} disabled={busy} onChange={e=>{const {size:_size,...rest}=own??{},size=Number(e.target.value);change({...stage,matchView:set(a.id,size===1?rest:{...rest,size})});}}/></label>}</div>;})}
    <div className="inline"><button type="button" disabled={busy||!seats.length} onClick={everybody}>Seat everybody automatically</button>
      {share&&<button type="button" disabled={busy} onClick={share}>Use these seats in the whole scene</button>}</div>
    <small className="muted">People sit on the furniture of this place. When three or more sit in a room with one long seat, Wander adds a chair at its sides for this shot. Sizes stay the same from shot to shot unless you change them here.</small>
  </section>;
}
