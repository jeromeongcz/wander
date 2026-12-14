import {visualStateTimingProblem} from './visual-state-timing.ts';
import {resolveLightingDirection} from './lighting-resolution.ts';
import {promptDiagnostics} from './prompt-diagnostics.ts';
/** Local, deterministic prompt and reference policy. No inference, network or asset mutation. */
import {renderingStyles,resolveRenderingStyle,renderingStyleRegistryVersion} from './rendering-styles.ts';
import type {RenderingStyle} from './rendering-styles.ts';
export {renderingStyles};
export type {RenderingStyle};
export type ReferenceConditioning={weight:number;startAt:number;endAt:number};
export type GenerationPreferences={checkpoint:string|null;referenceConditioning?:ReferenceConditioning|null;characterConsistency:boolean;environmentConsistency:boolean;frameContinuity:boolean;approveOpeningFrameFirst:boolean;productionMode?:'guided'|'fast';poseGuidance:'auto'|'off';referenceGeneration:'auto'|'manual';quality:'project'|'Draft'|'Cinematic'|'Premium';inspection:boolean;maxRetries:number;seedMode:'auto'|'sequence'|'manual';seed:number;referenceStrength?:'standard'|'stronger'};
export const generationDefaults:GenerationPreferences={checkpoint:null,referenceConditioning:null,characterConsistency:true,environmentConsistency:true,frameContinuity:true,approveOpeningFrameFirst:false,productionMode:'fast',poseGuidance:'auto',referenceGeneration:'auto',quality:'project',inspection:true,maxRetries:1,seedMode:'auto',seed:1};
type VisualConfig={style?:string;visualTheme?:string;renderingStyle?:string;generation?:Partial<GenerationPreferences>};
export function migrateVisualConfig(c:VisualConfig,approvedArtDirection?:Record<string,string>){
  const legacy=c.style??'AI decides';
  const recognized=(value:string|undefined)=>renderingStyles.includes(value as RenderingStyle)?value as RenderingStyle:undefined;
  const explicit=recognized(c.renderingStyle)??recognized(legacy)??(legacy==='Realistic'?'Photorealistic':undefined);
  // Only explicitly named techniques in approved, positive art-direction fields are reliable.
  const guidance=['Art style','Illustration technique','Rendering style'].map(k=>approvedArtDirection?.[k]??'').join(' ');
  const matches:RenderingStyle[]=(Object.entries({
    Photorealistic:/\b(?:photorealis(?:m|tic)|live[- ]action|photographic)\b/i,Anime:/\banime\b/i,
    'Stylized 3D':/\bstylized 3d\b/i,Painterly:/\bpainterly\b/i,
    Illustrated:/\b(?:illustrated|illustration)\b/i,Documentary:/\bdocumentary photography\b/i,
  }) as [RenderingStyle,RegExp][]).filter(([,re])=>re.test(guidance)).map(([style])=>style);
  const inferred=!/\b(?:no|not|avoid|without)\b/i.test(guidance)&&matches.length===1?matches[0]:undefined;
  const requiresStyleConfirmation=!explicit&&!inferred&&legacy!=='AI decides';
  return {visualTheme:c.visualTheme??(recognized(legacy)||legacy==='Realistic'||legacy==='AI decides'?'':legacy),
    renderingStyle:explicit??inferred??'Illustrated',requiresStyleConfirmation,generation:{...generationDefaults,...c.generation}};
}
const qualityLevels=['Draft','Cinematic','Premium'];
/** The production quality target decides. Projects may still hold an image quality saved while WanderHub generated pictures; it no longer applies. */
export function effectiveGenerationQuality(projectQuality:string){
  return (qualityLevels.includes(projectQuality)?projectQuality:'Cinematic') as 'Draft'|'Cinematic'|'Premium';
}
const banned=/\b(?:captions?|subtitles?|publishing|publish|export|fps|timestamps?|duration|animate|animation|keyframes?|narration|dialogue|soundtrack|transitions?|render video)\b/i;
const styleWords=/\b(?:anime|photorealistic|photorealism|documentary|painterly|illustrated|illustration|stylized 3d)\b/gi;
const fragments=(value:unknown)=>String(value??'').split(/[,;\n.]+/).map(s=>s.replace(/\b\d+(?:\.\d+)?\s*(?:s|seconds?)\b/gi,'').replace(/\b\d+:\d+(?::\d+)?\b/g,'').trim()).filter(s=>s&&!banned.test(s));
const compact=(parts:unknown[])=>{const out:string[]=[];for(const p of parts.flatMap(fragments)){const key=p.toLowerCase();if(out.some(s=>s.toLowerCase()===key))continue;out.push(p);}return out.join(', ');};
export function compileImagePrompt({subject='',fields={},identityCues=[],environment='',pose='',perspective='',positive='',negative='',theme='',style='Illustrated',kind='character',role='',format='single',tags=false,fullFrame=false}:{subject?:string;fields?:Record<string,string>;identityCues?:string[];environment?:string;pose?:string;perspective?:string;positive?:string;negative?:string;theme?:string;style?:string;kind?:string;role?:string;format?:'single'|'sheet';tags?:boolean;fullFrame?:boolean}){
  const clean=(s:string)=>s.replace(styleWords,'').trim();
  const relevant=Object.entries(fields).filter(([k])=>!banned.test(k)&&!/(narrative|personality|body language|expressions?|poses?|variations?|requirements?|prompt|Art style|Illustration technique|design rules)/i.test(k)).map(([,v])=>v);
  const base=fullFrame?['complete full-frame cinematic composition',subject,pose,...relevant]:kind==='background'?['environment only',environment,...relevant]:[kind==='character'?'single person':'single object',subject,pose,...relevant];
  const technique=resolveRenderingStyle(style,{assetType:fullFrame?'frame':kind==='background'||kind==='environment'?'environment':kind==='object'?'object':kind==='face'?'face':'character'});
  const lighting=resolveLightingDirection(fields,fullFrame?'frame':kind==='background'||kind==='environment'?'environment':kind==='object'?'object':'character');
  const prefix=[tags?'masterpiece, best quality':'',style,technique?.positive??'',technique?.assetGuidance??'',format==='single'?'single cinematic image':''];
  const previousPositive=compact([...prefix,...base.map(clean),clean(perspective),clean(theme),clean(positive),lighting.guidance,'detailed texture, no text']);
  const guide:Record<string,string>={
    'character-reference':'full body head to toe in frame, centered single person, plain background',
    character:'one clearly readable subject, consistent physical identity',
    expression:'same face and clothing, expression detail',
    face:'one face close-up, stable facial features',
    mouth:'aligned mouth detail, matching face and lighting',
    background:fullFrame?'complete full-frame shot artwork with all specified subjects':'environment establishing layer, no people',
    midground:'midground environment layer, readable depth',
    foreground:'foreground element, clear near-camera silhouette',
    object:'one complete object with readable silhouette and scale',
    environment:'one environment state with stable architecture',
    lighting:'lighting overlay, no people',
  };
  const limit=(v:string)=>compact([clean(v)]);
  const identity=kind==='background'?environment:subject;
  const explicitEthnicity=fields['Ethnicity and race']?.trim();
  const identityGuidance=[...(explicitEthnicity?[`Character ethnicity and race: ${explicitEthnicity}. Follow this specified identity and keep it consistent.`]:[]),...identityCues];
  // Reserve space for pose and framing. One long identity paragraph cannot displace them.
  const pos=fullFrame?compact([
    ...prefix,...identityGuidance.map(v=>limit(v)),'complete full-frame composition, show all specified subjects together',
    limit(pose),limit(perspective),limit(positive),...relevant.map(v=>limit(v)),limit(theme),
    lighting.guidance,'detailed texture, no text',
  ]):Object.hasOwn(guide,role)?compact([
    ...prefix,...identityGuidance.map(v=>limit(v)),limit(pose),limit(perspective),guide[role],limit(identity),
    ...relevant.map(v=>limit(v)),limit(positive),limit(theme),lighting.guidance,'detailed texture, no text',
  ]):previousPositive;

  const common='lowres, watermark, text, deformed anatomy'+(style==='Watercolor'||style==='Pixel Art'?'':', blurry');
  const single=format==='single'?'comic panels, storyboard grid, character sheet, expression sheet, collage, duplicate subjects, split screen, multiple views':'';
  const photo=technique?.photographic?'anime, manga, cartoon rendering':'';
  const neg=compact([photo,technique?.negative,single,common,negative]);
  // The old key remains a lookup alias for already generated V2 artwork. Prompts sent to
  // the backend always use the current negative conditioning, not the alias text.
  const previousNegative=compact([clean(negative),common,single]);
  return {positive:pos,negative:neg,previousPositive,previousNegative,compiler:{version:role?5:4,styleRegistryVersion:renderingStyleRegistryVersion,styleGuidance:technique?.positive??style,assetStyleGuidance:technique?.assetGuidance??'',negativeStyleGuidance:technique?.negative??'',wordBudget:null,tokenDiagnostics:promptDiagnostics(pos,neg,{priorityOrder:['Primary subject','Identity and appearance','Rendering style','Pose and framing','Environment and materials','Lighting and atmosphere','Constraints']}),conditioning:'No hard word budget; checkpoint tokenizer and final CLIP chunking were not measured.'}};
}
// A primary or acting subject is the one a whole-image reference should follow, so importance and action decide between identities.
const importanceRank:Record<string,number>={primary:3,secondary:2,supporting:1};
export function selectShotReference(candidates:{id:string;name:string;kind:string;enabled:boolean;available:boolean;current?:boolean;importance?:string|null;acting?:boolean}[],framing='',focus=''){
  const text=framing.toLowerCase();
  const scored=candidates.map(c=>{
    const named=!!c.name&&text.includes(c.name.toLowerCase());
    const focus=c.kind==='character'?/portrait|face|expression|reaction|full.body|medium shot/i.test(text):
      c.kind==='object'?/close.?up|insert|detail|macro/i.test(text):/establishing|environment|landscape|empty|wide/i.test(text);
    return {...c,score:(named?100:0)+(focus?40:0)+(c.kind==='character'?10:c.kind==='object'?5:0)+15*(importanceRank[c.importance??'']??0)+(c.acting?20:0)};
  });
  const target=focus.trim().toLowerCase(),matches=(c:typeof scored[number])=>!!target&&(target===c.name.toLowerCase()||target===c.kind||target==='environment'&&c.kind==='background');
  // Shot relevance decides between identities. Within one identity, the current approved version beats older compatible ones; the id only breaks what remains.
  const eligible=scored.filter(c=>c.enabled&&c.available).sort((a,b)=>Number(matches(b))-Number(matches(a))||b.score-a.score||Number(!!b.current)-Number(!!a.current)||a.id.localeCompare(b.id));
  const selected=eligible[0];
  return {selectedId:selected?.id??null,limitation:'The current workflow conditions one identity image; other visible identities remain textual guidance.',
    references:scored.map(c=>({id:c.id,name:c.name,kind:c.kind,selected:c.id===selected?.id,
      reason:!c.enabled?'Identity consistency disabled':!c.available?'No compatible approved image available':c.id===selected?.id?'Best available match for the shot framing and visible subjects':'Lower shot relevance; one identity image supported'}))};
}
/** Whether a picture is framed closely enough for a face reference to be the better guide. */
export function wantsFace({framing='',faceImportance}:{framing?:string;faceImportance?:string}){
  if(faceImportance==='none'||/\bfull[- ]body\b/i.test(framing))return false;
  if(/\b(?:close[- ]?up|portrait|headshot|medium[- ]close)\b/i.test(framing))return !/\b(?:hands?|feet|foot|object|insert|macro)\b/i.test(framing);
  return faceImportance==='required'&&!/\b(?:wide|establishing|long shot|distant|aerial|overhead)\b/i.test(framing);
}
/** Select a primary identity before checking image availability. Guided
 * production then waits for that intended identity instead of silently
 * substituting an unrelated but already-approved reference. */
