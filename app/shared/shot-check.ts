/** Check shots: what must be right before Video Production, and what is worth a second look. No AI. */
import {unapprovedDesigns} from './stick/designs.mjs';
import {drawsPeople} from './stick/build.mjs';
import {designProblems} from './stick/design-check.mjs';
import {readyPlaceOf} from './stick/ready-places.mjs';
import {shotSilence} from './shot-silence.ts';
import {continuityProblems} from './continuity.mjs';
import {planProblems,type StoryPlan} from './story-plan.mjs';

export type CheckTab='References'|'Motion & Animation'|'Audio'|'Captions';
/** One thing found: where it is, what is wrong, and where it is put right. */
export type Finding={line:LineId;text:string;tab:CheckTab;sceneId?:string;shotId?:string;cueId?:string;/** The drawing it is about. */designId?:string;/** An AI saw it in a picture, so only another look can say whether it is gone. */look?:boolean;/** Check video shows it but does not stop for it. */minor?:boolean};
export type CheckResult={signature:string;at:number;findings:Finding[];/** Lines that could not be judged here, with the reason. */skipped:Partial<Record<LineId,string>>};

export const checkLines=[
  {id:'scenes',group:'Must pass',label:'Every scene has its shots',must:true},
  {id:'references',group:'Must pass',label:'All references are approved',must:true},
  {id:'recorded',group:'Must pass',label:'Every voice line is recorded and approved',must:true},
  {id:'fits',group:'Must pass',label:'Every voice line fits its shot',must:true},
  {id:'approved',group:'Must pass',label:'Every shot is approved',must:true},
  {id:'music',group:'Must pass',label:'Any music you added fits the video',must:true},
  {id:'plays',group:'Must pass',label:'Every scene plays, with no missing files',must:true},
  {id:'visible',group:'Quality of each shot',label:'The picture isn’t blank or too dark',must:true},
  {id:'framed',group:'Quality of each shot',label:'The main character’s face is in the frame',must:true},
  {id:'covered',group:'Quality of each shot',label:'Nobody hides a face, the food or what is done',must:false},
  {id:'apart',group:'Quality of each shot',label:'People stand apart, not inside each other',must:false},
  {id:'moves',group:'Quality of each shot',label:'Something happens in the shot',must:false},
  {id:'voice',group:'Quality of each shot',label:'The voice isn’t too quiet or distorted',must:false},
  {id:'quiet',group:'Quality of each shot',label:'No long silence',must:false},
  {id:'readable',group:'Quality of each shot',label:'Captions stay long enough to read',must:false},
  {id:'drawn',group:'Worth a look',label:'Everything shown is drawn, without visible faults',must:false},
  {id:'stock',group:'Worth a look',label:'No character is the plain stock figure',must:false},
  {id:'voices',group:'Worth a look',label:'No two characters share a voice',must:false},
  {id:'captions',group:'Worth a look',label:'Captions are on for every spoken line',must:false},
  {id:'continuity',group:'Worth a look',label:'People and things carry over from shot to shot',must:false},
  {id:'story',group:'Worth a look',label:'The story plan holds up',must:false},
] as const;
type Framed={objects?:{id:string;x:number;depth?:number;riders?:{actor:string}[]}[];focus?:string;shot?:string;camera?:string;actions?:Record<string,unknown>[];props?:{scale?:number}[];actors?:{id:string;x:number;depth?:number;view?:string}[]};
/** Other ways to show a shot whose main face is out of the picture or behind something, the smallest change first: put a vehicle behind them, aim at them, step back, then make what stands around smaller. */
export function reframes<T extends Framed>(stage:T,main:string):T[]{
  const plain=(stage.actions??[]).map(({shot:_shot,camera:_camera,...action})=>action);
  // Somebody seen from behind goes to the side of the group before anything else is tried.
  const actors=stage.actors??[],behind=actors.filter(a=>a.view==='back'&&a.id!==main),faces=actors.filter(a=>a.view!=='back'),middle=faces.reduce((n,a)=>n+a.x,0)/(faces.length||1);
  const aside=behind.length&&faces.length?[{...stage,actors:actors.map(a=>behind.includes(a)?{...a,x:Math.max(-5,Math.min(5,(a.x<middle?Math.min(...faces.map(q=>q.x))-1.8:Math.max(...faces.map(q=>q.x))+1.8)))}:a)}]:[];
  // A vehicle in front of them goes behind them, with whoever rides it.
  const far=actors.find(a=>a.id===main)?.depth??0,near=(stage.objects??[]).filter(o=>(o.depth??0)<=far&&!o.riders?.some(r=>r.actor===main)),aboard=near.flatMap(o=>(o.riders??[]).map(r=>r.actor));
  const behindThem=near.length?[{...stage,objects:stage.objects!.map(o=>near.includes(o)?{...o,depth:Math.min(6,far+1.5)}:o),actors:actors.map(a=>aboard.includes(a.id)?{...a,depth:Math.min(6,far+1.5)}:a)}]:[];
  const views=[...behindThem,...aside,{...stage,focus:main},...['medium','wide'].map(shot=>({...stage,focus:main,shot,camera:'static',actions:plain}))] as T[];
  return stage.props?.length?[...views,...views.map(v=>({...v,props:v.props!.map(p=>({...p,scale:(p.scale??1)*.55}))}))]:views;
}
export type LineId=typeof checkLines[number]['id'];
const mustLines=new Set<string>(checkLines.filter(l=>l.must).map(l=>l.id));
export const isMust=(finding:Pick<Finding,'line'>)=>mustLines.has(finding.line);
export type Rating='Good'|'Look again'|'Must fix';
/** About the shot itself: waiting for an approval does not make a shot a bad one. */
export function rate(findings:Finding[],shotId:string):Rating{
  const own=findings.filter(f=>f.shotId===shotId&&f.line!=='approved'&&f.line!=='recorded');
  return own.some(isMust)?'Must fix':own.length?'Look again':'Good';
}

