/** Replace a drawing while keeping the identity used by the scene and its actions. */
export function withModelLook(designs,id,bundle){
  const old=(designs.models??[]).find(m=>m.id===id),looks={...designs.looks},picks={...designs.picks};
  delete looks[id];delete picks[id];
  if(bundle.look!==undefined)looks[id]=bundle.look;
  if(bundle.pick)picks[id]=bundle.pick;
  const models=(designs.models??[]).filter(m=>m.id!==id);
  if(bundle.design)models.push({...bundle.design,id,name:old?.name??bundle.name??bundle.design.name});
  return {...designs,models,looks,picks};
}
