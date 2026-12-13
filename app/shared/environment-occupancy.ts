/** Conservative occupancy resolver for environment references. It never infers occupants from story context. */
export type EnvironmentOccupancy='empty'|'populated'|'unresolved';
const emptyPattern=/\b(?:no (?:people|occupants|characters|figures)|without (?:people|occupants|characters|figures)|unoccupied|vacant|empty (?:environment|location|room|space))\b/i;
const presentPattern=/\b(?:inhabited|occupied|people|characters|figures|occupants|villagers|guests|staff|children|crowd)\b/i;
export function resolveEnvironmentOccupancy(description:string,fields:Record<string,string>={}):EnvironmentOccupancy{
 const authored=Object.entries(fields).filter(([key])=>/^(?:occupancy|occupants?|visible occupants|people|characters|figures|presence)$/i.test(key)).map(([,value])=>value).join(' ');
 const source=[authored,description].filter(Boolean).join(' ');
 const empty=emptyPattern.test(source),present=presentPattern.test(source.replace(emptyPattern,''));
 if(empty&&present)return 'unresolved';
 if(empty)return 'empty';
 if(present)return 'populated';
 return 'unresolved';
}
