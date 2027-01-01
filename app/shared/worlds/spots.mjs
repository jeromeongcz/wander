/** The places in a story's town where a scene can be played, and which of them a scene's own setting means. */
import {walkMap} from './walk.mjs';
import {hasRooms,localPoint,roomSize,roomViews} from './room-layout.mjs';

const made=new WeakMap();
export function placesIn(world){
  if(made.has(world))return made.get(world);
  const map=walkMap(world),home=world.items.find(i=>i.story)??world.items.find(hasRooms)??world.items.find(i=>i.type==='house'),out=[];
  /** Open ground near a spot, for people to stand on. */
  const outside=(key,label,x,z,turn=0)=>{const [a,b]=map.nearest(x,z)??[x,z];out.push({key,label,x:a,z:b,y:map.height(a,b),turn});};
  // `front` is how far the camera may step back before it is through the front wall; `half` how far to a side people may stand.
  // `window` is the open window the camera flies in by and `doors` where one walks out to the left and to the right, both from the spot.
  const rooms=(house,pre,of)=>{for(const view of roomViews){const [x,z]=localPoint(house,view.x,view.z);out.push({key:pre+view.room,label:view.label+of,room:view.room,houseId:house.id,turn:house.turn??0,x,z,y:.2,front:view.front,half:view.half,window:view.window,doors:view.doors});}};
  for(const house of world.items.filter(i=>i.rooms&&i.id)){
    rooms(house,house.id+'-',`, ${house.address??house.label??house.id}`);
    const [x,z]=localPoint(house,1.45,roomSize(house).d/2+.9);
    outside(house.id+'-exterior',`Front of ${house.address??house.label??house.id}`,x,z,house.turn??0);
  }
  if(hasRooms(home))rooms(home,'','');
  if(home){const {d}=roomSize(home),[px,pz]=localPoint(home,.3,d/2+.9),[sx,sz]=localPoint(home,.8,4.2);outside('porch','Front of the house',px,pz,home.turn??0);outside('street','Street',sx,sz,home.turn??0);}else outside('street','Street',0,0);
  const old=world.items.find(i=>i.story&&i.old);
  if(old&&old!==home){rooms(old,'old-',', old house');const [x,z]=localPoint(old,1.45,roomSize(old).d/2+.9);outside('old-porch','Front of the old house',x,z,old.turn??0);}
  world.items.filter(i=>hasRooms(i)&&i!==home&&i!==old).forEach((house,index)=>{
    const name=house.label??house.address??`House ${index+1}`,prefix=`house-${index+1}-`;
    rooms(house,prefix,`, ${name}`);const [x,z]=localPoint(house,1.45,roomSize(house).d/2+.9);outside(prefix+'porch',`Front of ${name}`,x,z,house.turn??0);
  });
  for(const [key,label,kind,dz] of [['plaza','Plaza','gazebo',7],['church','Church','church',10],['market','Market','market',6],['health','Health center','clinic',4],['school','School','school',3],['terminal','Terminal','terminal',4],['cemetery','Cemetery','cemetery',9],['river','River','bridge',0],['province','Province','hut',4],['farm','Farm','barn',5],['rice','Rice fields','farmer',4],['lookout','Lookout','lookout',12]]){
    const at=world.items.find(i=>i.type==='civic'&&i.kind===kind);if(at)outside(key,label,at.x,at.z+dz);
  }
  world.items.forEach((it,index)=>{
    if(it.type==='stall'||it.type==='civic'&&it.kind==='busstop'){
      const [x,z]=localPoint(it,0,2.2),[a,b]=map.nearest(x,z)??[x,z];
      out.push({key:'outdoor-'+index,label:(it.type==='stall'?'Market stall':'Bus stop')+' '+(index+1),x:a,z:b,y:map.height(a,b),turn:it.turn??0,outdoorIndex:index});
    }
  });
  for(const p of world.items.filter(i=>i.type==='place'))if(!out.some(o=>o.key==='at:'+p.name))outside('at:'+p.name,p.name,p.x,p.z+(p.d??6)/2+2);
  made.set(world,out);return out;
}
export function homeSpot(scene,households,places){
  const home=scene.home,house=home&&households?.find(h=>h.name===home.family);
  const key=house?.houseId&&house.houseId+'-'+home.room;
  return key&&places.some(p=>p.key===key)?key:null;
}
const civic=[
  ['health',/\b(hospital|clinic|health cent(?:er|re)|ospital|klinika)\b/],['market',/\b(market|palengke|sari[- ]?sari)\b/],
  ['school',/\b(school|classroom|paaralan)\b/],['church',/\b(church|chapel|simbahan)\b/],
  ['plaza',/\b(plaza|park)\b/],['terminal',/\b(terminal|bus stop|station)\b/],
  ['cemetery',/\b(cemetery|grave|sementeryo)\b/],['river',/\b(river|bridge|ilog|tulay)\b/],
  ['rice',/\b(rice field|paddy|palayan)\b/],['farm',/\b(farm|barn|bukid)\b/],['lookout',/\b(hill|mountain|lookout|bundok)\b/],
];
const domestic=[
  ['porch',/\b(outside|exterior|labas|porch|yard|doorstep|balkonahe)\b/],
  ['kitchen',/\b(kitchen|dining|kusina|hapag)\b/],['bedroom',/\b(bed ?room|kwarto|silid)\b/],
  ['living',/\b(living room|sala|house|home|bahay)\b/],
];
/** Unmatched settings keep their own drawn reference, especially interiors the town cannot stage. */
export function spotFor(text,places){
  const said=String(text??'').toLowerCase().trim();
  const exact=places.find(p=>p.key.toLowerCase()===said||p.label.toLowerCase()===said);
  if(exact)return exact.key;
  const has=key=>places.some(p=>p.key===key)?key:null;
  const interior=/\b(interior|inside|room|classroom|ward|hallway|loob|silid)\b/.test(said);
  const named=places.filter(p=>p.key.startsWith('at:')&&said.includes(p.label.toLowerCase())).sort((a,b)=>b.label.length-a.label.length)[0];
  if(named)return interior?null:named.key;
  const publicPlace=civic.find(([,words])=>words.test(said));
  if(publicPlace)return interior?null:has(publicPlace[0]);
  if(/\b(street|road|village|town|kalsada|barangay)\b/.test(said))return has('street');
  if(/\b(province|probinsya)\b/.test(said))return has('province');
  const room=domestic.find(([,words])=>words.test(said));
  if(!room)return null;
  if(room[0]==='porch'&&!/^(outside|exterior|labas|porch|yard|doorstep|balkonahe)$|\b(house|home|bahay|porch|yard|doorstep|balkonahe)\b/.test(said))return null;
  const prefix=/\b(old|lumang)\b/.test(said)&&places.some(p=>p.key.startsWith('old-'))?'old-':'';
  return has(prefix+room[0]);
}

