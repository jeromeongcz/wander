/** The known names a joined speaker such as "Nico, Mila, at Romy" or "Everyone" stands for. Empty when it is one name, or names someone unknown. */
export function groupOf(value:string,names:string[],cast:string[]=[]):string[]{
  const find=(name:string)=>names.find(n=>n.trim().toLowerCase()===name.trim().toLowerCase());
  if(find(value))return [];
  if(/^(all|everyone|everybody|both|together|lahat|silang lahat|sabay-sabay)$/i.test(value.trim()))return cast.filter(name=>names.includes(name));
  const parts=value.split(/\s*(?:[,&/+]|\s(?:and|at)\s)\s*/i).map(part=>part.replace(/^(?:and|at)\s+/i,'').trim()).filter(Boolean).map(find);
  return parts.length>1&&parts.every(part=>part!==undefined)?[...new Set(parts as string[])]:[];
}
type Joined={characters:{name:string;identity?:{id:string}}[];scenes:{characters:string[];dialogue:{speaker:string;line:string}[];production?:unknown}[]};
/** Who a saved character really is when it is only several others speaking together. Empty when a planned shot already draws it. */
export function joinedMembers(draft:Joined,name:string):string[]{
  const id=draft.characters.find(c=>c.name===name)?.identity?.id,members=groupOf(name,draft.characters.map(c=>c.name).filter(n=>n!==name));
  return id&&draft.scenes.some(s=>JSON.stringify(s.production??null).includes(id))?[]:members;
}
/** Takes such a character out: a line has one voice, so the first of them says it, and all of them are in its scenes. */
export function joinSpeakers<T extends Joined>(draft:T,name:string):T{
  const members=joinedMembers(draft,name);if(!members.length)return draft;
  return {...draft,characters:draft.characters.filter(c=>c.name!==name),scenes:draft.scenes.map(s=>!s.characters.includes(name)&&!s.dialogue.some(l=>l.speaker===name)?s:{...s,
    characters:[...new Set([...s.characters.filter(n=>n!==name),...members])],dialogue:s.dialogue.map(l=>l.speaker===name?{...l,speaker:members[0]!}:l)})} as T;
}
