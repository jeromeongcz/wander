import { isOutdoors } from '../shared/stick/dressing.mjs';

/** Saved places as homes with their views, newest home first: “Asul na bahay: Sala” is a room of “Asul na bahay”, and “Harap ng asul na bahay” is its front. “Harap ng bahay” is the front of the one home that has none yet. Other places outdoors stand on their own. */
export function savedPlaces<T extends {kind:string;name:string}>(items:T[]){
  const homes=new Map<string,{name:string;views:{label:string;item:T}[]}>(),outdoors:T[]=[],places=items.filter(i=>i.kind==='location').reverse(),rooms=/^(.+?):\s*(.+)$/;
  for(const item of places){
    const [,name,label]=rooms.exec(item.name)??[];if(!name||!label)continue;
    const key=name.toLowerCase(),home=homes.get(key)??{name,views:[]};home.views.push({label,item});homes.set(key,home);
  }
  const front=(item:T)=>/^harap ng (.+)$/i.exec(item.name)?.[1]?.toLowerCase()??'';
  // The exact names first, so that they are not taken for the front of another home.
  for(const item of places.filter(i=>!rooms.test(i.name)).sort((a,b)=>+homes.has(front(b))-+homes.has(front(a)))){
    const of=front(item),open=of?[...homes].filter(([key,h])=>key.endsWith(' '+of)&&h.views[0]!.label!=='Harap'):[],home=homes.get(of)??(open.length===1?open[0]![1]:undefined);
    if(home)home.views.unshift({label:'Harap',item});
    else if(isOutdoors(item.name))outdoors.unshift(item);
    else homes.set(item.name.toLowerCase()+' '+homes.size,{name:item.name,views:[{label:item.name,item}]});
  }
  return {homes:[...homes.values()].reverse(),outdoors};
}
