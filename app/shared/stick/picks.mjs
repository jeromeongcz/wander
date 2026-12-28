/** Which saved design each place or object of a project comes from. Data only. */
const hex=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v),text=v=>typeof v==='string'?v.replace(/\s+/g,' ').trim().slice(0,100):'';
export const paintParts=['wall','trim','ceiling','beam','floor','roof'];
export const cleanPaint=input=>Object.fromEntries(paintParts.filter(k=>hex(input?.[k])).map(k=>[k,input[k].toLowerCase()]));
/** `saved` is the name of the saved design, empty when none fitted; `change` says that this is a new one made from it; `home` is the household it belongs to, `same` the place it is the same room as, at another hour. */
export function picksOf(saved){
  const picks=Object.entries(saved??{}).filter(([id,p])=>/^[\w-]+$/.test(id)&&p&&typeof p==='object').slice(0,80).map(([id,p])=>{
    const paint=cleanPaint(p.paint);
    return [id,{saved:text(p.saved),...(text(p.home)?{home:text(p.home)}:{}),...(p.change===true&&text(p.saved)?{change:true,...(/^[\w-]+$/.test(p.same??'')?{same:p.same}:{})}:{}),...(Object.keys(paint).length?{paint}:{})}];
  });
  return picks.length?{picks:Object.fromEntries(picks)}:{};
}
/** What a place without its final drawing still needs: a choice from the saved designs, a drawing, or its view from a corner. Null when it is finished. */
export function placeStep(designs,id){
  const pick=designs?.picks?.[id],model=designs?.models?.find(m=>m.id===id);
  if(!model)return pick?.same?null:'draw';
  return id.startsWith('place-')&&pick&&!pick.saved&&!model.views?.length?'view':null;
}
