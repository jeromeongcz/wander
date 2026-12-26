import {useMemo} from 'react';
import {Frame as FrameIcon} from 'lucide-react';
import {buildStage} from '../../shared/stick/build.mjs';
import {approvedViews} from '../../shared/stick/designs.mjs';
import {cutOff,frameOf,pastSides,type Match,type PlaceView} from '../../shared/stick/views.mjs';
import {ViewPicture,type Handle} from '../view-picture.tsx';
import type {Stage} from './stick-stage-editor.tsx';

export type Drawn={designs:object;style:string;speech?:object[]};
/** Per shot: keep the camera and the room exactly as in the approved reference, and choose what part of it the video shows. */
export function MatchView({stage,drawn,designs,seconds,format,busy,name,onChange}:{stage:Stage;drawn:Drawn;designs:object|undefined;seconds:number;format:string;busy:boolean;name:(id:string)=>string;onChange:(stage:Stage)=>void}){
  const model=((designs as {models?:{id:string;name?:string;views?:PlaceView[]}[]}|undefined)?.models??[]).find(m=>m.id===stage.place),views=approvedViews(designs,stage.place),match=stage.matchView,view=match&&(match.view?views.find(v=>v.id===match.view):views[0]);
  const shape=format==='9:16'?9/16:format==='1:1'?1:16/9,set=(change:Match)=>onChange({...stage,matchView:{...match,...change}});
  const stands=useMemo(()=>{if(!view)return [];try{return buildStage(stage,drawn.designs,drawn.style,seconds/2,seconds,drawn.speech,900,1600).stands??[];}catch{return [];}},[stage,drawn,view,seconds]);
  if(!model?.views?.length&&!stage.viewAsked)return null;
  const frame=view&&frameOf(view,shape,match),middle=view&&frameOf(view,shape),lost=view&&frame?cutOff(view,frame):[];
  const people=new Set(stage.actors.map(a=>a.id)),handles:Handle[]=[...stands.map(s=>({...s,name:name(s.id),label:people.has(s.id),kind:people.has(s.id)?'person' as const:'thing' as const})),...(frame?[{id:'frame',name:'the picture',x:frame.x,y:frame.y,kind:'frame' as const}]:[])];
  const turn=(on:boolean)=>{const {matchView:_match,viewAsked:_asked,...rest}=stage;onChange(on?{...rest,matchView:{view:views[0]!.id}}:rest);};
  return <section className="stage-card" aria-label="Reference view"><h4><FrameIcon size={16} aria-hidden="true"/>Reference view</h4>
    {stage.viewAsked&&<p role="status" className="warn-text">This shot asks for a side of {model?.name??'the place'} that its reference does not show: {stage.viewAsked} Add another reference view in References, or match the one there is.</p>}
    <div className="stage-chips" role="group" aria-label="Match reference view"><span>Match reference view</span><div>{(['off','on'] as const).map(v=><button key={v} type="button" aria-pressed={(v==='on')===!!match} disabled={busy||v==='on'&&!views.length} onClick={()=>turn(v==='on')}>{v==='on'?'On':'Off'}</button>)}</div></div>
    {!views.length&&!!model?.views?.length&&<small className="muted">Approve {model.name??'this place'} in References first.</small>}
    {!view&&!match&&!!views.length&&<small className="muted">On keeps the camera, walls, doorway and furniture where the reference has them. The camera stays still.</small>}
    {match&&!view&&!!views.length&&<p role="alert" className="warn-text">The view this shot matched is no longer there. Turn it off and on again.</p>}
    {view&&frame&&middle&&<>
      {views.length>1&&<label>View<select aria-label="View" value={view.id} disabled={busy} onChange={e=>onChange({...stage,matchView:{view:e.target.value}})}>{views.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select></label>}
      <ViewPicture view={view} designs={drawn.designs} style={drawn.style} speech={drawn.speech} stage={stage} seconds={seconds} zoom={Math.min(1,.96*10/Math.max(10,frame.h),.96*10*view.aspect/Math.max(10*view.aspect,frame.w))} handles={handles} frame={frame} label={`What the ${format} video shows`} onMove={(id,to)=>id==='frame'?set({x:to.x-middle.x,y:to.y-middle.y}):set({at:{...match?.at,[id]:to}})}/>
      <small className="muted">The bright part is what the {format} video shows. Drag the round handle to move it, and the people and things to where they belong.</small>
      <label className="stage-position"><span>Closer<output>{(match?.zoom??1).toFixed(2)}×</output></span><input type="range" aria-label="How close the picture is" min={.6} max={3} step={.05} value={match?.zoom??1} disabled={busy} onChange={e=>set({zoom:Number(e.target.value)})}/></label>
      {lost.length>0&&<p role="status" className="warn-text">Left out of the picture, at least in part: {lost.join(', ')}.</p>}
      {pastSides(view,frame)>.8&&<small className="muted">This picture is wider than the reference, so plain wall and floor continue at the sides. Add another reference if you want to see what is there.</small>}
      <button type="button" disabled={busy||Object.keys(match??{}).every(k=>k==='view')} onClick={()=>onChange({...stage,matchView:{view:view.id}})}>Reset framing and places</button>
    </>}
  </section>;
}
