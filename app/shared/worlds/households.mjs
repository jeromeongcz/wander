/** Bounded story households and deterministic assignment to San Isidro homes. */
import {footprints} from './footprints.mjs';
import {localPoint,roomBounds} from './room-layout.mjs';
import {walkMap} from './walk.mjs';

export const wallColors=['#f2ead6','#cfe0ea','#cde3c6','#f0c9a8','#e9d27f','#b9cfe4'];
export const roofColors=['#b8402f','#a84a36','#3d68a8','#4f8a58','#9a3f34'];
export const furnishings={kitchen:['tea-set','wall-basket','potted-herbs'],living:['coat-rack','flower-stand','floor-lamp'],bedroom:['toy-box','storage-trunk','woven-rug']};
const address=/^[A-Za-z]+ [1-9][0-9]*$/;
const houseId=place=>'structure-isidro-'+place.toLowerCase().replace(/[^a-z0-9]+/g,'-');
const text=(v,max,label)=>{if(typeof v!=='string'||!v.trim()||v.length>max||v.includes('\0'))throw new Error('Invalid '+label+'.');return v.trim();};
export function cleanHouseDecor(decor){
  if(!decor||!wallColors.includes(decor.wall)||!roofColors.includes(decor.roof))throw new Error('Choose allowed wall and roof colours.');
  const chosen={wall:decor.wall,roof:decor.roof};
  for(const [room,allowed] of Object.entries(furnishings)){
    const list=decor[room];if(!Array.isArray(list)||list.length>2||new Set(list).size!==list.length||list.some(x=>!allowed.includes(x)))throw new Error('Choose up to two allowed '+room+' furnishings.');
    chosen[room]=[...list];
  }
  return chosen;
}
export function cleanHouseholds(raw,characters){
  if(raw===undefined)return [];
  if(!Array.isArray(raw)||raw.length>8)throw new Error('A story can name at most eight households.');
  const known=new Set(characters.map(c=>c.name)),names=new Set(),residents=new Set();
  return raw.map(value=>{
    if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Invalid household.');
    const name=text(value.name,60,'household name');
    if(names.has(name))throw new Error('Household names must be distinct.');names.add(name);
    if(!Array.isArray(value.members)||!value.members.length||value.members.length>12)throw new Error('A household needs named residents.');
    const members=value.members.map(member=>text(member,60,'resident'));
    for(const member of members){if(!known.has(member)||residents.has(member))throw new Error('A resident must be a unique registered character.');residents.add(member);}
    const chosen=cleanHouseDecor(value.decor);
    const addressValue=value.address;
    if(addressValue!==undefined&&(!address.test(addressValue)||value.houseId!==houseId(addressValue)))throw new Error('Invalid saved household address.');
    return {name,members,decor:chosen,...(addressValue?{address:addressValue,houseId:value.houseId}:{})};
  });
}
const bounds=it=>{
  let w=it.w,d=it.d;
  if(it.type==='civic')[w,d]=footprints[it.kind]??[4,4];
  else if(it.type==='house')[w,d]=[w??4,d??3.4];
  else if(it.type==='store')[w,d]=[w??4,d??3.4];
  else if(it.type==='road'||it.type==='field'||it.type==='plaza')[w,d]=[w??4,d??4];
  else if(it.type==='water'&&it.points)return it.points.map(([x,z])=>({x,z,w:it.w??4,d:it.w??4}));
  else return [];
  const a=it.turn??0,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a));
  return [{x:it.x,z:it.z,w:w*c+d*s,d:w*s+d*c}];
};
const intersects=(a,b,gap=0)=>Math.abs(a.x-b.x)<(a.w+b.w)/2+gap&&Math.abs(a.z-b.z)<(a.d+b.d)/2+gap;
const removable=it=>['house','tree','palm','banana','bush','lamp','pole','fence','bunting','rock','drum','tag'].includes(it.type)||it.type==='civic'&&['folk','farmer','carabao','chickens','haystack','scarecrow','well'].includes(it.kind);

/** Returns a new world and address-bearing households. The source world is never mutated. */
export function assignHouseholds(source,households){
  const homes=source.items.filter(i=>i.type==='house'&&address.test(i.address??i.label??'')).map(i=>({item:i,address:i.address??i.label})).sort((a,b)=>a.address.localeCompare(b.address,'en',{numeric:true}));
  const selected=[],excluded=new Set(),assigned=[];
  for(const household of households){
    const options=household.address?homes.filter(h=>h.address===household.address):homes;
    let found=null;
    for(const {item:house,address:place} of options){
      if(selected.some(s=>s.address===place)||excluded.has(house))continue;
      const expanded=roomBounds({...house,rooms:true});
      if(selected.some(s=>intersects(expanded,roomBounds({...s.item,rooms:true}),.5)))continue;
      const overlap=source.items.filter(it=>it!==house&&bounds(it).some(b=>intersects(expanded,b,.25)));
      if(overlap.some(it=>!removable(it)||selected.some(s=>s.item===it)))continue;
      const omitted=new Set([...excluded,...overlap]);
      const candidate=source.items.filter(it=>!omitted.has(it)).map(it=>it===house?{...it,rooms:true,story:false,inside:undefined}:it);
      const map=walkMap({items:candidate}),door=localPoint(house,1.45,4.2),road=source.items.filter(i=>i.type==='road'&&!i.points).sort((a,b)=>Math.hypot(a.x-house.x,a.z-house.z)-Math.hypot(b.x-house.x,b.z-house.z))[0];
      if(!road||!map.path(door,map.nearest(road.x,road.z)??[road.x,road.z]))continue;
      found={item:house,address:place,overlap};break;
    }
    if(!found)throw new Error('No reachable house has space for '+household.name+'.');
    selected.push(found);found.overlap.forEach(it=>excluded.add(it));
    assigned.push({...household,address:found.address,houseId:houseId(found.address)});
  }
  const byAddress=new Map(assigned.map(h=>[h.address,h]));
  const items=source.items.filter(it=>!excluded.has(it)).map(it=>{
    if(it.type!=='house')return {...it};
    const place=it.address??it.label,occupants=byAddress.get(place);
    const {story,old,inside,rooms,...plain}=it;
    return {...plain,...(address.test(place??'')?{address:place,id:houseId(place)}:{}),...(occupants?{rooms:true,wall:occupants.decor.wall,roof:occupants.decor.roof,decor:occupants.decor}:{}),};
  });
  return {world:{...source,name:(source.name+' — Story').slice(0,80),items},households:assigned};
}
