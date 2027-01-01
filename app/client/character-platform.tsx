import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import type { Side } from './character-actions.ts';

// The character drawings have four authored views. The platform follows the drag
// continuously and the drawing changes at the nearest view.
const views:readonly Side[]=['Front','Right side','Back','Left side'];
const wrap=(angle:number)=>((angle%360)+360)%360;
const nearest=(angle:number):Side=>views[Math.round(wrap(angle)/90)%4]!;
const align=(angle:number,side:Side)=>angle+((views.indexOf(side)*90-wrap(angle)+540)%360)-180;

export function CharacterPlatform({side,onView,children}:{side:Side;onView:(side:Side)=>void;children:ReactNode}){
  const angleRef=useRef(views.indexOf(side)*90),drag=useRef<{id:number;x:number;angle:number}|null>(null);
  const [angle,setAngle]=useState(angleRef.current),[dragging,setDragging]=useState(false);
  const rotate=(next:number)=>{angleRef.current=next;setAngle(next);};
  useEffect(()=>{if(!drag.current){const current=angleRef.current,next=align(current,side);angleRef.current=next;setAngle(next);}},[side]);
  const start=(e:PointerEvent<HTMLDivElement>)=>{
    if(!e.isPrimary||e.button!==0)return;
    drag.current={id:e.pointerId,x:e.clientX,angle:angleRef.current};setDragging(true);e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move=(e:PointerEvent<HTMLDivElement>)=>{
    const d=drag.current;if(!d||d.id!==e.pointerId)return;
    const next=d.angle+(e.clientX-d.x)*.8;rotate(next);const view=nearest(next);if(view!==nearest(angle))onView(view);
  };
  const finish=(e:PointerEvent<HTMLDivElement>)=>{
    if(drag.current?.id!==e.pointerId)return;
    const view=nearest(angleRef.current);drag.current=null;setDragging(false);rotate(align(angleRef.current,view));onView(view);
  };
  const step=(direction:number)=>{const next=angleRef.current+direction*90;rotate(next);onView(nearest(next));};
  return <div className={'character-platform'+(dragging?' is-dragging':'')} style={{'--rotation':angle+'deg'} as CSSProperties}
    onPointerDown={start} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}>
    {children}
    <button type="button" className="character-platform-handle" aria-label="Rotate character" title="Drag horizontally or use arrow keys to rotate"
      onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();step(e.key==='ArrowRight'?1:-1);}else if(e.key==='Home'){e.preventDefault();rotate(align(angleRef.current,'Front'));onView('Front');}}}>
      <span className="character-platform-disc" aria-hidden="true"><span/></span>
      <span className="character-platform-hint" aria-hidden="true">↔ Drag to rotate</span>
    </button>
  </div>;
}
