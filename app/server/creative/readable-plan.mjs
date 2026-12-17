/** Read-only structural checks for saved versioned plans. This is not creative approval:
 * empty text, unfinished planning and semantic timing issues remain available for review.
 * Do not normalize or rewrite approved identities, receipts or unknown additive fields here.
 */
export function assertReadablePlan(draft){
  const bad=()=>{throw new TypeError('Saved creative plan has an unreadable structure.');};
  const object=value=>{if(!value||typeof value!=='object'||Array.isArray(value))bad();};
  const text=(value,keys)=>{for(const key of keys)if(Object.hasOwn(value,key)&&typeof value[key]!=='string')bad();};
  const list=(value,key,check,required=false)=>{
    if(!Object.hasOwn(value,key)&&!required)return;
    if(!Array.isArray(value[key]))bad();
    for(const item of value[key])check(item);
  };
  const string=value=>{if(typeof value!=='string')bad();};
  const fields=value=>{object(value);for(const item of Object.values(value))string(item);};
  const visual=value=>{
    object(value);
    if(Object.hasOwn(value,'fields'))fields(value.fields);
    list(value,'referenceIds',string);list(value,'referenceUses',string);
  };
  const profile=value=>{object(value);text(value,['name','description']);if(Object.hasOwn(value,'identity'))visual(value.identity);};
  const dialogue=value=>{object(value);text(value,['speaker','speakerId','line']);};
  const shot=value=>{
    object(value);text(value,['id','title','camera']);
    if(Object.hasOwn(value,'seconds')&&!Number.isFinite(value.seconds))bad();
    for(const key of ['fields','style'])if(Object.hasOwn(value,key))fields(value[key]);
    for(const key of ['characterIds','objectIds','reuseIds'])list(value,key,string);
    list(value,'dialogue',dialogue);
    for(const key of ['motions','assets','sequences','motionIntents'])list(value,key,object);
  };
  const scene=value=>{
    object(value);text(value,['title','beat','narration','environment','shot','art','motion','transition','audio']);
    if(Object.hasOwn(value,'seconds')&&!Number.isFinite(value.seconds))bad();
    list(value,'characters',string);list(value,'sourceIds',string);list(value,'dialogue',dialogue);
    if(value.production!=null){object(value.production);text(value.production,['id','objective','emotion']);if(Object.hasOwn(value.production,'style'))fields(value.production.style);list(value.production,'shots',shot,true);}
  };
  object(draft);text(draft,['title','logline','storyArc','continuity']);
  list(draft,'characters',profile,true);list(draft,'environments',profile,true);list(draft,'scenes',scene,true);
  list(draft,'props',value=>{profile(value);visual(value);});
  if(Object.hasOwn(draft,'script'))fields(draft.script);
  if(Object.hasOwn(draft,'artDirection'))visual(draft.artDirection);
  if(draft.stagedPlanning!=null){object(draft.stagedPlanning);for(const key of ['planned','approvedScenes'])if(Object.hasOwn(draft.stagedPlanning,key))fields(draft.stagedPlanning[key]);}
}
