import {useEffect,useRef,useState,type KeyboardEvent,type PointerEvent} from 'react';
import {drawStage} from '../shared/stick/draw.ts';
import {frameOf,type Frame,type PlaceView} from '../shared/stick/views.mjs';
import './view-picture.css';

export type Handle={id:string;name:string;x:number;y:number;kind?:'person'|'thing'|'line'|'frame'|'check'|'off';/** Its name shows all the time, not only when it is picked. */label?:boolean};
/** An outline on the picture. */
export type Mark={id:string;points:[number,number][];state:string;active?:boolean;thing?:boolean};
/** A reference view as the shots draw it, a little wider than the picture, with points on it that can be moved by finger, mouse or arrow keys. */
export function ViewPicture({view,designs,style,stage,speech=[],seconds=4,time=seconds/2,zoom=1,handles=[],marks=[],active:chosen,frame,label,onMove,onPick}:{view:PlaceView;designs:object;style:string;stage:object;speech?:object[];seconds?:number;/** The moment that is shown; the middle without it. */time?:number;zoom?:number;handles?:Handle[];marks?:Mark[];active?:string;frame?:Frame;label:string;onMove:(id:string,to:{x:number;y:number})=>void;onPick?:(id:string)=>void}){
  const [own,setOwn]=useState(''),active=chosen??own,pick=(id:string)=>{setOwn(id);onPick?.(id);};
  const canvas=useRef<HTMLCanvasElement>(null),svg=useRef<SVGSVGElement>(null),[failed,setFailed]=useState(''),[drag,setDrag]=useState<{id:string;x:number;y:number}|null>(null);
  const shown=frameOf({...view,items:view.items.map(({keep:_keep,...i})=>i)},view.aspect,{zoom}),width=480,height=Math.round(width/view.aspect),match={...(stage as {matchView?:object}).matchView,view:view.id,x:shown.x-frameOf(view,view.aspect).x,y:shown.y-frameOf(view,view.aspect).y,zoom};
  const key=JSON.stringify([stage,zoom,style,time]);
  useEffect(()=>{
    const context=canvas.current?.getContext('2d');if(!context)return;
    try{drawStage(context,width,height,{seconds,stick:{stage:{...stage,matchView:match},designs,style,speech}} as unknown as Parameters<typeof drawStage>[3],time);setFailed('');}
    catch(e){setFailed(e instanceof Error?e.message:'This view could not be drawn.');}
  },[key,view,designs]);
  const at=(e:PointerEvent)=>{const box=svg.current!.getBoundingClientRect();return {x:shown.x+((e.clientX-box.left)/box.width-.5)*shown.w,y:shown.y-((e.clientY-box.top)/box.height-.5)*shown.h};};
  const round=(n:number)=>Math.round(n*100)/100;
  const step=(e:KeyboardEvent,h:Handle)=>{
    const by=e.shiftKey?.5:.1,[dx,dy]=({ArrowLeft:[-by,0],ArrowRight:[by,0],ArrowUp:[0,by],ArrowDown:[0,-by]} as Record<string,[number,number]>)[e.key]??[0,0];
    if(dx||dy){e.preventDefault();onMove(h.id,{x:round(h.x+dx),y:round(h.y+dy)});}
  };
  const moved=drag&&handles.find(h=>h.id===drag.id),off=drag&&moved?.kind==='frame'?[drag.x-moved.x,drag.y-moved.y]:[0,0],pin=shown.w*.028;
  return <div className="view-picture"><canvas ref={canvas} width={width} height={height} role="img" aria-label={label}/>
    <svg ref={svg} viewBox={`${shown.x-shown.w/2} ${-shown.y-shown.h/2} ${shown.w} ${shown.h}`} onPointerMove={e=>{if(drag){const p=at(e);setDrag({...drag,...p});}}} onPointerUp={()=>{if(drag){const h=moved;setDrag(null);if(h&&Math.hypot(h.x-drag.x,h.y-drag.y)>.03)onMove(drag.id,{x:round(drag.x),y:round(drag.y)});}}} onPointerCancel={()=>setDrag(null)}>
      {frame&&<g className="view-frame"><path fillRule="evenodd" d={`M${shown.x-shown.w} ${-shown.y-shown.h}h${shown.w*2}v${shown.h*2}h${-shown.w*2}Z M${frame.x+off[0]!-frame.w/2} ${-frame.y-off[1]!-frame.h/2}h${frame.w}v${frame.h}h${-frame.w}Z`}/><rect x={frame.x+off[0]!-frame.w/2} y={-frame.y-off[1]!-frame.h/2} width={frame.w} height={frame.h}/></g>}
      {marks.map((m,i)=><polygon key={m.id+i} className={`view-mark ${m.state}${m.active?' active':''}`} points={m.points.map(([x,y])=>`${x},${-y}`).join(' ')} onPointerDown={()=>pick(m.id)}/>)}
      {handles.map(h=>{const p=drag?.id===h.id?drag:h;return <g key={h.id} role="button" tabIndex={0} aria-label={`Move ${h.name}. Use the arrow keys or drag.`} className={'view-pin '+(h.kind??'thing')+(active===h.id?' active':'')} transform={`translate(${p.x} ${-p.y})`} onKeyDown={e=>step(e,h)} onFocus={()=>pick(h.id)}
        onPointerDown={e=>{svg.current!.setPointerCapture(e.pointerId);setDrag({id:h.id,x:h.x,y:h.y});pick(h.id);}}>
        <circle className="view-touch" r={pin*2}/><circle r={pin}/>{h.kind==='frame'&&<path d={`M${-pin*.6} 0H${pin*.6}M0 ${-pin*.6}V${pin*.6}`}/>}{(active===h.id||h.label)&&<text y={-pin*1.5} fontSize={pin*1.5} style={{textAnchor:p.x<shown.x-shown.w*.35?'start':p.x>shown.x+shown.w*.35?'end':'middle'}}>{h.name}</text>}</g>;})}
    </svg>{failed&&<p role="alert" className="error">{failed}</p>}</div>;
}