/** The environments that need no drawing: every scene set in one of them is played in the town. Ids as References names them. */
export function coveredByTown(draft,config,places){
  const out=new Set();
  for(const e of draft?.environments??[]){
    if(!e.identity)continue;
    const scenes=(draft.scenes??[]).filter(s=>s.environment===e.name),at=s=>config.townSpots?.[s.production?.id]??spotFor(e.name,places);
    if(scenes.length?scenes.every(s=>places.some(p=>p.key===at(s))):spotFor(e.name,places))out.add('place-'+e.identity.id);
  }
  return out;
}

const RIDDEN=/tricycle|trike|jeep|motor|bike|bicycle/i,SEATED=/seated|sits|sitting|rides|riding|nakaupo|sumakay/i,DRIVING=/driver|drives|driving|nagmamaneho|nagmaneho|nagda-drive/i;
const DRIP=/faucet|gripo|sink|lababo|leak|tumutulo|tubo/i;
/**
 * Where in the story's town a shot is played, and what the camera and the doors do in it: nothing when the town has no such
 * place. `shots` are the story's in order, `sceneOf` their scenes, `cast` the people's ids and names.
 */
export function townShot(shots,i,sceneOf,town,cast=[],models=[]){
  const placeOf=q=>{
    const shot=shots[q],scene=shot?.stage&&sceneOf.get(shot.id);if(!scene)return null;
    const chosen=town.spots?.[scene.production?.id]??homeSpot(scene,town.households,town.places);
    const key=chosen??spotFor(scene.environment,town.places)??(scene.environment?null:spotFor(shot.stage.environment,town.places));
    return town.places.find(p=>p.key===key)??null;
  };
  const at=placeOf(i);if(!at)return null;
  const shot=shots[i],{actors=[],actions=[],objects=[]}=shot.stage,scene=sceneOf.get(shot.id),before=placeOf(i-1),enter=before?.key!==at.key;
  // Whoever is placed at the edge of a room they were not in comes in by its door.
  const arrive=enter&&before&&at.half?actors.filter(a=>a.x>=2.5&&!actions.some(q=>q.subject===a.id&&q.kind==='walk')).map(a=>a.id):[];
  const tap=actions.find(q=>q.kind==='fix'&&q.at==='tap'),mender=at.room==='kitchen'&&(tap??(DRIP.test(JSON.stringify([shot.title,shot.fields,scene.title,scene.beat,scene.narration]))&&actions.find(q=>q.kind==='fix')))?.subject;
  // Somebody the shot's words seat in its vehicle rides it, though the flat plan left them off.
  const words=JSON.stringify(shot.fields??{})+' '+(shot.title??''),mount=objects.find(o=>!o.riders?.length&&RIDDEN.test(models.find(m=>m.id===o.model)?.name??''));
  const link='(?:[ ,]+(?:(?:is|was|seen|shown|the|ay|na)\\s+){0,4})';
  const says=(person,verb)=>person.id&&person.name&&new RegExp('(?:^|[^\\p{L}\\p{N}])'+RegExp.escape(person.name)+link+'(?:'+verb.source+')(?![\\p{L}\\p{N}])','iu').test(words);
  const driver=mount&&cast.find(p=>says(p,DRIVING));
  const rider=driver??(mount&&cast.find(p=>says(p,SEATED)));
  return {at,...(enter?{enter:true}:{}),...(arrive.length?{arrive}:{}),...(mender?{sink:mender}:{}),...(rider?{ride:{actor:rider.id,object:mount.id,...(driver?{driver:true}:{})}}:{})};
}
