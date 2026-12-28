import {useMemo} from 'react';
import {Frame as FrameIcon} from 'lucide-react';
import {buildStage} from '../../shared/stick/build.mjs';
import {approvedViews} from '../../shared/stick/designs.mjs';
import {cutOff,frameOf,ofShape,pastSides,viewOf,type Frame,type Match,type PlaceView} from '../../shared/stick/views.mjs';
import {ViewPicture,type Handle} from '../view-picture.tsx';
import {useOf} from '../../shared/stick/furnish.mjs';
import {ofPlace,sayProblems} from '../../shared/stick/seating.mjs';
import {SeatControls,seatNear,sits,type Stand} from './seat-controls.tsx';
import type {Stage} from './stick-stage-editor.tsx';

export type Drawn={designs:object;style:string;speech?:object[]};
/** Per shot: keep the camera and the room exactly as in the approved reference, and choose what part of it the video shows. */
export function MatchView({stage,drawn,designs,seconds,format,busy,name,onChange,share}:{share?:()=>void;stage:Stage;drawn:Drawn;designs:object|undefined;seconds:number;format:string;busy:boolean;name:(id:string)=>string;onChange:(stage:Stage)=>void}){
  const model=((designs as {models?:{id:string;name?:string;views?:PlaceView[]}[]}|undefined)?.models??[]).find(m=>m.id===stage.place),views=approvedViews(designs,stage.place),match=stage.matchView,view=match&&(match.view?views.find(v=>v.id===match.view):views[0]);
  const shape=format==='9:16'?9/16:format==='1:1'?1:16/9,set=(change:Match)=>onChange({...stage,matchView:{...match,...change}});
  // A moment when whoever comes in to sit is sitting.
  const time=Math.min(seconds-.05,Math.max(seconds/2,...stage.actions.filter(a=>a.kind==='sit').map(a=>a.start+a.duration)));
  const {stands,problems,shown,seen}=useMemo(():{stands:Stand[];problems:string[];shown?:Frame;seen?:PlaceView}=>{if(!view)return {stands:[],problems:[]};try{const built=buildStage(stage,drawn.designs,drawn.style,time,seconds,drawn.speech,Math.round(1600*shape),1600);return {stands:built.stands??[],shown:built.frame,/* With the chairs this shot adds. */seen:viewOf(stage,drawn.designs)??view,problems:sayProblems(buildStage(stage,drawn.designs,drawn.style,time,seconds,drawn.speech,900,1600,false,'problems'),name)};}catch{return {stands:[],problems:[]};}},[stage,drawn,view,seconds,shape]);
  if(!model?.views?.length&&!stage.viewAsked)return null;
  const frame=view&&(shown??frameOf(view,shape,match)),middle=view&&frameOf(view,shape),lost=view&&frame?cutOff(view,frame):[];
  const people=new Set(stage.actors.map(a=>a.id)),handles:Handle[]=[...stands.map(s=>({...s,name:name(s.id),label:people.has(s.id),kind:people.has(s.id)?'person' as const:'thing' as const})),...(frame?[{id:'frame',name:'the picture',x:frame.x,y:frame.y,kind:'frame' as const}]:[])];
  // Things of the place can only be taken while the place is drawn from its reference.
  const turn=(on:boolean)=>{const {matchView:_match,viewAsked:_asked,ownView:_own,...rest}=stage;onChange(on?{...rest,matchView:{view:ofShape(views,format)[0]!.id,follow:true}}:{...rest,ownView:true,actions:rest.actions.filter(a=>!ofPlace(a.object))});};
  // Where something is put down can be dragged as well.
  if(view)stage.actions.forEach((a,i)=>{const thing=a.kind==='putdown'&&!a.onto&&useOf(view).things.find(t=>t.id===a.object);if(thing)handles.push({id:'spot-'+i,name:thing.name+' is put here',x:a.spot?.[0]??thing.base[0],y:a.spot?.[1]??thing.base[1],kind:'line'});});
  const move=(id:string,to:{x:number;y:number})=>{
    if(id==='frame')return set({x:to.x-middle!.x,y:to.y-middle!.y});
    if(id.startsWith('spot-'))return onChange({...stage,actions:stage.actions.map((a,i)=>'spot-'+i===id?{...a,spot:[to.x,to.y]}:a)});
    const own=stands.find(s=>s.id===id),near=view&&sits(stage,id)&&own?.seat?seatNear(seen??view,stands,id,to):undefined;
    if(near)return set({sit:{...match?.sit,[id]:{...match?.sit?.[id],seat:near.seat,n:near.n}}});
    set({at:{...match?.at,[id]:to}});
  };
  return <section className="stage-card" aria-label="Reference view"><h4><FrameIcon size={16} aria-hidden="true"/>Reference view</h4>
    {stage.viewAsked&&<p role="status" className="warn-text">This shot asks for a side of {model?.name??'the place'} that its reference does not show: {stage.viewAsked} Add another reference view in References, or match the one there is.</p>}
    <div className="stage-chips" role="group" aria-label="Match reference view"><span>Match reference view</span><div>{(['off','on'] as const).map(v=><button key={v} type="button" aria-pressed={(v==='on')===!!match} disabled={busy||v==='on'&&!views.length} onClick={()=>turn(v==='on')}>{v==='on'?'On':'Off'}</button>)}</div></div>
    {!views.length&&!!model?.views?.length&&<small className="muted">Approve {model.name??'this place'} in References first.</small>}
    {!view&&!match&&!!views.length&&<small className="muted">On shows the room as the reference does. Medium and close shots move nearer in that same room.</small>}
    {match&&!view&&!!views.length&&<p role="alert" className="warn-text">The view this shot matched is no longer there. Turn it off and on again.</p>}
    {view&&frame&&middle&&<>
      {views.length>1&&<label>View<select aria-label="View" value={view.id} disabled={busy} onChange={e=>onChange({...stage,matchView:{view:e.target.value,...(match?.follow?{follow:true}:{})}})}>{views.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select></label>}
      <ViewPicture view={view} designs={drawn.designs} style={drawn.style} speech={drawn.speech} stage={stage} seconds={seconds} time={time} zoom={Math.min(1,.96*10/Math.max(10,frame.h),.96*10*view.aspect/Math.max(10*view.aspect,frame.w))} handles={handles} frame={frame} label={`What the ${format} video shows`} onMove={move}/>
      <small className="muted">The bright part is what the {format} video shows. Drag the round handle to move it, and the people and things to where they belong. Whoever sits goes to the nearest free seat.</small>
      <SeatControls stage={stage} view={seen??view} stands={stands} busy={busy} problems={problems} name={name} change={onChange} share={match?.sit?share:undefined}/>
      <label className="inline"><input type="checkbox" checked={!match?.keep} disabled={busy} onChange={e=>{const {keep:_keep,...rest}=match??{};onChange({...stage,matchView:e.target.checked?rest:{...rest,keep:true}});}}/>Let Wander move or turn people so nobody hides a face or the food</label>
      <label className="stage-position"><span>Closer<output>{(match?.zoom??1).toFixed(2)}×</output></span><input type="range" aria-label="How close the picture is" min={.6} max={3} step={.05} value={match?.zoom??1} disabled={busy} onChange={e=>set({zoom:Number(e.target.value)})}/></label>
      {lost.length>0&&<p role="status" className="warn-text">Left out of the picture, at least in part: {lost.join(', ')}.</p>}
      {pastSides(view,frame)>.8&&<small className="muted">This picture is wider than the reference, so plain wall and floor continue at the sides. Add another reference if you want to see what is there.</small>}
      <button type="button" disabled={busy||Object.keys(match??{}).every(k=>['view','follow'].includes(k))} onClick={()=>onChange({...stage,matchView:{view:view.id,...(match?.follow?{follow:true}:{})}})}>Reset framing and places</button>
    </>}
  </section>;
}
