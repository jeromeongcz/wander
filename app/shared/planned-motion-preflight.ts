import type {ShotSpec} from './creative-v2.ts';
import {stateProgression,stateDirectionAt} from './sequences.ts';
import {safeMotionLink,evaluateMotionAtExportRates} from './motion-coverage.ts';

/** Annotate newly planned, explicitly described subject changes only.
 * Existing directions, timing, visibility and artwork identities stay intact.
 */
export function annotatePlannedMotion(shot:ShotSpec):ShotSpec{
  const source=shot.sequences??[];
  const subjects=[...shot.characterIds,...shot.objectIds,...source.filter(s=>['background','environment','lighting'].includes(s.kind)).map(s=>s.subjectId)];
  const motionIntents=shot.motionIntents?.map(intent=>{
    const link=safeMotionLink(intent,source);
    if(!link)return intent;
    const candidate={...intent,sequenceIds:[link]};
    return evaluateMotionAtExportRates(candidate,source,false,{seconds:shot.seconds,subjects}).coverage==='covered'?candidate:intent;
  });
  const sequences=source.map(sequence=>{
    if(sequence.method!=='frames'||!sequence.fullFrame||!sequence.stateDirections?.length)return sequence;
    const directions=sequence.stateDirections.map(d=>({...d,...(d.subjectStates?{subjectStates:d.subjectStates.map(a=>({...a}))}:{})}));
    const proposals=new Map<string,Set<string>>();
    const states=stateProgression(sequence);
    for(const intent of motionIntents??[]){
      if(!intent.sequenceIds?.includes(sequence.id))continue;
      const relevant=states.filter((s,i)=>s.at>=intent.start&&s.at<intent.end&&(states[i+1]?.at??sequence.end)>intent.start);
      if(relevant.length<3||relevant[0]?.at!==intent.start)continue;
      const actors=relevant.map(s=>{
        const original=stateDirectionAt(sequence,s.index);
        const d=original?directions[sequence.stateDirections!.indexOf(original)]:undefined;
        return d&&!d.manualOverride&&d.visibleSubjectIds?.includes(intent.subjectId)
          ?d.subjectStates?.find(a=>a.identityId===intent.subjectId):undefined;
      });
      if(actors.some(a=>!a||a.phase?.trim())||actors.slice(1).some(a=>a?.changes===false))continue;
      const descriptions=actors.map(a=>[a?.pose,a?.action,a?.expression].map(v=>(v??'').trim().toLowerCase()).join('|'));
      if(descriptions.some(d=>!d.replace(/\|/g,'').trim())||new Set(descriptions).size<3)continue;
      relevant.forEach((s,i)=>{
        const original=stateDirectionAt(sequence,s.index);
        const key=sequence.stateDirections!.indexOf(original!)+'|'+intent.subjectId;
        const values=proposals.get(key)??new Set<string>();
        values.add(i===0?'initial':i===relevant.length-1?'final':'intermediate progression');
        proposals.set(key,values);
      });
    }
    directions.forEach((d,i)=>d.subjectStates?.forEach(a=>{
      const values=proposals.get(i+'|'+a.identityId);
      if(values?.size===1&&!a.phase?.trim())a.phase=[...values][0];
    }));
    return {...sequence,stateDirections:directions};
  });
  return {...shot,sequences,...(motionIntents?{motionIntents}:{})};
}
