import {useMemo,useState} from 'react';
import {Check,Sparkles,Trash2} from 'lucide-react';
import {around,type PlaceView,type Shape,type ViewItem} from '../shared/stick/views.mjs';
import {Popup} from './popup.tsx';
import {useFor,type Use} from '../shared/stick/furnish.mjs';
import {PlaceUse,allOf,handlesOf,marksOf,moveUse,toCheck,type Outline} from './place-use.tsx';
import {ViewPicture,type Handle} from './view-picture.tsx';

type Model={id:string;name?:string;views?:PlaceView[]};
const moveShapes=(shapes:Shape[],dx:number,dy:number)=>shapes.map(s=>({...s,points:s.points.map((n,i)=>s.type==='ellipse'&&i>1?n:Math.round((n+(i%2?dy:dx))*1000)/1000)}));
/** A thing takes its floor line and its table top with it. */
export function moveItem(item:ViewItem,dx:number,dy:number):ViewItem{
  return {...item,shapes:moveShapes(item.shapes,dx,dy),...(item.base!==undefined?{base:item.base+dy}:{}),...(item.top?{top:[item.top[0]!+dx,item.top[1]!+dx,item.top[2]!+dy]}:{}),...(item.lie?{lie:{...item.lie,head:[item.lie.head[0]!+dx,item.lie.head[1]!+dy],feet:[item.lie.feet[0]!+dx,item.lie.feet[1]!+dy],top:item.lie.top.map(p=>[p[0]!+dx,p[1]!+dy])}}:{})};
}
const middleOf=(item:ViewItem)=>{const [a,b,c,d]=around(item);return {x:(a+c)/2,y:(b+d)/2};};
/** The corners of the room: where two walls meet, one point moves both. */
const corners=(view:PlaceView):Handle[]=>view.walls.flatMap((w,i)=>i?[{id:'top'+i,name:`${w.side} corner, top`,x:w.x1,y:w.top[0],kind:'line' as const},{id:'foot'+i,name:`${w.side} corner, floor`,x:w.x1,y:w.foot[0],kind:'line' as const}]:[]);
const moveCorner=(view:PlaceView,id:string,to:{x:number;y:number}):PlaceView=>{const key=id.startsWith('top')?'top' as const:'foot' as const,n=Number(id.slice(key.length));
  return {...view,walls:view.walls.map((w,i)=>i===n?{...w,x1:to.x,[key]:[to.y,w[key][1]]}:i===n-1?{...w,x2:to.x,[key]:[w[key][0],to.y]}:w)};};

