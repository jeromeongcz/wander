import type {KeyboardEvent} from 'react';
import {MotionAnimationPanel} from './motion-animation-panel.tsx';
import {AudioEffectsPanel} from './audio-effects-panel.tsx';
import {CaptionsPanel} from './captions-panel.tsx';
import type {EditorTab} from './production-types.ts';
import type {Production} from './use-production.ts';

const tabs:{id:EditorTab;label:string}[]=[{id:'motion',label:'Motion & Animation'},{id:'audio',label:'Audio & Effects'},{id:'captions',label:'Captions & Caption Styles'}];

/** Scene Editor: three tabs below the shared preview and keyframes. Every panel stays mounted, so changing tab keeps unsaved input. */
export function SceneEditor({production}:{production:Production}){
  const {reviewOnly,sheet,view,tab,editorTab,setEditorTab}=production;
  if(!sheet||reviewOnly||view!=='Animation'||tab!=='Generate Motion')return null;
  const move=(event:KeyboardEvent<HTMLButtonElement>,at:number)=>{
    const to=event.key==='ArrowRight'?at+1:event.key==='ArrowLeft'?at-1:event.key==='Home'?0:event.key==='End'?tabs.length-1:null;
    if(to===null)return;
    event.preventDefault();
    const next=tabs[(to+tabs.length)%tabs.length]!;
    setEditorTab(next.id);document.getElementById('scene-editor-tab-'+next.id)?.focus();
  };
  const panels={motion:<MotionAnimationPanel production={production}/>,audio:<AudioEffectsPanel production={production}/>,captions:<CaptionsPanel production={production}/>};
  return <>
    <div className="scene-editor-tabs" role="tablist" aria-label="Scene Editor sections">
      {tabs.map((item,at)=><button type="button" role="tab" key={item.id} id={'scene-editor-tab-'+item.id} aria-controls={'scene-editor-panel-'+item.id} aria-selected={editorTab===item.id} tabIndex={editorTab===item.id?0:-1} onClick={()=>setEditorTab(item.id)} onKeyDown={event=>move(event,at)}>{item.label}</button>)}
    </div>
    {tabs.map(item=><div className="scene-editor-panel" role="tabpanel" key={item.id} id={'scene-editor-panel-'+item.id} aria-labelledby={'scene-editor-tab-'+item.id} hidden={editorTab!==item.id}>{panels[item.id]}</div>)}
  </>;
}
