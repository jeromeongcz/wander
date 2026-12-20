import type {CreativeConfig} from './creative.ts';
import type {ShotSpec} from './creative-v2.ts';
import {recommendMotionStates} from './motion-planning-policy.ts';
import {evaluatePlannedMotionCoverage} from './motion-coverage.ts';
import {checkVisualStates} from './visual-state-checks.ts';
import {stateDirectionAt,stateProgression} from './sequences.ts';

/** Derived planning information only: never an editable second plan, asset inventory or approval decision. */
export function shotMotionPlanning(shot:ShotSpec,config:Pick<CreativeConfig,'motionPlanning'>,scope:{subjects?:readonly string[]}={}){
 if(!config.motionPlanning)return null;
 const settings=config.motionPlanning,fullFrames=shot.sequences?.filter(s=>s.fullFrame)??[];
 const occurrences=fullFrames.reduce((n,s)=>n+(s.method==='static'?1:s.poses.length),0);
 const movements=(shot.motionIntents??[]).map(intent=>{
  const sequences=(shot.sequences??[]).filter(s=>intent.sequenceIds?.includes(s.id));
  const sequence=sequences.length===1?sequences[0]:undefined;
  const states=sequence?(sequence.method==='static'?[{at:sequence.start,state:sequence.description,index:0}]:stateProgression(sequence)):[];
  const relevant=states.filter((s,i)=>s.at<intent.end&&(states[i+1]?.at??sequence!.end)>intent.start);
  const directions=relevant.map(s=>stateDirectionAt(sequence!,s.index));
  const visibility=directions.map(d=>d?.visibleSubjectIds);
  const subjectVisible=visibility.some(v=>v?.includes(intent.subjectId))?true:visibility.length&&visibility.every(v=>v!==undefined)?false:undefined;
  const subjects=directions.map(d=>d?.subjectStates?.find(s=>s.identityId===intent.subjectId));
  const faceVisible=subjects.some(s=>s?.faceVisible===true)?true:subjects.length&&subjects.every(s=>s?.faceVisible===false)?false:undefined;
  const framing=directions.map(d=>d?.framing||shot.fields.Framing||'');
  // Only explicit framing words; do not infer body visibility or complexity from prose.
  const view=framing.length&&framing.every(f=>/\b(?:wide|long shot|establishing)\b/i.test(f)&&!/\bmedium\b/i.test(f))?'wide':framing.length&&framing.every(f=>/\b(?:close[- ]?up|portrait|headshot)\b/i.test(f))?'close':'unknown';
  const overlapping=(shot.motionIntents??[]).filter(m=>m.start<intent.end&&m.end>intent.start);
  const boundaries=[intent.start,...overlapping.map(m=>Math.max(intent.start,m.start))];
  const simultaneousActions=Math.max(1,...boundaries.map(at=>overlapping.filter(m=>m.start<=at&&m.end>at).length));
  // No compatibility counts or new-image budget is guessed here. The asset planner resolves unique requirements separately.
  const recommendation=recommendMotionStates(intent,{shotSeconds:shot.seconds,detail:settings.detail,...intent.planning,simultaneousActions,framing:view,faceVisible,subjectVisible,sequence,camera:shot.camera});
  const coverage=evaluatePlannedMotionCoverage(intent,shot,recommendation,scope);
  return {intentId:intent.id,subjectId:intent.subjectId,visible:intent.visible,start:intent.start,end:intent.end,
   plannedStates:coverage.planned.states,recommendation,coverage,technicalCoverage:coverage.technical.coverage,technicalReason:coverage.technical.reason};
 });
 return {shotId:shot.id,title:shot.title,seconds:shot.seconds,mode:settings.stateMode,occurrences,
  movements,checks:fullFrames.flatMap(s=>checkVisualStates(s,{framing:shot.fields.Framing})),planningReview:shot.planningReview??null,
  uniqueArtwork:'Resolve with the existing saved-artwork planner; occurrences are not unique images.'};
}

export function motionSceneGuidance(config:CreativeConfig,shots:ShotSpec[]=[]):string{
 const settings=config.motionPlanning;if(!settings)return '';
 const examples=settings.stateMode==='adaptive'?['intentional-still','head-turn','expression','gesture','door-opening','sit-stand','walk','run','jump','complex-physical'].map(type=>{
  const r=recommendMotionStates({type,subjectId:'example',visible:type,start:0,end:4,importance:'required'},{shotSeconds:4,detail:settings.detail});
  return {type,seconds:4,range:r.desiredRange,phases:r.phases};
 }):[];
 const current=shots.map(shot=>shotMotionPlanning(shot,config)).filter(report=>report!==null).map(report=>({shotId:report.shotId,seconds:report.seconds,occurrences:report.occurrences,movements:report.movements.map(m=>({intentId:m.intentId,subjectId:m.subjectId,visible:m.visible,start:m.start,end:m.end,plannedStates:m.plannedStates,category:m.recommendation.category,range:m.recommendation.desiredRange,phases:m.recommendation.phases,review:m.recommendation.review}))}));
 const budgets=Object.fromEntries(['Asset generation budget','Maximum unique assets','Local generation time preference'].filter(k=>config.details?.fields[k]).map(k=>[k,config.details!.fields[k]]));
 return 'Action-aware planning: first identify each shot beat, visible registered subjects/objects, required versus optional physical actions and shot-relative intervals; then supply semantic planning hints, meaningful phases, distinct states and valid timestamps. '+
  'Preserve the approved story beat, duration and speech verbatim. Each spoken line’s speaker must be a registered character visible in the states that line is spoken over; state whether the face is readable there. Describe visible pose and expression only, never mouth movement or lip-sync. For every state describe placement and scale, posture, expression, object/environment state, intended physical changes and what stays unchanged. Assign each important subject its own phase/action, face visibility and importance. Keep stationary subjects unchanged; describe anonymous crowds collectively. '+
  'Before returning the plan, check each required movement against its linked states and both export rates. For each moving subject, annotate visible physical changes and their initial, intermediate and outcome phases when supported by the actual action. Keep visibility consistent with the intended interval. Environmental movement may occur while characters and the interior remain still; do not invent character movement or phases for a held subject. Use explicit subjectStates for physical progression, and preserve deliberate stills. '+
  'Do not repeat generic descriptions, invent filler gestures, use camera motion as walking, or assume interpolation/rigs/lip-sync. Each state must appear at 24 and 30 fps, first at zero and final strictly before shot end with a hold. Use the same native production and timing contracts. '+
  (settings.stateMode==='adaptive'?'Use the supplied policy examples as advisory starting ranges, adapting duration, complexity, framing and simultaneous actions. Ranges are not hard minimums or proof of artistic quality. ':'')+
  (settings.stateMode==='ai'?'AI decides state coverage freely; policy findings remain advisory and technical validation still applies. ':'')+
  (settings.stateMode==='manual'?'Manual planning: preserve existing state choices unless the user explicitly requests a change. Do not automatically expand or simplify them. Retain unresolved required movements for manual correction, not an invented still substitute. ':'')+
  'Do not sum independent subject counts: compatible actions can share a full-frame state. Respect the 24-state shot ceiling and the existing project-wide unique-image budget. Compatible reuse is unknown until the asset planner checks it. If coverage exceeds budget or executable methods, preserve the required movement and propose an explicit alternative in planningReview (at most 800 characters) for user review; never silently shorten the story, cut action phases or change timing. No extra AI request or artwork generation is authorized. '+
  JSON.stringify({motionPolicy:{version:1,examples,current,budgets},priority:{facial:settings.facialPriority,characters:settings.multiCharacterPriority}})+' ';
}
