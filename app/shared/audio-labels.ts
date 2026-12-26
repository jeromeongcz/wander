/** Where a saved sound belongs in the lists, and the words a person puts on it. */
export const audioTypes=[['music','Background music'],['intro','Intros & beats'],['effect','Sound effects'],['voice','Voices']] as const;
export type AudioType=typeof audioTypes[number][0];
export const audioTags=['Intro','Outro','Transition','Action beats','Suspense','Drama','Sad','Happy','Funny','Romantic','Calm','Christmas'];
export const MAX_TAGS=8,TAG_LENGTH=24;
/** The type of a sound nobody has sorted yet. Music of up to 30 seconds is taken for an intro or a beat. */
export const guessType=({voice,seconds}:{voice:boolean;seconds:number}):AudioType=>voice?'voice':seconds<=30?'intro':'music';
/** Clean tags without doubles, or null when one cannot be used. A known tag keeps its own spelling. */
export function cleanTags(tags:unknown,known:readonly string[]=audioTags):string[]|null{
  if(!Array.isArray(tags)||tags.some(t=>typeof t!=='string'))return null;
  const out:string[]=[];
  for(const raw of tags as string[]){
    const text=raw.replace(/\s+/g,' ').trim(),tag=known.find(k=>k.toLowerCase()===text.toLowerCase())??text;
    if(!tag||tag.length>TAG_LENGTH)return null;
    if(!out.some(t=>t.toLowerCase()===tag.toLowerCase()))out.push(tag);
  }
  return out.length>MAX_TAGS?null:out;
}
