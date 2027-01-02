import type {StoryPlan} from './story-plan.mjs';
import type {Designs} from './stick/draw.ts';
import type {MotionPlanning} from './motion-planning.ts';
import type {RenderingStyle,GenerationPreferences} from './image-generation-v2.ts';
import type { BriefDetails, DirectionFields, Identity, PlanHistory, PlanScene, Prop, VisualSpec } from './creative-v2.ts';
export type Provider='Codex'|'Claude Code'|'OpenRouter Free';
export type Route={provider:Provider;model:string;reasoning:string};
export type Routes={default:Route|null;overrides:Record<string,Route>};
export type ModelOption={id:string;label:string;reasoning:string[]};
export type Source={id:string;title:string;url:string;excerpt:string;verified:boolean};
export type CreativeConfig={autopilot?:import('./autopilot.ts').AutopilotPreferences;genre:string[];style:string;duration:number;/** The scenes of the script set the duration. */autoLength?:boolean;language:string;quality:string;
  visualTheme?:string;renderingStyle?:RenderingStyle;world3d?:string|null;storyPlan?:boolean;town?:string;townSpots?:Record<string,string>;generation?:GenerationPreferences;motionPlanning?:MotionPlanning;mode:string;dialogue:boolean;captions:boolean;sceneCount:number;shotsPerScene?:number;minActionsPerShot?:number;sources:Source[];details?:BriefDetails};
export type Profile={name:string;description:string;identity?:Identity};
export type Household={name:string;members:string[];decor:{wall:string;roof:string;kitchen:string[];living:string[];bedroom:string[]};address?:string;houseId?:string};
export type Shot={title:string;seconds:number;beat:string;narration:string;dialogue:{speaker:string;line:string}[];
  characters:string[];environment:string;home?:{family:string;room:'exterior'|'kitchen'|'living'|'bedroom'};shot:string;art:string;motion:string;transition:string;audio:string;sourceIds:string[];production?:PlanScene};
export type StagedPlanning={approvedScript:string|null;planned:Record<string,string>;storyPlan?:StoryPlan;storyPlanStale?:boolean};
export type StagingStatus={scriptApproved:boolean;scenes:{id:string;title:string;planned:boolean;approved?:boolean}[];complete:boolean};
export type Draft={stagedPlanning?:StagedPlanning;stickDesigns?:Designs&{approved:Record<string,string>};schemaVersion?:2;script?:DirectionFields;props?:Prop[];portraitLinks?:Record<string,string[]>;artDirection?:VisualSpec;continuity?:string;households?:Household[];title:string;logline:string;storyArc:string;characters:Profile[];environments:Profile[];scenes:Shot[]};
export type Creative={designing?:{running:string[];queued:string[]};/** Only config, approval and version are filled in: the project is not the open one. */summary?:boolean;/** The story in short, sent with a summary. */synopsis?:{logline:string;storyArc:string}|null;/** The saved plan could not be read; nothing here reflects it. */unreadable?:boolean;lastTiming?:{title:string;detail:string;created:number}|null;staging?:StagingStatus|null;config:CreativeConfig;draft:Draft|null;approved:number|null;version:number;approvedVersion?:number|null;history?:PlanHistory[];previousApproved?:Draft|null;existingSceneAssets?:Record<string,boolean>};
export type AiMeta={actualModel:string|null;actualReasoning:string|null;usage:{input:number|null;output:number|null;reasoning:number|null}|null};
export const factualKinds=new Set(['Facts & discoveries','History & documentary','Science & education']);
export const genres=['AI decides','Witchcraft','Magic academy','Superpowers','Dark fantasy','High fantasy','Urban fantasy','Adventure','Horror','Sci-fi','Drama','Comedy','Mystery','Folklore','Isekai','Documentary','Educational'];
export const looks=['AI decides','Cinematic fantasy','Anime','Stylized 3D','Dark folklore','Painterly','Realistic','Documentary','Minimalist'];
export const languages=['English','Filipino','Cebuano','Taglish'];
export const processes:[string,string][]=[
  ['plan','Creative Plan & Script'],['scene-shots','Scene & Shot Planning'],['shot','Shot refinement'],['identity','Visual identity refinement'],['scene','Storyboard scene refinement'],['research','Research and source analysis'],
  ['concept','Story and concept'],['script','Script refinement'],['characters','Character and world design'],['direction','Art direction'],
  ['artwork','Artwork prompts'],['procedural','Procedural artwork'],['motion','Motion direction'],['effects','Effects direction'],
  ['dialogue','Dialogue and audio direction'],['compose','Scene composition'],['review','Quality review'],
  ['discovery','Story Discovery'],['corrections','Natural language corrections'],['series','Series planning and continuity'],['publish','Publishing metadata'],
];
export const configDefault:CreativeConfig={genre:['AI decides'],style:'AI decides',duration:30,language:'English',quality:'Cinematic',mode:'Guided',
  dialogue:true,captions:true,sceneCount:0,sources:[]};
export const sceneCounts=[1,2,3,4,5,6,7,8,9,10,12,15,20,24] as const;
