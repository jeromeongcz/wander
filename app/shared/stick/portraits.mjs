const picture=/\b(photo(?:graph)?s?|pictures?|portraits?|frames?|larawan|litrato|retrato)\b/i;
export const isPortrait=name=>picture.test(String(name??''));
const words=name=>String(name??'').toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu)??[];

/** Explicit choices win. A named picture can also identify one unambiguous cast member. */
export function portraitLinks(draft){
  const cast=(draft.characters??[]).filter(c=>c.identity?.id),out={};
  for(const p of draft.props??[]){
    if(!isPortrait(p.name))continue;
    if(Object.hasOwn(draft.portraitLinks??{},p.id)){
      out[p.id]=(draft.portraitLinks[p.id]??[]).filter(id=>cast.some(c=>c.identity.id===id));continue;
    }
    const named=words(p.name),matches=cast.filter(c=>{
      const parts=words(c.name).filter(w=>!['tatay','nanay','kuya','ate','mang','aling','mr','mrs'].includes(w));
      return parts.length&&parts.every(w=>named.includes(w));
    });
    out[p.id]=matches.length===1?[matches[0].identity.id]:[];
  }
  return out;
}
