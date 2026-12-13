import {renderingStyleRegistryVersion} from './rendering-styles.ts';

/** Ephemeral semantic view of approved visual data. It is not a plan or persistence schema. */
export type VisualSourceScope='project'|'identity'|'scene'|'shot'|'sequence'|'state'|'asset'|'manual-prompt';
export type VisualDetailStatus='required'|'optional'|'unresolved';
export type VisualDetail<T=string>={value:T;status:VisualDetailStatus;source:{scope:VisualSourceScope;id?:string;field?:string};authored:boolean};
export type VisualSubjectKind='character'|'environment'|'object'|'other';
export type VisualSubjectImportance='primary'|'secondary'|'supporting'|'extra'|'crowd';
export type ResolvedVisualContext={
  contractVersion:1;
  asset:{type:string;id?:string;name:string;purpose:string};
  state:{sequenceId?:string;occurrenceId?:string;description?:VisualDetail;previousOccurrenceId?:string;previousDescription?:VisualDetail;previousPurpose?:string;at?:number;index?:number;count?:number;sourceIndex?:number;sourceCount?:number};
  subjects:Array<{identityId:string;name:string;kind:VisualSubjectKind;canonical:Record<string,VisualDetail>;activeAppearance:Record<string,VisualDetail>;visibility:VisualDetail<'visible'|'partially-visible'|'concealed'|'unspecified'>;placement?:VisualDetail;importance?:VisualDetail<VisualSubjectImportance>;faceVisible?:VisualDetail<boolean>;relationships:VisualDetail[]}>;
  composition:Record<string,VisualDetail>;
  lighting:Record<string,VisualDetail>;
  atmosphere:Record<string,VisualDetail>;
  style:{name:string;registryVersion:number;direction:Record<string,VisualDetail>;checkpoint?:string};
  constraints:{positive:VisualDetail[];negative:VisualDetail[];requiredText:VisualDetail[]};
  continuity:VisualDetail[];
  provenance:Array<{field:string;source:VisualSourceScope;id?:string;authored:boolean}>;
  ambiguities:Array<{code:string;subjectId?:string;field?:string;source?:string;detail:string}>;
  /** Exact adapted source values are retained so existing formatters need not paraphrase. */
  source:{description:string;fields:Record<string,string>;fragments:Array<{label:string;value:string;required?:boolean}>};
};

type RefInput={assetType?:string;kind?:string;face?:boolean;name:string;description?:string;fields?:Record<string,string>;renderingStyle?:string;style?:string;theme?:string;promptOverride?:string|null;prompt?:string|null;negativeOverride?:string|null;negative?:string|null;appearanceState?:{identityId?:string;appearance?:string;clothing?:string};id?:string};
const nonempty=(v:unknown)=>typeof v==='string'&&v.trim().length>0;
const detail=<T=string>(value:T,source:{scope:VisualSourceScope;id?:string;field?:string},status:VisualDetailStatus='optional'):VisualDetail<T>=>({value,status,source,authored:true});
const sourceKind=(type:string):VisualSubjectKind=>type.includes('character')||type==='face-reference'?'character':type.includes('environment')||type==='background'?'environment':type.includes('object')?'object':'other';

