import {useState} from 'react';
import {HeaderSlot} from './header-slot.ts';
import type {Production} from './use-production.ts';
import {ReferenceSelection} from './reference-selection.tsx';
import {KeyframeSelection} from './keyframe-selection.tsx';
import {artworkStatusText} from '../../shared/artwork-lifecycle.ts';

/** The card above the gallery: the selection heading, then references or artwork. */
export function SelectionCard({production}:{production:Production}){
  const {reviewOnly,planning,sheet,scene,view,scopedShots,scopeKind,scopeTitle,selectedShot,shotStates,entireShotVideo,openingRow,openingApproved,referenceStage,shotAction,editing}=production;
  const [slot,setSlot]=useState<HTMLElement|null>(null);
  if(!sheet)return null;
  return <>
      {!reviewOnly&&(view==='Visuals'||editing)&&<section className="sequence-scope-card reference-selection-card" aria-label={editing?'Scene Editor playback':referenceStage?'References for selection':'Artwork for selection'}>
        <header className="selection-head">
          {editing?<><div><h3>Scene Editor</h3><p className="muted">{scopeTitle}</p></div><div ref={setSlot} className="selection-head-tools"/></>:shotAction&&selectedShot&&openingRow?<><div>
            <p className="reference-selection-scope">Shot Selection · Shot {sheet.shots.filter(q=>q.sceneId===selectedShot.sceneId).indexOf(selectedShot)+1} · {selectedShot.sceneTitle}</p>
            <h3>{selectedShot.title}</h3>
            <small>{selectedShot.seconds}s · {selectedShot.motionIntents?.length??0} {(selectedShot.motionIntents?.length??0)===1?'movement':'movements'} · {shotStates.length} visual {shotStates.length===1?'state':'states'}</small>
          </div><span className={'vi-pill '+(openingApproved?'approved':'locked')}>{entireShotVideo?'Entire-shot video · Active':'Opening frame · '+(openingApproved?'Approved':openingRow.lifecycle.approved?'Needs review':artworkStatusText(openingRow.lifecycle))}</span></>:<div><p className="reference-selection-scope">{referenceStage?'SCENE REFERENCES':scopeKind.toUpperCase()+' SELECTION'}</p><h3>{referenceStage?(scene?planning?.scenes.find(s=>s.id===scene)?.title??scopedShots[0]?.sceneTitle??'Selected scene':'All scenes'):scopeTitle}</h3></div>}
        </header>
        <div className="selection-layout">
        {!editing&&<ReferenceSelection production={production}/>}
        <HeaderSlot.Provider value={editing?slot:null}><KeyframeSelection production={production}/></HeaderSlot.Provider>
        </div>
      </section>}
    </>;
}
