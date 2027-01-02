/** Check video: what does not sit right in each shot, and the change that puts it right. No AI. */
import {continuityProblems} from './continuity.mjs';
import {planProblems} from './story-plan.mjs';
import {seatedAt} from './stick/natural.mjs';
import {approvedViews} from './stick/designs.mjs';
import {ofShape,viewOf} from './stick/views.mjs';
import {fixItems,planFindings,textHash,type CheckSheet,type Finding} from './shot-check.ts';

export const videoLines=[
  {id:'size',label:'Things are the right size'},
  {id:'people',label:'The right people are in view'},
  {id:'place',label:'The place fits the story'},
  {id:'action',label:'Actions and feelings fit the words'},
  {id:'clear',label:'Everything is easy to see'},
  {id:'follows',label:'It follows on from the shot before'},
  {id:'captions',label:'Captions are easy to read'},
  {id:'sound',label:'Voice and timing feel right'},
] as const;
export type VideoLine=typeof videoLines[number]['id'];
type Action={subject:string;kind:string;start:number;duration:number;targetX?:number;intensity?:number;object?:string;with?:string;shot?:string;camera?:string};
type Prop={model:string;x:number;y:number;scale:number;front?:boolean;holder?:string;[key:string]:unknown};
export type VideoStage={place?:string;environment?:string;shot?:string;camera?:string;focus?:string;time?:string;transition?:string;actors?:{id:string;x:number;view?:string}[];actions?:Action[];props?:Prop[];inserts?:unknown[];matchView?:object;viewAsked?:string};
/** A change to the shot itself, or one for the captions or the silence of the whole video. */
export type StageFix={do:'frame';focus:string}|{do:'sit';ids:string[]}|{do:'places';x:Record<string,number>}|{do:'props';props:Prop[]}|{do:'time';time:string}|{do:'scale';model:string;scale:number}|{do:'act';actions:Action[]}|{do:'fade'}|{do:'match';view?:string};
export type VideoFix=StageFix|{do:'captions'}|{do:'lower'}|{do:'trim'};
export const forStage=(fix?:VideoFix):fix is StageFix=>!!fix&&!['captions','lower','trim'].includes(fix.do);
export type VideoFinding={line:VideoLine;shotId:string;text:string;fix?:VideoFix;/** Shown, and can be fixed, but the video goes on: a viewer would hardly notice. */minor?:boolean;/** The same thing in the words of Check shots, for its tools. */source?:Finding};

/** What still has to be fixed or kept before there is a video. */
export const blocking=(findings:VideoFinding[])=>findings.filter(f=>!f.minor);
/** What somebody keeps as it is, is remembered by this. */
export const findingKey=(f:{shotId?:string;text:string})=>f.shotId+' '+f.text;
/** One for each shot. It changes when something that is seen or heard in the shot changes; approving changes nothing. */
export function shotSigns(input:object){
  type Scoped = {shotId?:string;sceneId?:string};
  const sheet=input as {
    stickDesigns?:object;renderingStyle?:string;world3d?:string|null;town?:string;townScenes?:unknown;townRevision?:string;
    format?:string;selectedFps?:number;levels?:unknown;stickSounds?:unknown;masterMusic?:unknown;intro?:unknown;compositionEdits?:unknown;videoCharacterSignature?:string|null;
    placements?:Scoped[];sources?:Scoped[];attachments?:unknown;adjustments?:unknown;staleClips?:unknown;
    captions?:{enabled:boolean;styles:unknown;cues:Scoped[]};audio?:Scoped[];
    shots:(VideoShot&{visualEffects?:unknown;renderDependencies?:unknown})[];
  };
  const {approved:_a,requests:_r,...designs}=(sheet.stickDesigns??{}) as {approved?:unknown;requests?:unknown};
  const all=textHash(JSON.stringify([sheet.renderingStyle,sheet.world3d,sheet.town,sheet.townScenes,sheet.townRevision,designs,
    sheet.format,sheet.selectedFps,sheet.levels,sheet.stickSounds,...(sheet.masterMusic?[sheet.masterMusic]:[]),sheet.intro,sheet.compositionEdits,...(sheet.videoCharacterSignature?[sheet.videoCharacterSignature]:[]),sheet.captions?.enabled,sheet.captions?.styles,
    sheet.attachments,sheet.adjustments,sheet.staleClips]));
  return new Map(sheet.shots.map(q=>{
    const applies=(x:Scoped)=>x.shotId?x.shotId===q.id:x.sceneId?x.sceneId===q.sceneId:true;
    return [q.id,textHash(JSON.stringify([all,q.stage,q.seconds,q.sequences,q.visualEffects,q.renderDependencies,
      sheet.audio?.filter(applies),sheet.captions?.cues.filter(applies),sheet.placements?.filter(applies),sheet.sources]))];
  }));
}