/** Adapts either native or external reference compilation inputs without altering authored facts. */
export function resolveReferenceVisualContext(input:RefInput):ResolvedVisualContext{
  const rawType=input.assetType??input.kind??'reference';
  const assetType=rawType==='character'?input.face?'face-reference':'character-reference':rawType==='background'?'environment-reference':rawType==='object'?'object-reference':rawType;
  const style=input.renderingStyle??input.style??'Illustrated',fields={...(input.fields??{})};
  const kind=sourceKind(assetType),sourceId=input.id;
  const canonical=Object.fromEntries(Object.entries(fields).filter(([,v])=>nonempty(v)).map(([key,value])=>[key,detail(value,{scope:'identity',id:sourceId,field:key})]));
  const activeAppearance:Record<string,VisualDetail>={};
  if(nonempty(input.appearanceState?.appearance))activeAppearance.Appearance=detail(input.appearanceState!.appearance!,{scope:'state',id:input.appearanceState!.identityId,field:'appearance'},'required');
  if(nonempty(input.appearanceState?.clothing))activeAppearance.Clothing=detail(input.appearanceState!.clothing!,{scope:'state',id:input.appearanceState!.identityId,field:'clothing'},'required');
  const allFields={...fields,...(nonempty(input.description)?{Description:input.description!}:{})};
  const provenance:ResolvedVisualContext['provenance']=Object.keys(allFields).map(field=>({field,source:'identity',id:sourceId,authored:true}));
  for(const [field,value] of [['style',input.style??input.renderingStyle],['theme',input.theme]] as const)if(nonempty(value))provenance.push({field,source:'project',authored:true});
  if(input.promptOverride??input.prompt)provenance.push({field:'positive prompt override',source:'manual-prompt',authored:true});
  if(input.negativeOverride??input.negative)provenance.push({field:'negative prompt override',source:'manual-prompt',authored:true});
  const placement=fields['Placement']?detail(fields['Placement'],{scope:'identity',id:sourceId,field:'Placement'}):undefined;
  const visibilityValue=(fields['Visibility']??'').toLowerCase();
  const visibility=visibilityValue.includes('conceal')? 'concealed':visibilityValue.includes('partial')?'partially-visible':visibilityValue.includes('visible')?'visible':'unspecified';
  return {contractVersion:1,asset:{type:assetType,id:sourceId,name:input.name,purpose:assetType},state:{description:nonempty(input.description)?detail(input.description!,{scope:'identity',id:sourceId,field:'description'}):undefined},
    subjects:[{identityId:sourceId??input.name,name:input.name,kind,canonical,activeAppearance,visibility:detail<'visible'|'partially-visible'|'concealed'|'unspecified'>(visibility,{scope:'identity',id:sourceId,field:fields['Visibility']?'Visibility':undefined}),placement,relationships:[]}],
    composition:{},lighting:fields['Lighting']?{lighting:detail(fields['Lighting'],{scope:'identity',id:sourceId,field:'Lighting'})}:{},atmosphere:fields['Atmosphere']?{atmosphere:detail(fields['Atmosphere'],{scope:'identity',id:sourceId,field:'Atmosphere'})}:{},
    style:{name:style,registryVersion:renderingStyleRegistryVersion,direction:input.theme?{theme:detail(input.theme,{scope:'project',field:'theme'})}:{}},
    constraints:{positive:input.promptOverride??input.prompt?[detail(input.promptOverride??input.prompt!,{scope:'manual-prompt',field:'positive'},'required')]:[],negative:input.negativeOverride??input.negative?[detail(input.negativeOverride??input.negative!,{scope:'manual-prompt',field:'negative'},'required')]:[],requiredText:[]},continuity:[],provenance,ambiguities:[],
    source:{description:input.description??'',fields,fragments:[]}};
}

