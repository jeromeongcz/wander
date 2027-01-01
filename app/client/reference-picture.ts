import type {Draft} from '../shared/creative.ts';
import {drawStage} from '../shared/stick/draw.ts';
import {actionPlan,WATCH,type CharacterAction} from './character-actions.ts';

export type Look={kind:'character'|'object'|'place'|'effect';id:string;designs:NonNullable<Draft['stickDesigns']>;style:string;setting?:{environment?:string;place?:string;effect?:string;time?:string;shot?:string;sized?:boolean;matchView?:object};turn?:{face:number;view?:string;toward?:boolean};action?:CharacterAction;platform?:number};
/** Draws one reference on its own, the way the shots draw it. Somebody with an `action` is drawn at that moment of it. */
export function drawReference(context:CanvasRenderingContext2D,width:number,height:number,{kind,id,designs,style,setting,turn,action,platform}:Look,moment?:number,kept?:object){
  const plan=action&&actionPlan(action,id,turn??{face:1},moment??0);
  const stage={environment:'stage',...setting,...(kind==='character'&&platform!==undefined?{previewPlatform:platform}:{}),effect:kind==='effect'?id:setting?.effect??'none',camera:'static',
    actors:kind==='character'?[{id,x:0,face:1,scale:(designs as {people?:Record<string,{child?:boolean}>}).people?.[id]?.child?.8:1,color:'#d5a64e',...turn,...(plan?{face:plan.face,x:plan.x}:{})}]:[],...(plan?{actions:plan.actions}:{}),
    objects:kind==='object'?[{id:'preview',model:id,x:0,y:0,scale:1,face:1,...turn}]:[],
    ...(kind==='place'?{place:id}:{})};
  const table=(designs as {tables?:Map<string,object>}).tables?.get(id);
  drawStage(context,width,height,{seconds:plan?WATCH:4,stick:{stage,designs:table?{...designs,table}:designs,style}} as unknown as Parameters<typeof drawStage>[3],
    // Somebody blinks at 1, and sways the least at 1.7: so every side of a person stands in the same place.
    moment??(kind==='character'?1.7:1),kept);
}