export function applyFix(stage:VideoStage,fix:StageFix):VideoStage{
  const actions=stage.actions??[];
  switch(fix.do){
    case 'frame':return {...stage,focus:fix.focus,shot:'medium',camera:'static',actions:actions.map(({shot:_shot,camera:_camera,...a})=>a)};
    case 'sit':return {...stage,actions:[...fix.ids.map(subject=>({subject,kind:'sit',start:0,duration:.5})),...actions]};
    case 'places':return {...stage,actors:(stage.actors??[]).map(a=>a.id in fix.x?{...a,x:fix.x[a.id]!}:a)};
    case 'props':return {...stage,props:[...stage.props??[],...fix.props]};
    case 'time':return {...stage,time:fix.time};
    case 'scale':return {...stage,props:(stage.props??[]).map(p=>p.model===fix.model?{...p,scale:fix.scale}:p)};
    case 'act':return {...stage,actions:[...actions,...fix.actions]};
    case 'fade':return {...stage,transition:'Fade'};
    case 'match':{const {viewAsked:_asked,...rest}=stage;return {...rest,matchView:fix.view?{view:fix.view}:{}};}
  }
}

/** Where captions go when they cover a face: under it, above the space phones put their own buttons in. */
export const lowerCaptions=.22;

const moving=['walk','run','jump','fly','stand','lie','kneel','hug','sit'];
// Said by the narrator in the languages the stories are written in, and what counts as doing it.
const feelings:[RegExp,string,string[]][]=[
  [/\b(tumawa|tumatawa|natawa|napatawa|nagtawanan|nagtatawanan|humalakhak|laugh(?:s|ed|ing)?|giggl(?:e|es|ed|ing))\b/i,'laugh',['laugh']],
  [/\b(umiyak|umiiyak|naiyak|napaiyak|napaluha|lumuha|lumuluha|cry|cries|cried|crying|wept|weeps|weeping)\b/i,'cry',['cry','sad']],
  [/\b(ngumiti|ngumingiti|napangiti|nakangiti|smil(?:e|es|ed|ing))\b/i,'smile',['smile','laugh']],
];
const denied=/(?:\b(?:hindi|di|huwag|walang|not|never|no|without)|n['’]t)\s+(?:\S+\s+)?$/i,everyone=/\b(sila|silang|lahat|they|everyone|everybody|all|nagtawanan|nagtatawanan)\b/i;
const wordsFor:Record<string,string>={laugh:'laughs',cry:'cries',smile:'smiles'};

export type VideoShot={id:string;sceneId:string;title:string;seconds:number;stage?:unknown;sequences?:{kind:string;start:number;end:number;description?:string}[]};
export type VideoNames={person:(id:string)=>string;thing:(id:string)=>string};
const list=(names:string[])=>names.length>1?names.slice(0,-1).join(', ')+' and '+names.at(-1):names[0]??'';
const endOf=(shot:VideoShot)=>{
  const stage=shot.stage as VideoStage,actions=stage.actions??[];
  return {seated:(id:string)=>seatedAt({id},actions,shot.seconds),x:(id:string)=>actions.filter(a=>a.subject===id&&['walk','run'].includes(a.kind)&&a.targetX!==undefined).sort((a,b)=>a.start-b.start).at(-1)?.targetX??stage.actors!.find(a=>a.id===id)!.x};
};

/** What the saved shots say by themselves, each one beside the shot before it. */
export function stageFindings(shots:VideoShot[],names:VideoNames):VideoFinding[]{
  const out:VideoFinding[]=[];
  shots.forEach((shot,i)=>{
    const stage=shot.stage as VideoStage|undefined;if(!stage)return;
    // Small differences from the plan or the shot before are notes. Another time of day in the same place is not small.
    const add=(line:VideoLine,text:string,fix?:StageFix,minor=true)=>out.push({line,shotId:shot.id,text,...(fix?{fix}:{}),...(minor?{minor}:{})}),actors=stage.actors??[],actions=stage.actions??[];
    const direction=stage as VideoStage&{intent?:string;memory?:string};
    if(shot.seconds>=8&&direction.intent!=='hold'&&!stage.inserts?.length&&
      !actions.some(a=>!['idle','blink','look'].includes(a.kind)))
      add('action',`This ${shot.seconds}s shot has no planned action. Consider a reaction, a shorter shot, or mark it as an intentional hold.`);
    for(const told of (shot.sequences??[]).filter(q=>q.kind==='narration'))for(const [words,kind,counts] of feelings){
      const text=told.description??'',found=words.exec(text);if(!found||denied.test(text.slice(0,found.index))||!actors.length||actions.some(a=>counts.includes(a.kind)))continue;
      const sentence=(text.slice(0,found.index).split(/[.!?]/).at(-1)??'')+text.slice(found.index).split(/[.!?]/)[0],named=actors.filter(a=>names.person(a.id).split(/\s+/)[0]!.length>1&&new RegExp('(^|[^\\p{L}])'+names.person(a.id).split(/\s+/)[0]!.replace(/[^\p{L}\p{N}]/gu,'.')+'(?![\\p{L}])','iu').test(sentence));
      const who=everyone.test(sentence)?actors:named.length?named:[actors.find(a=>a.id===stage.focus)??actors[0]!];
      const said=told.start+(told.end-told.start)*found.index/Math.max(1,text.length),start=+Math.max(0,Math.min(said-.3,shot.seconds-1.5)).toFixed(2),duration=+Math.min(3,shot.seconds-start).toFixed(2);
      add('action',`The narrator says “${found[0]}”, but nobody ${wordsFor[kind]}.`,duration>=.5?{do:'act',actions:who.map(a=>({subject:a.id,kind,start,duration,intensity:.9}))}:undefined);
    }
    let before=shots[i-1];
    const lastMemory=(before?.stage as (VideoStage&{memory?:string})|undefined)?.memory;
    if(direction.memory!==lastMemory&&(direction.memory||lastMemory)){
      if(direction.memory)return;
      before=shots.slice(0,i-1).reverse().find(q=>q.sceneId===shot.sceneId&&q.stage&&!(q.stage as {memory?:string}).memory);
    }
    const was=before?.stage as VideoStage|undefined;if(!before||!was)return;
    const samePlace=(was.place??was.environment)===(stage.place??stage.environment);
    if(before.sceneId!==shot.sceneId){
      if((was.time??'day')!==(stage.time??'day')&&(stage.transition??'Cut')==='Cut')add('follows',`It goes from ${was.time??'day'} to ${stage.time??'day'} in one hard cut.`,{do:'fade'});
      return;
    }
    if(!samePlace)return;
    if((was.time??'day')!==(stage.time??'day'))add('follows',`It is ${stage.time??'day'} here, but ${was.time??'day'} in the shot before.`,{do:'time',time:was.time??'day'},false);
    const both=actors.filter(a=>was.actors?.some(b=>b.id===a.id)),end=endOf(before),moves=(id:string)=>actions.some(a=>a.subject===id&&moving.includes(a.kind));
    const stood=both.filter(a=>end.seated(a.id)&&!moves(a.id));
    if(stood.length)add('follows',`${list(stood.map(a=>names.person(a.id)))} sat in the shot before, but ${stood.length===1?'stands':'stand'} here.`,{do:'sit',ids:stood.map(a=>a.id)});
    const order=(at:(id:string)=>number)=>[...both].sort((a,b)=>at(a.id)-at(b.id)).map(a=>a.id).join(),here=(id:string)=>actors.find(a=>a.id===id)!.x;
    if(both.length>1&&!both.some(a=>actions.some(m=>m.subject===a.id&&['walk','run'].includes(m.kind)))&&order(end.x)!==order(here)&&both.every(a=>both.every(b=>a===b||Math.abs(end.x(a.id)-end.x(b.id))>.4)))
      add('follows',`${list(both.map(a=>names.person(a.id)))} changed places since the shot before.`,{do:'places',x:Object.fromEntries(both.map(a=>[a.id,Math.max(-5,Math.min(5,end.x(a.id)))]))});
    const lying=(s:VideoStage)=>(s.props??[]).filter(p=>!p.holder&&(p.front||p.y>.1)),took=[...was.actions??[],...actions].map(a=>a.object),count=(s:VideoStage,model:string)=>(s.props??[]).filter(p=>p.model===model).length;
    const gone=stage.shot==='close'||!both.length?[]:lying(was).filter(p=>!took.includes(p.model)&&!count(stage,p.model));
    if(gone.length)add('follows',`${list([...new Set(gone.map(p=>names.thing(p.model)))])} from the shot before ${gone.length===1?'is':'are'} gone.`,{do:'props',props:gone.map(p=>({...p}))});
    for(const p of stage.props??[]){
      const old=was.props?.find(o=>o.model===p.model);if(!old||!!old.holder!==!!p.holder||count(was,p.model)!==1||count(stage,p.model)!==1)continue;
      const ratio=p.scale/old.scale;if(ratio>1.35||ratio<1/1.35)add('size',`${names.thing(p.model)} is ${ratio>1?'bigger':'smaller'} than in the shot before.`,{do:'scale',model:p.model,scale:old.scale});
    }
  });
  return out;
}

/** Shots that need a viewpoint nobody has drawn yet. One picture does not show the other sides of a room, so a person decides. */
export function viewFindings(sheet:VideoSheet):VideoFinding[]{
  return sheet.shots.flatMap((shot):VideoFinding[]=>{
    const stage=shot.stage as VideoStage|undefined,name=modelsOf(sheet).find(m=>m.id===stage?.place)?.name??'this place',views=approvedViews(sheet.stickDesigns as object|undefined,stage?.place),own=ofShape(views,sheet.format)[0],fix=own?{fix:{do:'match',...(own===views[0]?{}:{view:own.id})} as const}:{};
    if(stage?.viewAsked)return [{line:'place',shotId:shot.id,text:`This shot asks for a side of ${name} that its reference does not show: ${stage.viewAsked} Add another reference view, or match the one there is.`,minor:true,...fix}];
    if(stage?.matchView&&!viewOf(stage,sheet.stickDesigns as object|undefined))return [{line:'place',shotId:shot.id,text:`This shot matches a reference view of ${name} that is no longer there.`,...fix}];
    return [];
  });
}

/** The new stage of every shot these findings can change. One change can show the next, so the saved shots are read again until nothing is left. */
export function fixedStages(shots:VideoShot[],names:VideoNames,findings:VideoFinding[],all:boolean,/** Left as they are on purpose. */kept:string[]=[]):Map<string,VideoStage>{
  const out=new Map<string,VideoStage>(),now=()=>shots.map(q=>out.has(q.id)?{...q,stage:out.get(q.id)}:q);
  const apply=(own:VideoFinding[])=>{for(const f of own)if(forStage(f.fix))out.set(f.shotId,applyFix(out.get(f.shotId)??shots.find(q=>q.id===f.shotId)!.stage as VideoStage,f.fix));};
  apply(findings);
  for(let round=0;all&&round<shots.length;round++){const left=stageFindings(now(),names).filter(f=>f.fix&&!kept.includes(findingKey(f)));if(!left.length)break;apply(left);}
  return out;
}

const lineOf:Partial<Record<Finding['line'],VideoLine>>={visible:'clear',covered:'clear',apart:'clear',plays:'clear',drawn:'clear',framed:'people',stock:'people',moves:'action',readable:'captions',captions:'captions',voice:'sound',quiet:'sound',fits:'sound'};
/** What Check shots found, on the line of this list it belongs to. */
export function fromShotCheck(f:Finding,shotId=f.shotId):VideoFinding[]{
  const line=f.tab==='Captions'?'captions':lineOf[f.line];if(!line||!shotId)return [];
  const fix:VideoFix|undefined=f.line==='readable'?{do:'captions'}:f.line==='quiet'?{do:'trim'}:f.tab==='Captions'&&f.line==='covered'?{do:'lower'}:undefined;
  return [{line,shotId,text:f.text,...(fix?{fix}:{}),...(f.minor||['moves','quiet'].includes(f.line)?{minor:true}:{}),source:f}];
}

export type LookId='place'|'subjects'|'action'|'clarity'|'continuity'|'details';
type LookProblem={check:LookId;about?:'shot'|'place';/** Missing in what an earlier look saved: it stops the video. */level?:'stop'|'note';what:string;fix:string};
type Looked={scenes:{sceneId:string;current:boolean;shotIds:string[];shots:{problems:LookProblem[]}[]|null}[]};
type VideoSheet=CheckSheet&{shots:VideoShot[]};
const modelsOf=(sheet?:CheckSheet|null)=>(sheet?.stickDesigns as {models?:{id:string;name?:string}[]}|undefined)?.models??[];

/** What the AI look said about the shots as they are now. A remark about a drawn place is about the drawing, not about each shot that shows it. */
export function lookRemarks(look:Looked|null|undefined,sheet?:VideoSheet|null){
  const found=(look?.scenes??[]).flatMap(s=>s.current&&s.shots?s.shots.flatMap((q,i)=>q.problems.map(p=>({...p,sceneId:s.sceneId,shotId:s.shotIds[i]!}))):[]);
  const remarks:Finding[]=found.map(p=>{const place=(sheet?.shots.find(q=>q.id===p.shotId)?.stage as VideoStage|undefined)?.place,drawn=p.about==='place'&&modelsOf(sheet).some(m=>m.id===place);
    return {line:'framed',look:true,text:p.what+' '+p.fix,...(drawn?{tab:'References' as const,designId:place!}:{tab:'Motion & Animation' as const,sceneId:p.sceneId,shotId:p.shotId})};});
  return {found,remarks};
}
export const videoNames=(sheet:VideoSheet):VideoNames=>({person:id=>sheet.stickCast?.find(c=>c.id===id)?.name??'Someone',thing:id=>modelsOf(sheet).find(m=>m.id===id)?.name??'Something'});

const lookLine:Record<LookId,VideoLine>={place:'place',subjects:'people',action:'action',clarity:'clear',continuity:'follows',details:'clear'},sizes=/\b(big|bigger|large|larger|huge|giant|oversized|small|smaller|tiny|size|scale)\b/i;
/** What the AI look noticed, as Check video says it. */
export const lookText=(p:{what:string;fix:string})=>p.what+(p.fix?' Try: '+p.fix:'');
/** Everything Check video has to say: what the plan and captions tell, what was seen and heard in the drawn shots, and what the AI look noticed. Nothing left means the video passes. */
export function videoFindings(sheet:VideoSheet,{seen=[],look,kept=[]}:{seen?:VideoFinding[];look?:Looked|null;kept?:string[]}):VideoFinding[]{
  const scenes=[...new Map(sheet.shots.map(q=>[q.sceneId,{id:q.sceneId,title:''}])).values()],showing=(id?:string)=>id?sheet.shots.find(q=>JSON.stringify(q.stage??null).includes(id))?.id:undefined;
  const plan=planFindings(sheet,scenes).filter(f=>['quiet','fits','captions','stock','drawn'].includes(f.line)).flatMap(f=>fromShotCheck(f,f.shotId??showing(f.designId)));
  const names=videoNames(sheet);
  const continuity:VideoFinding[]=continuityProblems(sheet.shots,id=>sheet.stickCast?.find(c=>c.id===id)?.name??modelsOf(sheet).find(m=>m.id===id)?.name??id)
    .filter(p=>p.blocking).map(p=>({line:'follows',shotId:p.shotId,text:p.text}));
  const story:VideoFinding[]=sheet.storyPlan&&sheet.shots.length?planProblems(sheet.storyPlan,scenes.length)
    .map(text=>({line:'follows',shotId:sheet.shots[0]!.id,text:'Story: '+text})):[];
  const late=((sheet.captions?.cues??[]) as {shotId?:string;late?:boolean}[]).filter(c=>c.late&&c.shotId).map((c):VideoFinding=>({line:'captions',shotId:c.shotId!,text:'The captions do not keep up with the voice.',fix:{do:'captions'}}));
  const {found,remarks}=lookRemarks(look,sheet),told=found.map((p,i):VideoFinding=>({line:p.check==='details'&&sizes.test(p.what)?'size':lookLine[p.check],shotId:p.shotId,text:lookText(p),...(p.level==='note'?{minor:true}:{}),source:remarks[i]!}));
  return [...stageFindings(sheet.shots,names),...continuity,...story,...viewFindings(sheet),...plan,...late,...seen,...told].filter(f=>!kept.includes(findingKey(f)));
}
/** The same problem as a request the AI can work on. */
export const forAi=(f:VideoFinding,sceneId?:string):Finding=>f.source&&fixItems([f.source]).length?f.source:{line:'moves',tab:'Motion & Animation',look:true,text:f.text,shotId:f.shotId,sceneId};
