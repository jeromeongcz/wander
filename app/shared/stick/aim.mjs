/** The AI often writes who the camera should look at by name ("mukha ni Mercy"), not by ID. The camera only knows IDs and would show whoever stands first. */
const words=text=>String(text).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().match(/[\p{L}\p{N}]+/gu)??[];
const contains=(text,part)=>part.length>0&&(' '+text.join(' ')+' ').includes(' '+part.join(' ')+' ');

/** The one person on screen this text names, by full name or else by part of it; undefined when it names nobody or several. */
function personNamed(text,people){
  const said=words(text),full=people.filter(p=>contains(said,p.words));
  // "Pinsan ni Nico" names the cousin, not Nico.
  const named=full.length?full.filter(p=>!full.some(o=>o!==p&&o.words.length>p.words.length&&contains(o.words,p.words))):people.filter(p=>p.words.some(w=>w.length>2&&said.includes(w)));
  return named.length===1?named[0].id:undefined;
}
/** `names` is a Map from character ID to name. Everything but a name in `focus` or `over` stays as it is. */
export function aimAtNamed(stage,names){
  const people=(stage?.actors??[]).filter(a=>names.has(a.id)).map(a=>({id:a.id,words:words(names.get(a.id))}));
  const known=new Set([...(stage?.actors??[]).map(a=>a.id),...[...(stage?.objects??[]),...(stage?.props??[])].flatMap(o=>[o.id,o.model])]);
  const found=Object.fromEntries(['focus','over'].flatMap(key=>{const id=typeof stage?.[key]==='string'&&!known.has(stage[key])&&personNamed(stage[key],people);return id?[[key,id]]:[];}));
  return Object.keys(found).length?{...stage,...found}:stage;
}
