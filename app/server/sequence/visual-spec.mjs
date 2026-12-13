import {promptDiagnostics} from '../../shared/prompt-diagnostics.ts';
import {resolveRenderingStyle,renderingStyleRegistryVersion} from '../../shared/rendering-styles.ts';
import {resolveFrameVisualContext} from '../../shared/visual-context.ts';

const text=v=>typeof v==='string'?v.replace(/\s+/g,' ').trim():'';
const pairs=(fields,keys)=>keys.flatMap(key=>text(fields?.[key])?[{label:key,value:text(fields[key])}]:[]);
const identityKeys={
 character:['Ethnicity and race','Age','Physical appearance','Anatomy and proportions','Facial characteristics','Hair','Clothing','Accessories','Appearance restrictions'],
 background:['Location description','Architecture','Landscape','Atmosphere','Lighting','Color palette','Environmental details'],
 object:['Materials','Colors','Relative scale'],
};
/** Explicit current-state and stable shot fields are not filtered by keywords.
 * Legacy mixed-purpose instructions remain optional, not authoritative. */
export function resolveFullFrameVisual({shot,sequence,scene,subjects,style,visual,state,stateDirection,draft,legacyBudget=false,assetType='keyframe',previousState=null,stateAt=null,stateIndex=null,stateCount=null,sourceStateIndex=null,sourceStateCount=null,stateId=null,previousStateId=null}){
 const fields=shot.fields??{},animated=sequence.method==='frames',fragments=[],overrides=[];
 const progression=resolveFrameProgression({assetType,state:state||(!sequence.poses?.length?sequence.action:''),previousState,stateAt,stateIndex,stateCount,sourceStateIndex,sourceStateCount,stateId,previousStateId,stateDirection,method:sequence.method});
 const overridesEnabled=!legacyBudget;
 const hasOverride=key=>overridesEnabled&&stateDirection?.[key]!==undefined;
 const override=(key,original)=>{if(!hasOverride(key))return original;overrides.push(key);return stateDirection[key];};
 const add=(label,value,required=false)=>{
   const v=text(value);if(v)fragments.push({label,value:v,required});
 };
 add('Composition','complete full-frame cinematic composition; single finished shot, not a reference sheet',true);
 add('Current visual state',state||(!animated?sequence.action:''),true);
 add('Shot description',override('shotDescription',shot.description),true);
 add('Shot composition',override('composition',shot.composition),true);
 add('Shot framing',hasOverride('composition')||overridesEnabled&&stateDirection?.framing?'':shot.shot,true);
 const effectiveFields={...fields,...(hasOverride('composition')?{Framing:'','Camera angle':'','Visual focus':''}:{}),...(stateDirection?.focus?{'Visual focus':stateDirection.focus}:{}),...(stateDirection?.placement?{'Subject placement':stateDirection.placement}:{}),...(stateDirection?.framing?{Framing:stateDirection.framing,'Camera angle':''}:{}),...(Array.isArray(stateDirection?.visibleSubjectIds)?{'Visible subjects':subjects.length?subjects.map(x=>x.subject.name).join(', '):'No registered subjects visible'}:{})};
 for(const key of ['foreground','midground','background']){const label=key[0].toUpperCase()+key.slice(1);effectiveFields[label]=override(key,effectiveFields[label]);}
 for(const p of pairs(effectiveFields,['Visual focus','Framing','Camera angle','Subject placement','Foreground','Midground','Background','Visible subjects']))add(p.label,p.value,true);
 add('Perspective',override('perspective',overridesEnabled&&(stateDirection?.framing||hasOverride('composition'))?'':sequence.perspective),true);
 if(!legacyBudget&&(animated&&(hasOverride('composition')||stateDirection?.changes)||hasOverride('shotDescription'))){
   overrides.push('mixed complete artwork direction');
   add('State precedence','Depict the current visual state. Keep only unaffected shot details; current changes override earlier states.',true);
 }else add('Complete artwork direction',sequence.description,true);
 add('Visible text',stateDirection?.visibleText??fields['Visible text'],true);
 add('Current expression',stateDirection?.expression,true);
 add('Elements changing now',stateDirection?.changes,true);
 add('Preserve in this state',stateDirection?.preserve,true);
 // Camera movement describes an authored shot, not the preceding reference pose.
 add('Camera direction',override('cameraDirection',overridesEnabled&&(stateDirection?.framing||hasOverride('composition'))?'':shot.camera));
 for(const key of ['lighting','atmosphere']){const label=key[0].toUpperCase()+key.slice(1);add(label,override(key,fields[label]),!legacyBudget);}
 for(const {kind,subject} of subjects){
   const identity=subject.identity??subject;
   const subjectState=legacyBudget?null:stateDirection?.subjectStates?.find(s=>s.identityId===identity.id);
   const identityFields={...identity.fields};
   // Explicit mutable appearance replaces mixed legacy descriptions, not just
   // the clothing field; structured unaffected identity facts still survive.
   if(subjectState?.appearance!==undefined)for(const key of ['Physical appearance','Anatomy and proportions','Facial characteristics','Hair','Appearance restrictions'])delete identityFields[key];
   if(subjectState?.clothing!==undefined){delete identityFields.Clothing;delete identityFields.Accessories;}
   const facePriority=stateDirection?.faceImportance;
   const faceRequested=facePriority==='required'||facePriority==='useful';
   const showFaceDetail=kind==='character'&&faceRequested&&subjectState?.faceVisible!==false&&subjectState?.depth!=='background'&&subjectState?.importance!=='extra'&&subjectState?.importance!=='crowd';
   const faceVisibility=subjectState?.faceVisible===false?'face intentionally not visible in this state':subjectState?.faceVisible===true?'face visible in this state':showFaceDetail?'facial features should remain readable where the authored framing permits':'';
   const value=[text(subject.name),subjectState?.appearance!==undefined||subjectState?.clothing!==undefined?'':text(subject.description),...pairs(identityFields,(identityKeys[kind]??[]).filter(key=>kind!=='background'||!hasOverride(key==='Lighting'?'lighting':key==='Atmosphere'?'atmosphere':'__none__'))).map(p=>p.label+': '+p.value),...(subjectState?.importance?[subjectState.importance+' subject']:[]),...['appearance','clothing','pose','placement','expression','action','facing','depth','target'].flatMap(key=>subjectState?.[key]?[(({target:'interacting with'})[key]??key)+': '+subjectState[key]]:[]),...(faceVisibility?[faceVisibility]:[]),...(subjectState?.changes===false?['remains stationary, unchanged from the preceding state']:[])].filter(Boolean).join('; ');
   add(kind==='background'?'Location appearance':kind==='character'?'Character identity if visible':'Object identity if visible',value,!legacyBudget);
 }
 add('Continuity',!legacyBudget&&stateDirection?.subjectStates?.some(s=>s.clothing!==undefined||s.appearance!==undefined)?'Preserve unaffected identity, camera perspective and location; honor the explicitly authored appearance changes.':'Preserve identity, established clothing, camera perspective, location and unaffected details; depict only the current visible state.');
 if(hasOverride('continuity'))add('State continuity',override('continuity',sequence.continuity),true);
 else{add('Shot continuity',fields.Continuity);add('State continuity',sequence.continuity);add('Project continuity',draft.continuity);}
 const technique=resolveRenderingStyle(visual.renderingStyle);
 add('Rendering style',visual.renderingStyle+'; '+(technique?.positive??''),!legacyBudget);
 for(const p of pairs(style,['Color palette','Lighting style','Shading technique','Texture preferences','Contrast','Composition preferences','Camera aesthetic','Character design rules','Environment design rules','Visual restrictions']))add(p.label,p.value);
 add('Visual theme',visual.visualTheme);
 // Legacy free text can contain future events or operational notes. Do not
 // inherit whole-action/pose lists into every animated state. A still has no
 // future frame; its existing explicit instructions remain useful.
 if(!animated&&!hasOverride('shotDescription')){
   for(const p of pairs(fields,['Poses','Expressions','Clothing variations','Image generation instructions']))add(p.label,p.value);
   add('Artwork instructions',sequence.positive);
 }else if(animated&&!state){
   // The existing validator handles malformed empty state lists; report rather
   // than invent a visual state.
   add('Artwork instructions',sequence.positive);
 }
 add('Style guidance',style['Positive prompt']);
 const visibleText=text(stateDirection?.visibleText??fields['Visible text']);
 const negativeParts=[technique?.negative,'comic panels, storyboard grid, character sheet, expression sheet, collage, duplicate subjects, split screen, multiple views',
  'lowres, watermark, deformed anatomy',visibleText?'':'unwanted text',style['Negative prompt'],sequence.negative].map(text).filter(Boolean);
 // Authored negatives may still contradict exact text; surface the conflict,
 // do not silently remove a user's explicit restriction.
 const textConflict=!!visibleText&&/\b(?:no text|illegible text|text|letters|numbers|typography)\b/i.test([style['Negative prompt'],sequence.negative].filter(Boolean).join(' '));
 const framing=fragments.filter(f=>['Shot composition','Shot framing','Framing','Camera angle','Perspective'].includes(f.label)).map(f=>f.value).join('. ');
 const focus=text(effectiveFields['Visual focus']);
 const visibleIds=new Set(subjects.map(({subject})=>(subject.identity??subject).id));
 const conflicts=[];
 if(!legacyBudget){
   if(stateDirection?.primaryConditioningId&&!visibleIds.has(stateDirection.primaryConditioningId))conflicts.push({code:'invisible-primary',severity:'blocking',detail:'Primary conditioning identity is not visible in this state.'});
   for(const item of stateDirection?.subjectStates??[])if(!visibleIds.has(item.identityId))conflicts.push({code:'invisible-subject-state',severity:'blocking',detail:'A subject-state override targets an invisible identity.'});
   if(textConflict)conflicts.push({code:'visible-text-negative',severity:'warning',detail:'Authored negative guidance may conflict with required visible text.'});
   if(!text(state)&&animated)conflicts.push({code:'missing-state',severity:'blocking',detail:'Animated visual occurrence has no visible state description.'});
 }
 const faceReadabilityWarning=()=>{
   if(legacyBudget||stateDirection?.faceImportance!=='required')return null;
   const wide=/\b(?:wide|establishing|long shot|aerial|distant|extreme long)\b/i.test(framing);
   const limitedSubjects=(stateDirection?.subjectStates??[]).filter(item=>item.importance==='primary'||item.importance==='secondary').filter(item=>item.faceVisible===false||item.depth==='background');
   if(!wide&&!limitedSubjects.length)return null;
   const reasons=[wide?'the authored framing is wide or distant':'',limitedSubjects.length?'a primary or secondary subject is distant or has its face marked not visible':''].filter(Boolean).join('; ');
   return `Required facial readability may not be achievable because ${reasons}. Review the authored face visibility and framing; the compiler did not change the camera.`;
 };
 const faceWarning=faceReadabilityWarning();
 const reviewWarnings=[...(!legacyBudget&&overrides.length?['Structured overrides have precedence. Review retained identity descriptions, style guidance and other free text for contradictory instructions; semantic compatibility is not automatically verified.']:[]),...(faceWarning?[faceWarning]:[])];
 const resolvedContext=resolveFrameVisualContext({assetType:progression.assetType,renderingStyle:visual.renderingStyle,state:text(state)||(!animated?text(sequence.action):''),previousState:progression.previousState,
   sequenceId:sequence.id,occurrenceId:progression.stateId??shot.id,previousOccurrenceId:progression.previousStateId,stateAt:progression.at,stateIndex:progression.index,stateCount:progression.count,
   sourceStateIndex:progression.sourceStateIndex,sourceStateCount:progression.sourceStateCount,faceImportance:stateDirection?.faceImportance,
   fragments,identities:subjects.map(({kind,subject})=>({id:(subject.identity??subject).id,name:subject.name,kind,description:subject.description,fields:(subject.identity??subject).fields??{}})),subjectStates:legacyBudget?[]:stateDirection?.subjectStates??[],negativeInstructions:negativeParts.map(text).filter(Boolean).join(', ')});
 resolvedContext.ambiguities=conflicts.map(conflict=>({code:conflict.code,source:conflict.detail,detail:conflict.detail}));
 return {fragments,overrides,negativeParts,visibleText,textConflict,technique,renderingStyle:visual.renderingStyle,framing,focus,primaryConditioningId:stateDirection?.primaryConditioningId??null,reviewWarnings,conflicts,visibleIdentities:subjects.map(({kind,subject})=>({id:(subject.identity??subject).id,name:subject.name,kind})),subjectStates:legacyBudget?[]:stateDirection?.subjectStates??[],stateProgression:progression,resolvedContext,
   mixedLegacyInstructionsOmitted:animated&&!!(sequence.action||sequence.positive||fields.Poses||fields.Expressions||fields['Image generation instructions'])};
}
/** Preserve authored progression metadata without deriving movement or missing states. */
export function resolveFrameProgression({assetType='keyframe',state='',previousState=null,stateAt=null,stateIndex=null,stateCount=null,sourceStateIndex=null,sourceStateCount=null,stateId=null,previousStateId=null,stateDirection=null,method='frames'}={}){
 const subjectStates=stateDirection?.subjectStates??[];
 return {assetType,stateId:stateId??stateDirection?.stateId??null,previousStateId:previousStateId??null,at:Number.isFinite(stateAt)?stateAt:null,index:Number.isInteger(stateIndex)?stateIndex:null,
  count:Number.isInteger(stateCount)?stateCount:null,currentState:text(state)||null,previousState:text(previousState)||null,
  sourceStateIndex:Number.isInteger(sourceStateIndex)?sourceStateIndex:null,sourceStateCount:Number.isInteger(sourceStateCount)?sourceStateCount:null,
  previousStatePurpose:previousState?'Continuity context only; the current authored state takes precedence.':null,
  changeMagnitude:stateDirection?.change??'unknown',authoredChange:text(stateDirection?.changes)||null,
  preserve:text(stateDirection?.preserve)||null,intentionallyStatic:method==='static'||subjectStates.length>0&&subjectStates.every(item=>item.changes===false)};
}
/** Keep legacy recipes readable; the current compiler retains every unique authored fragment. */
export function compileFullFrameVisual(input){
 const {legacyBudget=false,previousBudget=false}=input;
 const compact=!legacyBudget&&!previousBudget;
 const specification=resolveFullFrameVisual(input);
 const progression=specification.stateProgression;
 const {fragments:original,overrides,negativeParts,visibleText,textConflict,technique,renderingStyle,mixedLegacyInstructionsOmitted}=specification;
 let fragments=original;
 if(compact){
   const names=specification.visibleIdentities.filter(x=>x.kind!=='background').map(x=>x.name).join(', ')||specification.visibleIdentities.map(x=>x.name).join(', ');
   const state=text(input.state)||(input.sequence.method==='static'?text(input.stateDirection?.shotDescription??input.sequence.description):'');
   const head=[...(names?[{label:'Visible subjects',value:names,required:true}]:[]),...(state?[{label:'Current visual state',value:state,required:true}]:[])];
   const framingLabels=new Set(['Shot framing','Framing','Camera angle','Perspective','Visual focus','Shot composition','Subject placement']);
   const styleLabels=new Set(['Rendering style','Color palette','Lighting style','Shading technique','Texture preferences','Contrast','Composition preferences','Camera aesthetic','Character design rules','Environment design rules','Visual restrictions','Visual theme','Style guidance']);
   const rest=original.filter(f=>!(state&&['Current visual state','Complete artwork direction'].includes(f.label)&&f.value===state)&&!(names&&f.label==='Visible subjects'&&f.value===names));
   fragments=[...head,...rest.filter(f=>framingLabels.has(f.label)),...rest.filter(f=>!framingLabels.has(f.label)&&!styleLabels.has(f.label)),...rest.filter(f=>styleLabels.has(f.label))];
 }
 const selected=[],omissions=[],seen=new Set();
 const keyOf=f=>legacyBudget?f.value.toLowerCase():f.label+'\0'+f.value.toLowerCase();
 const unique=fragments.filter((f,i)=>fragments.findIndex(x=>keyOf(x)===keyOf(f))===i).map(f=>legacyBudget?f:{...f,required:fragments.some(x=>keyOf(x)===keyOf(f)&&x.required)});
 const format=f=>compact?compactText(f):f.label+': '+f.value;
 const order=legacyBudget?fragments:unique;
 for(const f of order){
   const key=keyOf(f);
   if(seen.has(key))continue;seen.add(key);
   selected.push(format(f));
 }
 const negative=[...new Set(negativeParts)];
 return {positive:selected.join(', '),negative:negative.join(', '),visualContext:specification.resolvedContext,compiler:{
   version:legacyBudget?6:previousBudget?9:10,overrides,styleRegistryVersion:renderingStyleRegistryVersion,styleGuidance:technique?.positive??renderingStyle,negativeStyleGuidance:technique?.negative??'',
   wordBudget:null,conditioning:'No hard word budget; actual checkpoint tokenizer and CLIP chunking are unmeasured.',tokenDiagnostics:promptDiagnostics(selected.join(', '),negative.join(', '),{priorityOrder:unique.filter(f=>f.required).map(f=>f.label)}),stateProgression:progression,resolvedVisualContext:specification.resolvedContext,omissions,
   requiredOmissions:omissions.filter(o=>o.required).map(o=>o.field),
   visibleText:visibleText||null,textConflict,textLimitation:visibleText?'Exact text is requested but its legibility is not verified by the image model. Inspect the result; no perspective-tracked overlay is implemented.':null,
   mixedLegacyInstructionsOmitted,reviewWarnings:specification.reviewWarnings,conflicts:specification.conflicts,resolvedSpecification:{fragments,overrides,visibleText:visibleText||null,framing:specification.framing,focus:specification.focus,primaryConditioningId:specification.primaryConditioningId,visibleIdentities:specification.visibleIdentities,subjectStates:specification.subjectStates}
 }};
}