type Cue={id:string;title:string;shotId:string;kind:string;hasAudio:boolean;duration?:number|null;overlong?:boolean;pending?:{overlong:boolean}|null};
/** The part of the production sheet these checks read. */
export type CheckSheet={
  shots:{id:string;sceneId:string;stage?:unknown;seconds?:number;sequences?:Parameters<typeof shotSilence>[0]['sequences']}[];audio:Cue[];
  approvals:{shots:{id:string;approved:boolean;ready:boolean;timingBlocked?:boolean}[]};
  format?:string;renderingStyle?:string;stickDesigns?:object;stickCast?:{id:string;name:string}[];stickThings?:{id:string;name:string;use:string}[];
  placements?:{scope:string;sceneId:string|null;shotId:string|null;assetName:string|null;problems:string[]}[];
  sharedVoices?:{name:string;with:string;sequenceId:string}[];
  captions?:{enabled:boolean;cues:{sequenceId:string;cues:unknown[]}[]};
  storyPlan?:StoryPlan|null;
};
type Design={id:string;name?:string};

/** Everything the saved plan and approvals can tell, without drawing anything. */
export function planFindings(sheet:CheckSheet,scenes:{id:string;title:string}[]):Finding[]{
  const out:Finding[]=[],sceneOf=(shotId:string)=>sheet.shots.find(q=>q.id===shotId)?.sceneId;
  const at=(shotId:string)=>({shotId,sceneId:sceneOf(shotId)});
  for(const scene of scenes)if(!sheet.shots.some(q=>q.sceneId===scene.id))out.push({line:'scenes',sceneId:scene.id,tab:'Motion & Animation',text:`“${scene.title}” has no shots yet.`});
  const designs=(sheet.stickDesigns??{}) as {approved?:object;characters?:Design[];models?:Design[];effects?:Design[];looks?:Record<string,number>};
  const nameOf=(id:string)=>sheet.stickCast?.find(c=>c.id===id)?.name??[...(designs.models??[]),...(designs.effects??[])].find(m=>m.id===id)?.name??'A reference';
  for(const id of unapprovedDesigns({approved:{},...designs},sheet.shots))out.push({line:'references',tab:'References',text:nameOf(id)+' is not approved.'});
  for(const cue of sheet.audio){
    const place={...at(cue.shotId),cueId:cue.id,tab:'Audio' as const};
    if(!cue.hasAudio)out.push({...place,line:'recorded',text:cue.title+(cue.pending?' is waiting for your approval.':' is not recorded.')});
    if(cue.hasAudio?cue.overlong:cue.pending?.overlong)out.push({...place,line:'fits',text:cue.title+' is longer than its time.'});
  }
  for(const q of sheet.shots){
    const quiet=q.seconds&&q.sequences?shotSilence({seconds:q.seconds,sequences:q.sequences},sheet.audio):null;
    if(quiet&&quiet.shortest<q.seconds!)out.push({...at(q.id),line:'quiet',tab:'Audio',text:`${quiet.voice?`The voice fills ${Math.round(quiet.voice)} of ${q.seconds} seconds.`:`Nobody speaks for ${q.seconds} seconds.`} The shot can be ${quiet.shortest}.`});
  }
  for(const q of sheet.approvals.shots){
    if(q.timingBlocked)out.push({...at(q.id),line:'fits',tab:'Audio',text:'The words are too long for this shot.'});
    if(!q.approved)out.push({...at(q.id),line:'approved',tab:'Motion & Animation',text:q.ready?'Ready for you to approve.':'Not approved yet.'});
  }
  for(const p of sheet.placements??[])for(const problem of p.problems)out.push({line:'music',tab:'Audio',...(p.shotId?at(p.shotId):p.sceneId?{sceneId:p.sceneId}:{}),text:(p.assetName??'Missing audio')+': '+problem});
  if(!drawsPeople(sheet.renderingStyle??'')){
    const seen=new Set<string>();
    for(const q of sheet.shots)for(const actor of (q.stage as {actors?:{id:string}[]}|undefined)?.actors??[]){
      if(seen.has(actor.id)||designs.characters?.some(c=>c.id===actor.id)||designs.looks?.[actor.id]!==undefined)continue;
      seen.add(actor.id);out.push({...at(q.id),line:'stock',tab:'References',designId:actor.id,text:nameOf(actor.id)+' has no design.'});
    }
  }
  const shown=JSON.stringify(sheet.shots.map(q=>q.stage));
  for(const t of sheet.stickThings??[]){
    if(!shown.includes(t.id)||readyPlaceOf(t.id,designs)!==undefined)continue;
    const design=designs.models?.find(m=>m.id===t.id),flat=sheet.shots.some(q=>{const s=q.stage as {place?:string;matchView?:unknown}|undefined;return s?.place===t.id&&!s.matchView;}),problems=designProblems(design&&flat?{...design,views:undefined}:design,t.use);
    if(!design||problems.length)out.push({line:'drawn',tab:'References',designId:t.id,text:design?t.name+': '+problems.join(' '):t.name+' is shown but has no design.'});
  }
  for(const p of continuityProblems(sheet.shots,nameOf))out.push({...at(p.shotId),line:'continuity',tab:'Motion & Animation',text:p.text});
  if(sheet.storyPlan)for(const text of planProblems(sheet.storyPlan,scenes.length))out.push({line:'story',tab:'Motion & Animation',text:'Story: '+text});
  for(const v of sheet.sharedVoices??[])out.push({line:'voices',tab:'Audio',cueId:v.sequenceId,text:`${v.name} and ${v.with} have the same voice.`});
  if(sheet.captions&&!sheet.captions.enabled)out.push({line:'captions',tab:'Captions',text:'Captions are off.'});
  else if(sheet.captions)for(const cue of sheet.audio)if(['narration','dialogue'].includes(cue.kind)&&cue.hasAudio&&!sheet.captions.cues.some(c=>c.sequenceId===cue.id&&c.cues.length))out.push({...at(cue.shotId),line:'captions',tab:'Captions',text:cue.title+' has no caption.'});
  return out;
}
export type FixItem={key:string;shotId?:string;sceneId?:string;designId?:string;/** The checks that can say afterwards whether it is gone. */lines:LineId[];look:boolean;text:string};
const inShot=new Set<LineId>(['visible','framed','covered','apart','moves','plays']);
/** What an AI can change about these findings: one request for each shot or drawing, however much is wrong with it. */
export function fixItems(findings:Finding[]):FixItem[]{
  const items=new Map<string,FixItem>();
  for(const f of findings){
    const key=f.designId??(f.shotId&&f.tab==='Motion & Animation'&&inShot.has(f.line)?f.shotId:undefined);if(!key)continue;
    const item=items.get(key)??{key,...(f.designId?{designId:key}:{shotId:key,sceneId:f.sceneId}),lines:[],look:false,text:''};
    if(f.look)item.look=true;else if(!item.lines.includes(f.line))item.lines.push(f.line);
    item.text=[item.text,f.text].filter(Boolean).join(' ').slice(0,480);items.set(key,item);
  }
  return [...items.values()];
}
export function textHash(text:string):string{
  let hash=2166136261;for(let i=0;i<text.length;i++)hash=Math.imul(hash^text.charCodeAt(i),16777619);
  return text.length+':'+(hash>>>0).toString(16);
}
/** Changes whenever something the check drew or listened to changes. Approving something changes nothing that is seen or heard. */
export function checkSignature(sheet:CheckSheet&{levels?:unknown;world3d?:string|null;town?:string;townScenes?:unknown}):string{
  const cues=sheet.audio.map(a=>{const c=a as Cue&{assetId?:string|null;pending?:{assetId?:string}|null;mix?:{gain?:number}};return [c.id,c.pending?.assetId??c.assetId??null,c.mix?.gain??1];});
  const {approved:_a,requests:_r,...designs}=(sheet.stickDesigns??{}) as {approved?:unknown;requests?:unknown};
  return textHash(JSON.stringify([sheet.renderingStyle,sheet.world3d??null,...(sheet.town?[sheet.town,sheet.townScenes]:[]),sheet.shots.map(q=>[q.id,(q as {seconds?:number}).seconds,q.stage]),designs,cues,sheet.placements??[],sheet.captions??null,sheet.levels??null]));
}
