/** A story world is data: what stands where. The 3D picture is built from it (build.mjs); nothing here is code to run. */
import {townWorld} from './town.mjs';
import {sanIsidro} from './isidro.mjs';
import {footprints} from './footprints.mjs';
import {vehicles} from './places.mjs';
import {cleanHouseDecor} from './households.mjs';
export const itemTypes=['house','store','stall','palm','banana','bush','lamp','pole','fence','bunting','rock','drum','road','place','vehicle','field','plaza','water','civic','ride','tree','tag'];
export const rides=['bus','van','jeepney','tricycle','motorcycle','firetruck','bicycle'];
export const times=['night','afternoon','morning','day'];
const label=v=>String(v).trim().slice(0,100);
const num=(v,lo,hi,d)=>typeof v==='number'&&Number.isFinite(v)?Math.max(lo,Math.min(hi,v)):d;
const color=(v,d)=>/^#[0-9a-f]{6}$/i.test(v??'')?v:d;

export function cleanWorld(world){
  if(!world||typeof world!=='object'||!Array.isArray(world.items))throw new Error('A world needs a list of items.');
  if(world.items.length>1500)throw new Error('A world holds at most 1500 items.');
  const items=world.items.filter(i=>itemTypes.includes(i?.type)).map(i=>({type:i.type,x:num(i.x,-200,200,0),z:num(i.z,-200,200,0),
    ...(i.turn!==undefined&&{turn:num(i.turn,-7,7,0)}),...(i.w!==undefined&&{w:num(i.w,.5,250,4)}),...(i.d!==undefined&&{d:num(i.d,.5,250,3.4)}),
    ...(i.walk!==undefined&&{walk:num(i.walk,0,12,0)}),...(i.wall!==undefined&&{wall:color(i.wall,'#c8a86a')}),...(i.roof!==undefined&&{roof:color(i.roof,'#7a62a8')}),...(i.inside==='kitchen'&&{inside:'kitchen'}),
    // Names of places saved in Assets whose drawings the building shows.
    ...(typeof i.front==='string'&&{front:label(i.front)}),...(typeof i.room==='string'&&{room:label(i.room)}),
    ...(i.type==='place'&&{name:label(i.name??'')}),...(i.type==='vehicle'&&{kind:Object.hasOwn(vehicles,i.kind)?i.kind:'tricycle'}),...(i.type==='civic'&&{kind:Object.hasOwn(footprints,i.kind)?i.kind:'hut'}),...(i.type==='ride'&&{kind:rides.includes(i.kind)?i.kind:'tricycle'}),
    // The line a river or a winding road follows.
    ...(Array.isArray(i.points)&&i.points.length>1&&{points:i.points.slice(0,60).map(p=>[num(p?.[0],-200,200,0),num(p?.[1],-200,200,0)])}),
    ...(typeof i.label==='string'&&{label:label(i.label)}),...(i.type==='house'&&typeof i.street==='string'&&{street:label(i.street)}),...(i.type==='house'&&typeof i.address==='string'&&{address:label(i.address)}),...(i.type==='house'&&typeof i.id==='string'&&/^structure-[a-z0-9-]{1,70}$/.test(i.id)&&{id:i.id}),...(i.type==='house'&&i.rooms===true&&{rooms:true,...(i.decor?{decor:cleanHouseDecor(i.decor)}:{})}),...Object.fromEntries(['dirt','grass','crop','paddy','bare','tall','corn','veg','story','go','old'].filter(k=>i[k]===true).map(k=>[k,true]))}));
  return {name:String(world.name??'').trim().slice(0,80)||'Untitled world',time:times.includes(world.time)?world.time:'night',items};
}

/** Worlds that come with WanderHub. They cannot be changed or deleted; a copy can. San Isidro, first in the list, is the one every story shares. */
export const builtInWorlds=[{id:'built-in-isidro',world:cleanWorld(sanIsidro())},{id:'built-in-barangay',world:cleanWorld(townWorld({name:'The town'}))}];