/** Format after routing the actual checkpoint. Do not guess tokenizer counts,
 * rewrite authored facts, or modify an explicit user correction. */
/** Counts are exact characters/whitespace-delimited words, not encoder tokens. */
export function promptBudgetEvidence(positive,negative,{checkpoint=null,explicit=false}={}){
 return {...promptDiagnostics(positive,negative,{checkpoint}),tokenizer:'unavailable',explicit,automaticCharacterBudget:null,automaticWordBudget:null,overConservativeBudget:false};
}
// Two directions are reworded in the compact prompt; reordering has to recognise both wordings.
function compactText(f){
 if(f.label==='Composition')return 'Single finished full-frame cinematic shot, not a reference sheet';
 if(f.label==='Continuity')return f.value.startsWith('Preserve unaffected')?'Preserve unaffected identity, camera perspective and location; honor authored appearance changes.':'Preserve identity, established clothing, camera perspective, location and unaffected details; current state only.';
 return f.label+': '+f.value;
}
// What the picture shows, in reading order. Image models weigh the opening words most.
const leading=['Current visual state','Complete artwork direction','Shot description','Shot composition','State precedence','Visible subjects','Framing','Shot framing','Camera angle','Visual focus','Subject placement','Rendering style','Visible text','Current expression','Elements changing now','Character identity if visible','Object identity if visible','Location appearance'];
/** Reorders the dispatched prompt only; saved artwork is still matched on the compiled order.
 * Returns the prompt unchanged unless every part of it is accounted for. */
