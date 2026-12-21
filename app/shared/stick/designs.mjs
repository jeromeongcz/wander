/** Everything drawn for one project, cleaned: AI and saved data alike are only ever shapes and numbers. */
import {cleanCharacters,cleanModels} from './models.mjs';
import {cleanMovements} from './movements.mjs';

export const cleanDesigns=input=>({characters:cleanCharacters(input?.characters),models:cleanModels(input?.models),movements:cleanMovements(input?.movements),effects:[]});
/** What the stage check needs to know from the designs. An undesigned character may be any body type. */
export const stageFacts=(designs,characterIds)=>({
  characterTypes:Object.fromEntries(characterIds.map(id=>[id,designs?.characters?.find(c=>c.id===id)?.type??'any'])),
  categories:Object.fromEntries((designs?.models??[]).filter(m=>m.category).map(m=>[m.id,m.category])),
  movementIds:(designs?.movements??[]).map(m=>m.id)
});
