import {localPoint,roomViews} from './room-layout.mjs';
import {countOf} from '../stick/counted.mjs';

// The same local coordinates as storyHouse. Slots are deliberately separated
// so multiple small objects can share a surface without occupying one spot.
const d=4.4, x1=-5.4, x0=-8.7, living=(x1-2.7)/2, bedroom=(x0+x1)/2;
const surfaces={
  kitchen:[
    ['dining-table','Dining table',-1.44,.17,.864,[[-.6768,.12],[-.2256,.12],[.2256,.12],[.6768,.12],[-.55,-.2],[.50,-.2]]],
    ['counter','Kitchen counter',.1,-d/2+.42,.90,[[-1.25,0],[-.90,0],[-.55,0],[-.20,0]]],
  ],
  living:[
    ['coffee-table','Coffee table',living,.15,.485,[[-.33,0],[0,0],[.33,0]]],
    ['tv-cabinet','TV cabinet',-2.7-.34,-.55,.555,[[0,-.3],[0,.3]]],
  ],
  bedroom:[
    ['desk','Desk',x0+.42,.7,.75,[[0,-.30],[0,0],[0,.30]]],
    ['bedside-table','Bedside table',x1-.42,-d/2+.42,.555,[[0,0]]],
    ['bed','Bed',bedroom-.35,-d/2+1.3,.64,[[-.5,.4],[0,.4],[.5,.4]]],
  ],
};
const ground=[[0,0],[-1,0],[1,0],[0,1],[-1,1],[1,1]];
const relative=(house,spot,x,z,y)=>{
  const [wx,wz]=localPoint(house,x,z),a=spot.turn??0,c=Math.cos(a),s=Math.sin(a),dx=wx-spot.x,dz=wz-spot.z;
  return {x:dx*c-dz*s,y:y-spot.y,z:dx*s+dz*c};
};
/** Stable, world-owned placement slots in the coordinate frame of a shot. */
export function anchorsAt(world,spot){
  if(!world||!spot)return [];
  const house=world.items.find(i=>i.id===spot.houseId);
  if(house&&surfaces[spot.room]){
    const out=[];
    for(const [key,label,x,z,y,slots] of surfaces[spot.room]){
      for(const [i,[dx,dz]] of slots.entries())out.push({
        id:house.id+'/'+spot.room+'/'+key+'/'+(i+1),label:label+' · '+(i+1),kind:'surface',surface:key,...(key==='dining-table'&&i<4?{provided:'plate'}:{}),
        ...relative(house,spot,x+dx,z+dz,y+.18),
      });
    }
    const view=roomViews.find(v=>v.room===spot.room);
    for(const [i,[dx,dz]] of ground.entries()){
      // Keep floor slots within the room's width.
      const scale=spot.room==='bedroom'?.65:1;
      out.push({id:house.id+'/'+spot.room+'/floor/'+(i+1),label:'Floor · '+(i+1),kind:'floor',surface:'floor',
        ...relative(house,spot,view.x+dx*scale,view.z+dz*.55,.20)});
    }
    return out;
  }
  // Outdoors the spot is already on walkable ground. Slots are in its
  // forward-facing frame, and are scoped to the named place.
  return ground.map(([x,z],i)=>({id:'place:'+spot.key+'/ground/'+(i+1),label:'Ground · '+(i+1),kind:'floor',surface:'ground',x,y:0,z:z*.65-.25}));
}
const portable=/\b(plate|plato|cup|mug|glass|bowl|bottle|food|fruit|rice|book|notebook|paper|photo|picture|phone|bag|box|tin|basket|tray|spoon|fork|coin|letter|kettle|pot|laptop|tablet|pagkain|baso|mga plato|larawan|telepono|supot|kahon|libro|pera)\b/i;
const preferred=name=>/\b(book|notebook|paper|laptop|libro)\b/i.test(name)?['desk','coffee-table','dining-table']:
  /\b(food|fruit|rice|plate|plato|cup|bowl|glass|spoon|fork|pagkain|baso)\b/i.test(name)?['dining-table','counter','coffee-table']:
  ['coffee-table','dining-table','desk','counter','bedside-table'];
/** Names remain available when the world supplies an object and no separate
 * drawing was prepared. The plate placeholder is only used to animate its
 * world mesh, and is never displayed for a supplied binding. */
