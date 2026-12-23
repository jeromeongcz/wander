/** Which character tells the story, when the narration says "I": the one person in most scenes whom the narration never names. Null when nobody or more than one fits. */
const first=/(^|[^\p{L}])(i|i'm|i've|my|me|mine|ako|ako'y|ko|kong|akong|akin|aking|namin|naming|kami)(?![\p{L}'])/iu;
export function storyteller(draft){
  const told=(draft?.scenes??[]).filter(s=>s.narration?.trim());
  if(!told.length||told.filter(s=>first.test(s.narration)).length<told.length/2)return null;
  const text=told.map(s=>s.narration).join(' ').toLowerCase(),named=c=>c.name.toLowerCase().split(/\s+/).some(w=>w.length>2&&new RegExp(`(^|[^\\p{L}])${w.replace(/[^\p{L}\p{N}]/gu,'')}(?![\\p{L}])`,'u').test(text));
  const fits=(draft.characters??[]).filter(c=>c.identity?.id&&told.filter(s=>s.characters?.includes(c.name)).length>=told.length*.7&&!named(c));
  return fits.length===1?fits[0]:null;
}
