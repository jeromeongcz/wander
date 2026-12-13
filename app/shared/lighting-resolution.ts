export type LightingResolution={guidance:string;authored:boolean;sourceFields:string[]};
const lightingKeys=/^(?:lighting|illumination|light source|lighting direction|lighting intensity|emission|time of day)$/i;
/** Carries approved lighting facts forward; a neutral fallback is reserved for isolated identity/object references. */
export function resolveLightingDirection(fields:Record<string,string>={},kind:'character'|'object'|'environment'|'frame'='frame') : LightingResolution{
 const entries=Object.entries(fields).filter(([key,value])=>lightingKeys.test(key)&&typeof value==='string'&&value.trim());
 if(entries.length)return {guidance:entries.map(([,value])=>value.trim()).join('; '),authored:true,sourceFields:entries.map(([key])=>key)};
 const guidance=kind==='character'||kind==='object'?'neutral reference lighting':'';
 return {guidance,authored:false,sourceFields:[]};
}
