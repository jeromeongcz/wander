/** Apply a copied video look to one character without changing their stage identity. */
export function withCharacterLook(designs,id,b){
  const d={...designs};
  for(const key of ['looks','heads','hairs','people','hints']){d[key]={...d[key]};delete d[key][id];}
  d.characters=(d.characters??[]).filter(c=>c.id!==id);
  if(b.design)d.characters.push({...b.design,id});
  if(b.look!==undefined||b.fallback!==undefined)d.looks[id]=b.look??b.fallback;
  if(b.head)d.heads[id]=b.head;
  if(b.hair!==undefined)d.hairs[id]=b.hair;
  if(b.person)d.people[id]=b.person;else if(designs.people?.[id])d.people[id]=designs.people[id];
  if(b.hint)d.hints[id]=b.hint;else if(designs.hints?.[id])d.hints[id]=designs.hints[id];
  return d;
}
