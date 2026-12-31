/** The places in a story's town where a scene can be played, and which of them a scene's own setting means. */
import {walkMap} from './walk.mjs';

const made=new WeakMap();
export function placesIn(world){
  if(made.has(world))return made.get(world);
  const map=walkMap(world),home=world.items.find(i=>i.story)??world.items.find(i=>i.inside)??world.items.find(i=>i.type==='house'),out=[];
  /** Open ground near a spot, for people to stand on. */
  const outside=(key,label,x,z)=>{const [a,b]=map.nearest(x,z)??[x,z];out.push({key,label,x:a,z:b,y:map.height(a,b)});};
  if(home?.story){
    // `front` is how far the camera may step back before it is through the front wall; `half` how far to a side people may stand.
    const room=(key,label,dx,dz,front,half)=>out.push({key,label,x:home.x+dx,z:home.z+dz,y:.2,front,half});
    room('kitchen','Kitchen',-.2,-.45,2.4,2.2);room('living','Living room',-4.45,.7,1.25,1.4);room('bedroom','Bedroom',-7.85,.95,1,1.2);
  }
  if(home){outside('porch','Front of the house',home.x+.3,home.z+(home.d??3.4)/2+.9);outside('street','Street',home.x+.8,home.z+4.2);}else outside('street','Street',0,0);
  for(const [key,label,kind,dz] of [['plaza','Plaza','gazebo',7],['church','Church','church',10],['market','Market','market',6],['school','School','school',3],['terminal','Terminal','terminal',4],['cemetery','Cemetery','cemetery',9],['river','River','bridge',0],['province','Province','hut',4],['farm','Farm','barn',5],['rice','Rice fields','farmer',4],['lookout','Lookout','lookout',12]]){
    const at=world.items.find(i=>i.type==='civic'&&i.kind===kind);if(at)outside(key,label,at.x,at.z+dz);
  }
  for(const p of world.items.filter(i=>i.type==='place'))if(!out.some(o=>o.key==='at:'+p.name))outside('at:'+p.name,p.name,p.x,p.z+(p.d??6)/2+2);
  made.set(world,out);return out;
}
const WORDS=[['kitchen',/kitchen|dining|kusina|hapag/],['bedroom',/bed ?room|kwarto|silid/],['living',/living|sala\b/],['porch',/porch|yard|gate|doorstep|front of (the )?(house|home)|balkonahe/],['market',/market|palengke|stall|sari-?sari/],['school',/school|classroom|paaralan/],['church',/church|chapel|simbahan/],['plaza',/plaza|park\b/],['terminal',/terminal|bus stop|station/],['cemetery',/cemetery|grave|sementeryo/],['river',/river|bridge|ilog|tulay/],['rice',/rice|paddy|palayan|field/],['farm',/farm|barn|bukid/],['lookout',/hill|mountain|lookout|bundok/],['street',/street|road|village|town|kalsada|barangay|neighbou?r/],['living',/house|home|room|bahay/]];
/** The place a scene's setting means, or null when the town has nowhere like it: that scene then keeps its own drawn setting. */
export function spotFor(text,places){
  const said=String(text??'').toLowerCase();
  for(const [key,words] of WORDS)if(words.test(said))return places.some(p=>p.key===key)?key:null;
  return places.find(p=>p.key.startsWith('at:')&&said.includes(p.key.slice(3).toLowerCase()))?.key??null;
}

/** The environments that need no drawing: every scene set in one of them is played in the town. Ids as References names them. */
export function coveredByTown(draft,config,places){
  const out=new Set();
  for(const e of draft?.environments??[]){
    if(!e.identity)continue;
    const scenes=(draft.scenes??[]).filter(s=>s.environment===e.name),at=s=>config.townSpots?.[s.production?.id]??spotFor(e.name,places);
    if(scenes.length?scenes.every(s=>(k=>k&&k!=='own')(at(s))):spotFor(e.name,places))out.add('place-'+e.identity.id);
  }
  return out;
}