export function leadWithSubject(positive,fragments=[]){
 const parts=[...new Map(fragments.flatMap(f=>[[f.label+': '+f.value,f.label],[compactText(f),f.label]]))].filter(([part])=>positive.includes(part));
 let rest=positive;
 for(const [part] of [...parts].sort((a,b)=>b[0].length-a[0].length))rest=rest.replace(part,'');
 if(!parts.length||rest.replace(/(?:, )/g,''))return positive;
 const rank=label=>{const i=leading.indexOf(label);return i<0?leading.length:i;};
 return parts.map(([part,label])=>({part,at:positive.indexOf(part),rank:rank(label)})).sort((a,b)=>a.rank-b.rank||a.at-b.at).map(x=>x.part).join(', ');
}
/** Who is in the picture is listed by the compiler and again by the shot's own field. Dispatch keeps the first list when
 * the second only repeats registered names; anything else authored there is kept. */
function statedOnce(positive,fragments=[],identities=[]){
 const lists=fragments.filter(f=>f.label==='Visible subjects').map(compactText).filter((part,i,all)=>all.indexOf(part)===i);
 if(lists.length<2)return positive;
 const known=new Set(identities.map(x=>x.name));
 let out=positive;
 for(const part of lists.slice(1)){
   const at=out.lastIndexOf(', '+part);
   if(at>0&&part.slice('Visible subjects: '.length).split(', ').every(name=>known.has(name)))out=out.slice(0,at)+out.slice(at+part.length+2);
 }
 return out;
}
export function formatCheckpointPrompt(positive,{model,renderingStyle,explicit=false,prioritizeSubject=false,fragments,identities}={}){
 const tags='masterpiece, best quality';
 if(explicit)return {positive,strategy:'Explicit user prompt; no checkpoint formatting applied'};
 const led=leadWithSubject(positive,fragments),order=led!==positive?'subject first':'compiler order kept';
 positive=statedOnce(led,fragments,identities);
 if(model==='animagine'){
   const tagged=positive.startsWith(tags)||positive.endsWith(tags)?positive:prioritizeSubject?positive+', '+tags:tags+', '+positive;
   return {positive:tagged,strategy:`Animagine XL quality tags and complete visual fragments (${order})`};
 }
 return {positive,strategy:(model==='sdxl'?'SDXL descriptive visual fragments':'Descriptive fragments; custom checkpoint tokenizer and conventions are unverified')+` (${order})`};
}
