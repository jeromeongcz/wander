/** A story may have only the front of a building whose rooms are saved designs too: “Clinic: Street front” beside “Clinic: Check-up room”. Whoever lies in bed there is in that room. */
import {savedPlaces} from '../../shared/saved-places.ts';
import {bedOutside} from '../../shared/stick/views.mjs';

/** The saved room with a bed that belongs to the same building as the saved design called `saved`, or null. */
export function sisterRoom({get,all},saved){
  if(!get("SELECT 1 FROM sqlite_master WHERE type='table' AND name='stick_library'"))return null;
  const items=all("SELECT id,kind,name FROM stick_library WHERE kind='location' ORDER BY created DESC, id"),views=savedPlaces(items).homes.find(h=>h.views.some(v=>v.item.name===saved))?.views??[];
  for(const {item} of views)if(item.name!==saved){
    const design=JSON.parse(get('SELECT data FROM stick_library WHERE id=?',item.id).data);
    if(design.views?.some(v=>v.walls.length&&v.items.some(i=>i.lie)))return design;
  }
  return null;
}
/** The shot in that room, in the drawing nearest to the shape it had. A home that was given other colours keeps them, so its saved room is not used. */
export function inSisterRoom(stick,picks,roomOf){
  const {stage,designs}=stick,place=designs.models.find(m=>m.id===stage.place),pick=picks?.[stage.place],view=stage.matchView&&(place?.views??[]).find((v,i)=>stage.matchView.view?v.id===stage.matchView.view:!i);
  if(!view||!pick?.saved||pick.change||!bedOutside(stage,view))return stick;
  const room=roomOf(pick.saved),own=room?.views.filter(v=>v.items.some(i=>i.lie)).sort((a,b)=>Math.abs(a.aspect-view.aspect)-Math.abs(b.aspect-view.aspect))[0];
  return own?{...stick,stage:{...stage,matchView:{...stage.matchView,view:own.id}},designs:{...designs,models:designs.models.map(m=>m===place?{...room,id:m.id,name:m.name}:m)}}:stick;
}
