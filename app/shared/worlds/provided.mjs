import {placesIn,spotFor,homeSpot} from './spots.mjs';

// These are the furnishings built into the standard rooms in worlds/build and story-house.
// Only classify an object when every use is stationary in a room that supplies it.
const categories=[
  ['plate',/\b(plates?|plato|mga plato)\b/i],
  ['table',/\b(tables?|hapag|mesa)\b/i],
  ['chair',/\b(chairs?|silya|stools?|bangko)\b/i],
  ['sofa',/\b(sofas?|couch|sopa)\b/i],
  ['bed',/\b(beds?|kama)\b/i],
  ['cabinet',/\b(cabinets?|cupboards?|aparador)\b/i],
  ['lamp',/\b(lamps?|lampara|light fixture)\b/i],
  ['sink',/\b(sinks?|lababo)\b/i],
  ['stove',/\b(stoves?|kalan)\b/i],
  ['fridge',/\b(fridge|refrigerator|refrigerador)\b/i],
  ['shelf',/\b(shelves|shelf|estante)\b/i],
  ['fan',/\b(fans?|bentilador)\b/i],
];
const rooms={kitchen:['plate','table','chair','lamp','sink','stove','fridge','cabinet','shelf'],
  living:['sofa','table','cabinet','lamp','shelf','fan'],bedroom:['bed','cabinet','table','lamp','shelf']};
export const objectKind=name=>categories.find(([,words])=>words.test(String(name??'')))?.[0]??null;
export const suppliedInRoom=(name,room)=>!!rooms[room]?.includes(objectKind(name));

/** References are supplied only when their actual planned locations all provide them. */
export function worldReferences(draft,config,world){
  const environments={},objects={};
  if(!world||!draft)return {environments,objects};
  const places=placesIn(world),scenes=draft.scenes??[],homes=draft.households??[];
  const placeFor=s=>places.find(p=>p.key===(config.townSpots?.[s.production?.id]??homeSpot(s,homes,places)??spotFor(s.environment,places)));
  for(const e of draft.environments??[]){
    if(!e.identity)continue;
    const uses=scenes.filter(s=>s.environment===e.name);
    const found=uses.length?uses.map(placeFor):[places.find(p=>p.key===spotFor(e.name,places))];
    if(found.every(Boolean))environments['place-'+e.identity.id]=[...new Set(found.map(p=>p.label))].join(', ');
  }
  for(const prop of draft.props??[]){
    const uses=[];
    for(const scene of scenes)for(const shot of scene.production?.shots??[]){
      const stage=shot.stage;if(!stage)continue;
      for(const p of stage.props??[])if(p.model===prop.id){
        const id=p.instance??p.model;
        const moving=!!p.holder||(stage.actions??[]).some(a=>a.object===id||a.object===prop.id);
        uses.push({place:placeFor(scene),moving});
      }
      for(const o of stage.objects??[])if(o.model===prop.id)uses.push({moving:true});
    }
    if(uses.length&&uses.every(u=>!u.moving&&suppliedInRoom(prop.name,u.place?.room)))
      objects[prop.id]=[...new Set(uses.map(u=>u.place.label))].join(', ');
  }
  return {environments,objects};
}