export function preferredShotIdentity<T extends {id:string;name:string;kind:string}>(identities:T[],prefs:Pick<GenerationPreferences,'characterConsistency'|'environmentConsistency'>,framing='',focus=''):T|undefined{
  const candidates=identities.map(i=>({...i,enabled:i.kind==='character'?prefs.characterConsistency:i.kind==='background'?prefs.environmentConsistency:true,available:true}));
  const choice=selectShotReference(candidates,framing,focus).selectedId;
  return identities.find(i=>i.id===choice);
}
export function timedPose(value:string,index:number,count:number,start:number,end:number){
  const m=/^\s*(\d+(?:\.\d+)?)\s*s?\s*[-:—]\s*(.+)$/.exec(value);
  return {pose:m?.[2]??value,time:m?Math.max(start,Math.min(end,Number(m[1]))):start+(end-start)*index/Math.max(1,count)};
}

/** Explicit shot-relative pose times remain independent of video FPS. Reject invalid / unsorted keyframes. */
export function poseDurations(poses:string[],count:number,start:number,end:number):number[]|null{
 if(!poses.some(p=>/^\s*\d+(?:\.\d+)?\s*s?\s*[-:—]/.test(p)))return null;
 if(poses.length!==count)throw new Error('Timed poses require one image per pose. Match Suggested images and quality to the timed pose count.');
 const times=poses.map(p=>{const m=/^\s*(\d+(?:\.\d+)?)\s*s?\s*[-:—]/.exec(p);if(!m)throw new Error('Give every pose a shot-relative time.');return Number(m[1]);});
 const problem=visualStateTimingProblem(times,start,end);if(problem)throw new Error(problem);
 return times.map((t,i)=>(times[i+1]??end)-t);
}