/** Look over a place's reference view and put its points right: what stands where, how deep, how large people are, and the lines of the room. */
export function PlaceViews({model,style,designs,busy,save,draw,close}:{model:Model;style:string;designs:object;busy:boolean;save:(views:PlaceView[])=>void;draw:()=>void;close:()=>void}){
  const views=model.views??[],[at,setAt]=useState(0),[edited,setEdited]=useState<PlaceView|null>(null),[tab,setTab]=useState<'things'|'use'|'people'|'room'>('things'),[picked,setPicked]=useState(''),[outline,setOutline]=useState<Outline>('none'),[seated,setSeated]=useState(false);
  // Looked at again with every change, so a thing that moved takes its seat or its top along.
  const base=edited??views[at],view=useMemo(()=>base&&{...base,use:useFor(base,base.use)},[base]);
  const shown=useMemo(()=>({...designs,models:view?[{...model,views:[view]}]:[]}),[designs,view,model]);
  if(!view)return <Popup title={'Reference view of '+(model.name??'this place')} onClose={close}><div className="place-views">
    <p>This place has only its flat drawing, seen straight on. A reference view is drawn from one corner, with its walls, floor, furniture and doorways in their places. A shot can then match it.</p>
    <small className="muted">The AI draws it as shapes. Choose a photo in the next step to keep the angle of that photo; it is only looked at and never goes into your video.</small>
    <div className="inline"><button type="button" className="ai-button" disabled={busy} onClick={draw}><Sparkles size={15}/> Draw a reference view</button></div></div></Popup>;
  const use:Use=view.use,setUse=(next:Use)=>set({use:next}),found=allOf(use).find(r=>r.found.id===picked)??allOf(use)[0],seat=seated&&found?.kind==='seats'&&found.found.state!=='rejected'?found.found:null;
  const item=view.items.find(i=>i.id===picked)??view.items[0]!,spot=view.spots.find(s=>s.id===picked)??view.spots[0],set=(change:Partial<PlaceView>)=>setEdited({...view,...change});
  const setItem=(next:ViewItem)=>set({items:view.items.map(i=>i.id===next.id?next:i)});
  const handles:Handle[]=tab==='use'?handlesOf(use,found?.found.id??'',outline):tab==='things'?view.items.map(i=>({id:i.id,name:i.name,...middleOf(i)})):tab==='people'?view.spots.map(s=>({id:s.id,name:s.name,x:s.x,y:s.y,kind:'person'})):[...corners(view),{id:'eye',name:'Eye level, where the lines meet',x:view.middle,y:view.eye,kind:'line'}];
  const move=(id:string,to:{x:number;y:number})=>{
    if(tab==='use')return setUse(moveUse(view,use,id,to));
    if(tab==='things'){const own=view.items.find(i=>i.id===id)!,from=middleOf(own);setItem(moveItem(own,to.x-from.x,to.y-from.y));}
    else if(tab==='people')set({spots:view.spots.map(s=>s.id===id?{...s,...to}:s)});
    else if(id==='eye')set({middle:to.x,eye:to.y});else setEdited(moveCorner(view,id,to));
  };
  // Somebody stands on the chosen place, so their size can be judged beside the furniture.
  const stage={environment:'room',place:model.id,effect:'none',camera:'static',props:[],...(tab==='use'&&seat?{actors:[{id:'somebody',x:0,face:1,scale:1,color:'#d5a64e'}],actions:[{subject:'somebody',kind:'sit',start:0,duration:.5}],matchView:{sit:{somebody:{seat:seat.id}}}}:{actors:tab==='people'&&spot?[{id:'somebody',x:0,face:1,scale:1,color:'#d5a64e'}]:[],actions:tab==='people'&&spot?.sit?[{subject:'somebody',kind:'sit',start:0,duration:.5}]:[],matchView:tab==='people'&&spot?{at:{somebody:{x:spot.x,y:spot.y}}}:{}})};
  return <Popup title={'Reference view of '+(model.name??'this place')} onClose={close}><div className="place-views editing">
    <ViewPicture view={view} designs={shown} style={style} stage={stage} handles={handles} marks={tab==='use'?marksOf(use,found?.found.id??''):[]} active={tab==='use'?picked.includes('|')?picked:found?.found.id:tab==='people'?spot?.id:tab==='things'?item.id:picked} label={'Reference view: '+view.name} onMove={move} onPick={id=>{if(tab==='use'&&id.split('|')[0]!==found?.found.id)setOutline('none');setPicked(tab==='use'?id.split('|')[0]!:id);}}/>
    <div className="place-views-side">
      {views.length>1&&<label>View<select aria-label="View" value={at} disabled={!!edited} onChange={e=>setAt(Number(e.target.value))}>{views.map((v,i)=><option key={v.id} value={i}>{v.name}</option>)}</select></label>}
      <div className="segments" role="tablist" aria-label="What to check">{([['things','Things'],['use',toCheck(use)?`Seats and tables (${toCheck(use)} to check)`:'Seats and tables'],['people','People'],['room','Room']] as const).map(([id,name])=><button key={id} type="button" role="tab" aria-selected={tab===id} aria-pressed={tab===id} onClick={()=>{setTab(id);setPicked('');}}>{name}</button>)}</div>
      {tab==='things'&&<><label>Thing<select aria-label="Thing" value={item.id} onChange={e=>setPicked(e.target.value)}>{view.items.map(i=><option key={i.id} value={i.id}>{i.name}</option>)}</select></label>
        <label className="checkline"><input type="checkbox" checked={!!item.keep} onChange={e=>{const {keep:_keep,...rest}=item;setItem(e.target.checked?{...rest,keep:true}:rest);}}/> Must stay in the picture</label>
        {item.base!==undefined&&<label>How far back it stands<input type="range" min={-1} max={view.eye-.3} step={.05} value={item.base} onChange={e=>setItem({...item,base:Number(e.target.value)})}/><small className="muted">People below this line stand in front of it, people above it behind it.</small></label>}</>}
      {tab==='use'&&<PlaceUse view={view} use={use} active={found?.found.id??''} outline={outline} shown={seated} busy={busy} change={setUse} pick={setPicked} setOutline={setOutline} show={setSeated}/>}
      {tab==='people'&&<>{spot&&<label>Place<select aria-label="Place" value={spot.id} onChange={e=>setPicked(e.target.value)}>{view.spots.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
        <label>How large people are<input type="range" min={.6} max={2.6} step={.05} value={use.people?.size??view.people} onChange={e=>use.seats.length?setUse({...use,people:{size:Number(e.target.value),hand:true}}):set({people:Number(e.target.value)})}/>{use.seats.length>0&&!use.people?.hand&&<small className="muted">Worked out from the height of the seats.</small>}</label>
        <small className="muted">Drag the points to where people may stand or sit. The first ones are used first.</small></>}
      {tab==='room'&&<small className="muted">Drag the corners of the walls. The point where the lines meet is the eye level of the camera: higher makes the floor deeper.</small>}
      <label>Name<input value={view.name} maxLength={60} onChange={e=>set({name:e.target.value})}/></label>
      <div className="inline"><button type="button" className="primary" disabled={!edited||busy} onClick={()=>{save(views.map((v,i)=>i===at?view:v));setEdited(null);}}><Check size={15}/> Save view</button>
        <button type="button" disabled={!edited} onClick={()=>setEdited(null)}>Undo changes</button>
        <button type="button" className="ai-button" disabled={busy||!!edited||views.length>3} onClick={draw}><Sparkles size={15}/> Draw another view</button>
        <button type="button" className="subtle" disabled={busy} onClick={()=>{if(window.confirm(`Remove the view “${view.name}”? Shots that match it go back to their own drawing.`)){save(views.filter((_,i)=>i!==at));setAt(0);setEdited(null);}}}><Trash2 size={15}/> Remove</button></div>
      <small className="muted">A view that looks different needs your approval again before shots can match it. Seats, tables and things you check here are kept with the view for every scene.</small>
    </div></div></Popup>;
}
