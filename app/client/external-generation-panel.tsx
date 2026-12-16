import {armCopy} from './copy-text.ts';
import {ChevronRight,Clapperboard,Copy,Images,Sparkles,Upload,Video} from 'lucide-react';

export type ExternalShot={id:string;title:string;sceneTitle:string};
/** The two steps of making a shot outside WanderHub, as one pair wherever they are offered. */
export function ShotExternalButtons({ids,copy,upload,copyDisabled,uploadDisabled,video,scene=false}:{scene?:boolean;video?:{id:string;uploadId:string;copy:()=>void;upload:()=>void;disabled?:boolean};ids:{copy:string;upload:string};copy:()=>void;upload:()=>void;copyDisabled?:boolean;uploadDisabled?:boolean}){
  return <div className="shot-external-buttons">
    {([[ids.copy,scene?'Copy entire scene prompt':'Copy Entire Shot Prompt (Image)',scene?'One picture at a time, every shot':'Paste it into your AI chat',<Copy aria-hidden="true"/>,copy,copyDisabled,'primary'],
      ...(video?[[video.id,'Copy Entire Shot Prompt (Video)','Paste it into your AI video tool',<Clapperboard aria-hidden="true"/>,video.copy,video.disabled,'primary'] as const]:[]),
      [ids.upload,scene?'Upload Scene Artwork':'Upload Images to This Shot',scene?'Upload and approve, pictures or a ZIP':'Pictures or a ZIP',<Upload aria-hidden="true"/>,upload,uploadDisabled,undefined],
      ...(video?[[video.uploadId,'Upload Video to This Shot','An MP4 or WebM clip',<Video aria-hidden="true"/>,video.upload,uploadDisabled,undefined] as const]:[])] as const).map(([id,label,hint,icon,run,disabled,className])=>
      <button type="button" key={id} id={id} className={className} disabled={disabled} aria-label={label} title={hint} onClick={()=>{if(className==='primary')armCopy();run();}}>
        <span className="shot-external-icon">{icon}</span><span className="shot-external-text"><strong>{label}</strong><small>{hint}</small></span><ChevronRight aria-hidden="true"/>
      </button>)}
  </div>;
}

type Props={
  busy:boolean;
  shots:ExternalShot[];shotId:string;pickShot:(id:string)=>void;copyShot:()=>void;uploadShot:()=>void;
  references:{total:number;missing:number};copyMissing:()=>void;copyAll:()=>void;uploadReferences:()=>void;
};

/** Everything for making pictures in an outside AI chat: the shot on one side, the references on the other. */
export function ExternalGenerationPanel({busy,shots,shotId,pickShot,copyShot,uploadShot,references,copyMissing,copyAll,uploadReferences}:Props){
  const approved=references.total-references.missing;
  return <section className="external-panel" aria-label="External pictures">
    <header>
      <span className="external-panel-badge"><Sparkles aria-hidden="true"/></span>
      <div><h3>Make pictures with an external AI</h3><p>Copy a prompt, make the pictures in your AI chat, then upload them back.</p></div>
    </header>
    <div className="external-panel-cards">
      {shots.length>0&&<div className="external-card">
        <h4><Clapperboard aria-hidden="true"/> Shot artwork</h4>
        <label className="external-card-status">Shot<select value={shotId} onChange={event=>pickShot(event.target.value)}>
          {shots.map(shot=><option key={shot.id} value={shot.id}>{shot.sceneTitle} · {shot.title}</option>)}</select></label>
        <ShotExternalButtons ids={{copy:'ref-copy-prompt',upload:'ref-upload-images'}} copy={copyShot} upload={uploadShot} copyDisabled={busy} uploadDisabled={busy}/>
      </div>}
      {references.total>0&&<div className="external-card">
        <h4><Images aria-hidden="true"/> References</h4>
        <div className="external-card-status">
          <span><strong>{approved} of {references.total}</strong> approved{references.missing?` · ${references.missing} to make`:''}</span>
          <progress max={references.total} value={approved} aria-label="Approved references"/>
        </div>
        <button type="button" id="ref-copy-missing" className="primary" disabled={!references.missing} onClick={()=>{armCopy();copyMissing();}}><Copy aria-hidden="true"/> Copy Missing References Prompt ({references.missing})</button>
        <div className="external-card-pair">
          <button type="button" id="ref-copy-all" onClick={()=>{armCopy();copyAll();}}><Copy aria-hidden="true"/> Copy All References Prompt</button>
          <button type="button" id="ref-upload-all" disabled={busy} onClick={uploadReferences}><Upload aria-hidden="true"/> Upload References</button>
        </div>
      </div>}
    </div>
  </section>;
}
