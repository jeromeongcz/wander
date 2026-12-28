/** Everything drawn for one project, cleaned: AI and saved data alike are only ever shapes and numbers. */
import {firstReady,readyLooks} from './ready-looks.mjs';
import {headShapes} from './heads.mjs';
import {cleanCharacters,cleanModels} from './models.mjs';
import {cleanMovements} from './movements.mjs';
import {cleanEffects} from './effects.mjs';
import {resolveInserts,resolveProps} from './props.mjs';
import {categoryOf} from './moves.mjs';
import {picksOf} from './picks.mjs';
import {ofShape} from './views.mjs';

/** Only known shapes, for these people if given; nothing at all when there is none. */
export const headsOf=(saved,only)=>{const heads=Object.entries(saved??{}).filter(([id,shape])=>/^[\w-]+$/.test(id)&&Object.hasOwn(headShapes,shape)&&(!only||only.has(id))).slice(0,80);return heads.length?{heads:Object.fromEntries(heads)}:{};};
/** The hairstyle somebody has instead of the one of their look: the number of a look with that hair. */
export const hairsOf=(saved,only)=>{const hairs=Object.entries(saved??{}).filter(([id,n])=>/^[\w-]+$/.test(id)&&Number.isInteger(n)&&!!readyLooks[n-firstReady]&&(!only||only.has(id))).slice(0,80);return hairs.length?{hairs:Object.fromEntries(hairs)}:{};};
export const cleanDesigns=input=>({characters:cleanCharacters(input?.characters),models:cleanModels(input?.models),movements:cleanMovements(input?.movements),effects:cleanEffects(input?.effects),
  // What a person asked of a design, so drawing it again remembers. Left out when nothing was asked.
  ...(Object.keys(input?.requests??{}).length?{requests:Object.fromEntries(Object.entries(input.requests).filter(([id,list])=>/^[\w-]+$/.test(id)&&Array.isArray(list)).map(([id,list])=>[id,list.filter(r=>typeof r==='string'&&r.trim()).map(r=>r.slice(0,500)).slice(-4)]).filter(([,list])=>list.length).slice(0,80))}:{}),
  // Which ready-made look a character was given instead of a design of its own.
  looks:Object.fromEntries(Object.entries(input?.looks??{}).filter(([id,n])=>/^[\w-]+$/.test(id)&&Number.isInteger(n)&&n>=0&&n<firstReady+readyLooks.length).slice(0,80)),
  // The shape of a head, when it is not the round one. Left out when nobody has another, so approvals of older projects stand.
  ...headsOf(input?.heads),...hairsOf(input?.hairs),...picksOf(input?.picks),
  approved:Object.fromEntries(Object.entries(input?.approved??{}).filter(([id,key])=>/^[\w-]+$/.test(id)&&typeof key==='string'&&key.length<20).slice(0,80))});
/** An approval holds the look it approved, so any later change to the design drops it without bookkeeping. What a view can be used for has its own review and does not change the look. */
export function designKey(design){
  if(design?.views)design={...design,views:design.views.map(({use:_use,...v})=>v)};
  let hash=2166136261;
  for(const char of JSON.stringify(design))hash=Math.imul(hash^char.charCodeAt(0),16777619);
  return (hash>>>0).toString(16);
}
/** The reference views of a place a shot may match: only while the place is approved as it looks now. */
export function approvedViews(designs,place,/** Of the video: only the drawings for that shape, where a place has both. */format){
  const model=(designs?.models??[]).find(m=>m.id===place);
  return model?.views?.length&&designs.approved?.[place]===designKey(model)?ofShape(model.views,format):[];
}
/** IDs of designs these shots draw that are not approved as they look now. A character with no design uses the built-in figure. */
export function unapprovedDesigns(designs,shots){
  const used=new Set(shots.flatMap(shot=>{const stage=shot?.stage;return stage?[...(stage.actors??[]).map(a=>a.id),...[...(stage.objects??[]),...resolveProps(stage.props??[],designs?.models).props].map(o=>o.model),stage.place,...resolveInserts(stage.inserts,designs?.models).map(i=>i.model)]:[]}));
  const effects=cleanEffects(designs?.effects).filter(e=>shots.some(s=>s?.stage&&(s.stage.effect===e.id||s.stage.effect===e.kind)));
  return [...(designs?.characters??[]),...(designs?.models??[]),...effects].filter(d=>used.has(d.id)&&designs.approved?.[d.id]!==designKey(d)).map(d=>d.id);
}
/** Where the story first puts a character, so their picture shows them there. */
export function settingOf(draft,id){
  const shot=(draft?.scenes??[]).flatMap(scene=>scene.production?.shots??[]).find(s=>s.stage?.actors?.some(a=>a.id===id)||s.stage?.place===id);
  const {environment='stage',place}=shot?.stage??{};
  return {environment,...(place?{place}:{})};
}
/** What the stage check needs to know from the designs. An undesigned character may be any body type. */
export const stageFacts=(designs,characterIds)=>({
  characterTypes:Object.fromEntries(characterIds.map(id=>[id,designs?.characters?.find(c=>c.id===id)?.type??'any'])),
  categories:Object.fromEntries((designs?.models??[]).filter(m=>categoryOf(m)).map(m=>[m.id,categoryOf(m)])),
  movementIds:(designs?.movements??[]).map(m=>m.id)
});
/** Whether a planned shot draws this object. Before any shot is planned everything may still be needed. */
export function inShots(draft,id){
  const stages=(draft.scenes??[]).flatMap(s=>s.production?.shots??[]).map(q=>q.stage).filter(Boolean);
  return !stages.length||JSON.stringify(stages).includes(id);
}