export function placementModels(models=[],props=[]){
  const out=[...models];
  for(const p of props)if(p?.id&&!out.some(m=>m.id===p.id))out.push({id:p.id,name:p.name??''});
  return out;
}
export function suppliedPlateModel(id,name){
  return {id,name,category:'object',shapes:[{type:'ellipse',color:'#f4f0e4',points:[-.25,0,.25,.16],width:0,glow:false}],parts:[],seats:[]};
}
/** Resolve in story order. Explicit slots win, then a stable instance keeps its
 * previous slot in the same place. Conflicts are reported and never stacked. */
export function placeWorldStages(entries,models=[]){
  const names=new Map(models.map(m=>[m.id,m.name??''])),memory=new Map(),sources=new Map(),moved=new Map(),result=new Map();
  for(const {id,stage,world,spot,anchors:given} of entries){
    if(!stage||!spot||(!world&&!given)){result.set(id,{bindings:{},destinations:{},resting:{},warnings:[]});continue;}
    const anchors=given??anchorsAt(world,spot),used=new Set(),bindings={},destinations={},warnings=[];
    const c=Math.cos(spot.turn??0),s=Math.sin(spot.turn??0);
    const toWorld=a=>({x:spot.x+a.x*c+a.z*s,y:spot.y+a.y,z:spot.z-a.x*s+a.z*c});
    const fromWorld=a=>({x:(a.x-spot.x)*c-(a.z-spot.z)*s,y:a.y-spot.y,z:(a.x-spot.x)*s+(a.z-spot.z)*c});
    const resting=Object.fromEntries([...moved].map(([key,at])=>[key,fromWorld(at)]));
    for(const p of stage.props??[]){
      const instance=p.instance??p.model,name=names.get(p.model)??p.model;
      if(!p.anchor&&!portable.test(name))continue;
      if(countOf(name)){if(p.anchor)warnings.push(name+': split the group into individual objects to place it.');continue;}
      const prior=memory.get(instance),explicit=p.anchor&&p.anchor!=='auto'?p.anchor:null;
      const find=key=>anchors.find(a=>a.id===key);
      if(prior&&!find(prior))sources.delete(instance);
      const available=a=>!moved.has(a.id)||sources.get(instance)===a.id;
      let anchor=explicit?find(explicit):prior&&find(prior);
      if(anchor?.provided&&!available(anchor)){warnings.push(name+': this world plate has moved.');continue;}
      if(explicit&&!anchor){warnings.push(name+': the selected place does not contain '+explicit+'.');continue;}
      if(anchor?.provided&&!/\b(plate|plato|pinggan)\b/i.test(name)){warnings.push(name+': this slot contains a world plate.');continue;}
      if(anchor&&used.has(anchor.id)){warnings.push(name+': '+anchor.label+' is already occupied.');anchor=null;}
      if(!anchor&&!explicit){
        const order=[...preferred(name),'floor','ground'];
        anchor=order.flatMap(k=>anchors.filter(a=>a.surface===k&&!used.has(a.id)&&available(a)&&(!a.provided||/\b(plate|plato|pinggan)\b/i.test(name))))[0];
      }
      if(!anchor){warnings.push(name+': no free placement slot.');continue;}
      used.add(anchor.id);
      if(anchor.provided&&!sources.has(instance))sources.set(instance,anchor.id);
      bindings[instance]={...anchor,...(sources.has(instance)?{providedId:sources.get(instance)}:{})};
      memory.set(instance,anchor.id);
      const source=sources.get(instance);
      if(source&&moved.has(source))moved.set(source,toWorld(anchor));
    }
    for(const action of [...(stage.actions??[])].sort((a,b)=>a.start-b.start)){
      if(action.kind!=='putdown'||!action.targetAnchor||!bindings[action.object])continue;
      const dest=anchors.find(a=>a.id===action.targetAnchor);
      if(!dest||dest.provided||(used.has(dest.id)&&dest.id!==bindings[action.object].id)){
        warnings.push(action.object+': the destination is unavailable.');continue;
      }
      destinations[action.object]=dest;
      used.delete(bindings[action.object].id);used.add(dest.id);
      memory.set(action.object,dest.id);
      const source=sources.get(action.object);if(source)moved.set(source,toWorld(dest));
    }
    result.set(id,{bindings,destinations,resting,warnings});
  }
  return result;
}
