import {Clapperboard,Copy,Images,Sparkles,Upload} from 'lucide-react';

export type ExternalShot={id:string;title:string;sceneTitle:string};
type Props={
  busy:boolean;
  shots:ExternalShot[];shotId:string;pickShot:(id:string)=>void;copyShot:()=>void;uploadShot:()=>void;
  references:{total:number;missing:number};copyMissing:()=>void;copyAll:()=>void;uploadReferences:()=>void;
};

/** Everything for making pictures in an outside AI chat: the shot on one side, the references on the other. */
export function ExternalGenerationPanel({busy,shots,shotId,pickShot,copyShot,uploadShot,references,copyMissing,copyAll,uploadReferences}:Props){
  const approved=references.total-references.missing;
  return <section className="external-panel" aria-label="External generation">
    <header>
      <span className="external-panel-badge"><Sparkles aria-hidden="true"/></span>
      <div><h3>Generate with an external AI</h3><p>Copy a prompt, make the pictures in your AI chat, then upload them back.</p></div>
    </header>
    <div className="external-panel-cards">
      {shots.length>0&&<div className="external-card">
        <h4><Clapperboard aria-hidden="true"/> Shot artwork</h4>
        <label className="external-card-status">Shot<select value={shotId} onChange={event=>pickShot(event.target.value)}>
          {shots.map(shot=><option key={shot.id} value={shot.id}>{shot.sceneTitle} · {shot.title}</option>)}</select></label>
        <button type="button" id="ref-copy-prompt" className="primary" disabled={busy} onClick={copyShot}><Copy aria-hidden="true"/> Copy entire shot prompt</button>
        <button type="button" id="ref-upload-images" disabled={busy} onClick={uploadShot}><Upload aria-hidden="true"/> Upload Images to This Shot</button>
      </div>}
      {references.total>0&&<div className="external-card">
        <h4><Images aria-hidden="true"/> References</h4>
        <div className="external-card-status">
          <span><strong>{approved} of {references.total}</strong> approved{references.missing?` · ${references.missing} to make`:''}</span>
          <progress max={references.total} value={approved} aria-label="Approved references"/>
        </div>
        <button type="button" id="ref-copy-missing" className="primary" disabled={!references.missing} onClick={copyMissing}><Copy aria-hidden="true"/> Copy Missing References Prompt ({references.missing})</button>
        <div className="external-card-pair">
          <button type="button" id="ref-copy-all" onClick={copyAll}><Copy aria-hidden="true"/> Copy All References Prompt</button>
          <button type="button" id="ref-upload-all" disabled={busy} onClick={uploadReferences}><Upload aria-hidden="true"/> Upload References</button>
        </div>
      </div>}
    </div>
  </section>;
}