type FrameInput={assetType:'opening-frame'|'keyframe';renderingStyle:string;state:string;previousState?:string|null;fragments:Array<{label:string;value:string;required?:boolean}>;identities?:Array<{id:string;name:string;kind:VisualSubjectKind|'background';fields?:Record<string,string>;description?:string}>;subjectStates?:Array<{identityId:string;appearance?:string;clothing?:string;pose?:string;placement?:string;action?:string;expression?:string;facing?:string;depth?:string;target?:string;changes?:boolean;importance?:VisualSubjectImportance;faceVisible?:boolean}>;faceImportance?:'required'|'useful'|'none';stateAt?:number;stateIndex?:number;stateCount?:number;sourceStateIndex?:number;sourceStateCount?:number;sequenceId?:string;occurrenceId?:string;previousOccurrenceId?:string;aspectRatio?:string|null;negativeInstructions?:string};
/** Adapts already-resolved shot/state inputs; it does not select states or infer absent details. */
export function resolveFrameVisualContext(input:FrameInput):ResolvedVisualContext{
  const scope:VisualSourceScope=input.stateAt===undefined?'shot':'state';
  const fragments=input.fragments.filter(x=>nonempty(x.value));
  const fragmentMap=Object.fromEntries(fragments.map(f=>[f.label,detail(f.value,{scope,id:input.occurrenceId,field:f.label},f.required?'required':'optional')]));
  const subjectStates=new Map((input.subjectStates??[]).map(s=>[s.identityId,s]));
  const subjects=(input.identities??[]).map(identity=>{
    const state=subjectStates.get(identity.id),canonical=Object.fromEntries(Object.entries(identity.fields??{}).filter(([,v])=>nonempty(v)).map(([key,value])=>[key,detail(value,{scope:'identity',id:identity.id,field:key})]));
    const activeAppearance:Record<string,VisualDetail>={};
    for(const key of ['appearance','clothing','pose','placement','action','expression','facing','depth','target'] as const)if(nonempty(state?.[key]))activeAppearance[key]=detail(state![key]!,{scope:'state',id:input.occurrenceId,field:key},'required');
    const vis=identity.fields?.Visibility?.toLowerCase()??'';
    const visibility=vis.includes('conceal')?'concealed':vis.includes('partial')?'partially-visible':vis.includes('visible')?'visible':'unspecified';
    return {identityId:identity.id,name:identity.name,kind:identity.kind==='background'?'environment':identity.kind,canonical,activeAppearance,visibility:detail<'visible'|'partially-visible'|'concealed'|'unspecified'>(visibility,{scope:'shot',id:identity.id,field:identity.fields?.Visibility?'Visibility':undefined}),placement:state?.placement?detail(state.placement,{scope:'state',id:input.occurrenceId,field:'placement'},'required'):undefined,importance:state?.importance?detail(state.importance,{scope:'state',id:input.occurrenceId,field:'importance'},'required'):undefined,faceVisible:state?.faceVisible!==undefined?detail(state.faceVisible,{scope:'state',id:input.occurrenceId,field:'faceVisible'},'required'):undefined,relationships:[]};
  });
  const provenance:ResolvedVisualContext['provenance']=fragments.map(f=>({field:f.label,source:scope,id:input.occurrenceId,authored:true}));
  for(const identity of input.identities??[])for(const field of Object.keys(identity.fields??{}))provenance.push({field,source:'identity',id:identity.id,authored:true});
  for(const field of ['style','negative prompt'])if(field==='style'||input.negativeInstructions)provenance.push({field,source:field==='style'?'project':'manual-prompt',authored:true});
  const pick=(keys:string[])=>Object.fromEntries(Object.entries(fragmentMap).filter(([k])=>keys.includes(k)));
  const requiredText=fragmentMap['Visible text']?[fragmentMap['Visible text']]:[];
  return {contractVersion:1,asset:{type:input.assetType,purpose:input.assetType,name:input.state},state:{sequenceId:input.sequenceId,occurrenceId:input.occurrenceId,description:detail(input.state,{scope,id:input.occurrenceId,field:'state'},'required'),...(input.previousState?{previousOccurrenceId:input.previousOccurrenceId,previousDescription:detail(input.previousState,{scope:'state',id:input.previousOccurrenceId,field:'previous state'}),previousPurpose:'Continuity context only; the current authored state takes precedence.'}:{}),...(input.stateAt!==undefined?{at:input.stateAt}:{}),...(input.stateIndex!==undefined?{index:input.stateIndex}:{}),...(input.stateCount!==undefined?{count:input.stateCount}:{}),...(input.sourceStateIndex!==undefined?{sourceIndex:input.sourceStateIndex}:{}),...(input.sourceStateCount!==undefined?{sourceCount:input.sourceStateCount}:{})},subjects,
    composition:{...pick(['Composition','Shot composition','Shot framing','Framing','Perspective','Camera direction','Subject placement','Foreground','Midground','Background','Visible subjects']),...(input.faceImportance?{faceImportance:detail(input.faceImportance,{scope:'state',id:input.occurrenceId,field:'faceImportance'},input.faceImportance==='required'?'required':'optional')}:{})},lighting:pick(['Lighting']),atmosphere:pick(['Atmosphere']),
    style:{name:input.renderingStyle,registryVersion:renderingStyleRegistryVersion,direction:pick(['Rendering style'])},constraints:{positive:fragments.filter(f=>f.required).map(f=>fragmentMap[f.label]).filter((x):x is VisualDetail=>Boolean(x)),negative:input.negativeInstructions?[detail(input.negativeInstructions,{scope:'manual-prompt',field:'negative'},'required')]:[],requiredText},
    continuity:fragments.filter(f=>/continuity|preserve/i.test(f.label)).map(f=>fragmentMap[f.label]).filter((x):x is VisualDetail=>Boolean(x)),provenance,ambiguities:[],source:{description:input.state,fields:{},fragments}};
}
