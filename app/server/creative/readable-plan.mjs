// Read-only runtime counterparts of the saved Draft/PlanScene/ShotSpec contracts.
// Required fields must exist even when their authored text or collections are empty.
// This checks structure, not creative approval, timing ranges or artistic choices.
const bad=()=>{throw new TypeError('Saved creative plan has an unreadable structure.');};
const object=value=>{if(!value||typeof value!=='object'||Array.isArray(value))bad();};
const string=value=>{if(typeof value!=='string')bad();};
const number=value=>{if(!Number.isFinite(value))bad();};
const boolean=value=>{if(typeof value!=='boolean')bad();};
const list=check=>value=>{if(!Array.isArray(value))bad();for(const item of value)check(item);};
const fields=value=>{object(value);for(const item of Object.values(value))string(item);};
const names=(check,keys)=>Object.fromEntries(keys.split(' ').map(key=>[key,check]));
const shape=(required,optional={})=>value=>{
  object(value);
  for(const [key,check] of Object.entries(required)){if(!Object.hasOwn(value,key))bad();check(value[key]);}
  for(const [key,check] of Object.entries(optional))if(Object.hasOwn(value,key))check(value[key]);
};
const nullable=check=>value=>{if(value!==null)check(value);};
const strings=list(string);
const visualFields={fields,referenceIds:strings,approved:boolean,locked:boolean,revision:number};
const visual=shape(visualFields);
const identity=shape({...visualFields,id:string,referenceUses:strings},{ownGender:boolean});
const profileFields={name:string,description:string};
const profile=shape(profileFields,{identity});
const prop=shape({...profileFields,...visualFields,id:string,referenceUses:strings});
const sceneDialogue=shape({speaker:string,line:string});
const shotDialogue=shape({speakerId:string,line:string});
const motion=shape({...names(string,'subjectId capability action'),...names(number,'entranceSeconds start end exitSeconds intensity speed'),loop:boolean,fields});
const anchor=shape({x:number,y:number},{contactX:number,contactY:number});
const actionState=shape({id:string,at:number,description:string,prompt:string},{anchor});
const progression=shape({at:number,state:string,note:string});
const timing=value=>{
  object(value);
  if(value.type==='interval')shape({type:string,start:number,end:number})(value);
  else if(value.type==='event')shape({type:string,at:number,eventKind:string})(value);
  else bad();
};
const action=value=>{
  shape({
    ...names(string,'id name category subjectId channel objective description initialState finalState direction productionMethod'),
    timing,progression:list(progression),speed:number,intensity:number,transition:shape({duration:number,easing:string}),hold:boolean,keyStates:strings,
    guidance:shape(names(string,'positive negative framing perspective lighting transparency generationBackground alignment')),
    dependencies:shape(names(strings,'previous next concurrent requires conflicts')),details:fields,
  },{visualStates:list(actionState),motionType:string})(value);
};
const subjectState=shape({identityId:string},{
  ...names(string,'appearance clothing pose placement expression importance action facing depth target phase'),changes:boolean,faceVisible:boolean,
});
const stateDirection=shape({state:string,change:string,preserve:string},{
  ...names(string,'faceImportance stateId primaryConditioningId shotDescription focus placement framing visibleText expression changes composition foreground midground background lighting atmosphere perspective cameraDirection continuity'),
  subjectStates:list(subjectState),manualOverride:boolean,visibleSubjectIds:strings,
});
// Historical full-frame plans can omit the derived hint: the existing local repair handles it.
// Authored action detail maps can also be partial; validate their values without adding fields.
const sequence=shape({
  ...names(string,'id name kind subjectId track method perspective description action positive negative continuity reuseKey'),
  ...names(number,'start end speed'),...names(boolean,'loop hold alpha'),poses:strings,
},{
  frameHint:number,fullFrame:boolean,visualStateIds:strings,stateDirections:list(stateDirection),actionSchemaVersion:number,actions:list(action),
  actionCycle:shape({duration:number,phase:number,finalBehavior:string}),
});
const motionIntent=shape({
  ...names(string,'id subjectId type visible evidence importance coverage reason'),start:number,end:number,actionIds:strings,
},{
  sequenceIds:strings,steps:list(shape({at:number,visible:string})),
  planning:shape({},{...names(string,'category pattern complexity'),continuous:boolean,storyCritical:boolean}),
});
const compatibility=shape({...names(string,'firstSequenceId firstActionId secondSequenceId secondActionId status'),tracksSeparated:boolean});
const shot=shape({
  ...names(string,'id title camera'),seconds:number,fields,style:fields,
  characterIds:strings,objectIds:strings,reuseIds:strings,dialogue:list(shotDialogue),motions:list(motion),assets:list(shape({kind:string,name:string})),
},{
  planningReview:string,intentionalStill:shape({reason:string,basis:string}),sequences:list(sequence),motionIntents:list(motionIntent),actionCompatibility:list(compatibility),
});
const production=shape({...names(string,'id objective emotion'),style:fields,shots:list(shot)});
const scene=shape({
  ...names(string,'title beat narration environment shot art motion transition audio'),seconds:number,
  characters:strings,sourceIds:strings,dialogue:list(sceneDialogue),
},{production,home:shape({family:string,room:string})});
const household=shape({name:string,members:strings,decor:shape({wall:string,roof:string,kitchen:strings,living:strings,bedroom:strings})},{address:string,houseId:string});
const plan=shape({
  schemaVersion:number,...names(string,'title logline storyArc'),characters:list(profile),environments:list(profile),scenes:list(scene),
},{
  continuity:string,props:list(prop),script:fields,artDirection:visual,households:list(household),
  stagedPlanning:shape({approvedScript:nullable(string),planned:fields},{approvedScenes:fields}),
});

/** Never normalize, truncate or write saved data, including unknown additive fields. */
export function assertReadablePlan(draft){plan(draft);}

// Saved settings use the same non-mutating boundary as saved drafts. Legacy
// configurations may omit later optional features or hold partial generation
// preferences; authoring validation/default application stays in settingsInput.
const source=shape({...names(string,'id title url excerpt'),verified:boolean});
const generation=shape({},{
  checkpoint:nullable(string),referenceConditioning:nullable(shape({weight:number,startAt:number,endAt:number})),
  ...names(boolean,'characterConsistency environmentConsistency frameContinuity approveOpeningFrameFirst inspection'),
  ...names(string,'productionMode poseGuidance referenceGeneration quality seedMode referenceStrength'),maxRetries:number,seed:number,
});
const config=shape({
  genre:strings,...names(string,'style language quality mode'),duration:number,dialogue:boolean,captions:boolean,sources:list(source),
},{
  sceneCount:number,shotsPerScene:number,visualTheme:string,renderingStyle:string,generation,
  details:shape({fields},{research:string}),
  motionPlanning:shape({version:number,...names(string,'detail stateMode facialPriority multiCharacterPriority')}),
});
export function assertReadableConfig(value){config(value);}
