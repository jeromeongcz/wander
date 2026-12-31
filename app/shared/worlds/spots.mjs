/** The places in a story's town where a scene can be played, and which of them a scene's own setting means. */
import {walkMap} from './walk.mjs';

const made=new WeakMap();
export function placesIn(world){
  if(made.has(world))return made.get(world);
  const map=walkMap(world),home=world.items.find(i=>i.story)??world.items.find(i=>i.inside)??world.items.find(i=>i.type==='house'),out=[];
  /** Open ground near a spot, for people to stand on. */
  const outside=(key,label,x,z)=>{const [a,b]=map.nearest(x,z)??[x,z];out.push({key,label,x:a,z:b,y:map.height(a,b)});};
  // `front` is how far the camera may step back before it is through the front wall; `half` how far to a side people may stand.
  // `window` is the open window the camera flies in by and `doors` where one walks out to the left and to the right, both from the spot.
  const rooms=(house,pre,of)=>{
    const room=(key,label,dx,dz,front,half,window,doors)=>out.push({key:pre+key,label:label+of,x:house.x+dx,z:house.z+dz,y:.2,front,half,window,doors});
    room('kitchen','Kitchen',-.2,-.45,2.4,2.2,[-.7,1.85],[[-2.5,1.85],[1.65,2.5]]);
    room('living','Living room',-4.45,.7,1.25,1.4,[-.72,1.83],[[-1.75,.7],[.85,1.45]]);
    room('bedroom','Bedroom',-7.85,.95,1,1.2,[0,1.83],[null,[1.65,.45]]);
  };
  if(home?.story)rooms(home,'','');
  if(home){outside('porch','Front of the house',home.x+.3,home.z+(home.d??3.4)/2+.9);outside('street','Street',home.x+.8,home.z+4.2);}else outside('street','Street',0,0);
  const old=world.items.find(i=>i.story&&i.old);
  if(old){rooms(old,'old-',', old house');outside('old-porch','Front of the old house',old.x+1.45,old.z+(old.d??4.4)/2+.9);}
  for(const [key,label,kind,dz] of [['plaza','Plaza','gazebo',7],['church','Church','church',10],['market','Market','market',6],['school','School','school',3],['terminal','Terminal','terminal',4],['cemetery','Cemetery','cemetery',9],['river','River','bridge',0],['province','Province','hut',4],['farm','Farm','barn',5],['rice','Rice fields','farmer',4],['lookout','Lookout','lookout',12]]){
    const at=world.items.find(i=>i.type==='civic'&&i.kind===kind);if(at)outside(key,label,at.x,at.z+dz);
  }
  for(const p of world.items.filter(i=>i.type==='place'))if(!out.some(o=>o.key==='at:'+p.name))outside('at:'+p.name,p.name,p.x,p.z+(p.d??6)/2+2);
  made.set(world,out);return out;
}
const WORDS=[['porch',/outside|exterior|labas|knock|door ?step|at the door|katok|pinto/],['kitchen',/kitchen|dining|kusina|hapag/],['bedroom',/bed ?room|kwarto|silid/],['living',/living|sala\b/],['porch',/porch|yard|gate|doorstep|front of (the )?(house|home)|balkonahe/],['market',/market|palengke|stall|sari-?sari/],['school',/school|classroom|paaralan/],['church',/church|chapel|simbahan/],['plaza',/plaza|park\b/],['terminal',/terminal|bus stop|station/],['cemetery',/cemetery|grave|sementeryo/],['river',/river|bridge|ilog|tulay/],['rice',/rice|paddy|palayan|field/],['farm',/farm|barn|bukid/],['lookout',/hill|mountain|lookout|bundok/],['street',/street|road|village|town|kalsada|barangay|neighbou?r/],['living',/house|home|room|bahay/]];
/** The place a scene's setting means, or null when the town has nowhere like it: that scene then keeps its own drawn setting. */
export function spotFor(text,places){
  const said=String(text??'').toLowerCase(),pre=/\bold\b|lumang/.test(said)&&places.some(p=>p.key.startsWith('old-'))?'old-':'';
  for(const [key,words] of WORDS)if(words.test(said)){const found=['kitchen','living','bedroom','porch'].includes(key)?pre+key:key;return places.some(p=>p.key===found)?found:null;}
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

const RIDDEN=/tricycle|trike|jeep|motor|bike|bicycle/i,SEATED=/seated|sits|sitting|driver|drives|driving|rides|riding|nakaupo|nagmamaneho|sumakay/i;
const DRIP=/faucet|gripo|sink|lababo|leak|tumutulo|tubo/i;
/**
 * Where in the story's town a shot is played, and what the camera and the doors do in it: nothing when the town has no such
 * place. `shots` are the story's in order, `sceneOf` their scenes, `cast` the people's ids and names.
 */
export function townShot(shots,i,sceneOf,town,cast=[],models=[]){
  const placeOf=q=>{
    const shot=shots[q],scene=shot?.stage&&sceneOf.get(shot.id);if(!scene)return null;
    const chosen=town.spots?.[scene.production?.id];
    let key=chosen??spotFor(scene.environment,town.places)??(scene.environment?null:spotFor(shot.stage.environment,town.places));
    // A knock is heard at a door, wherever the rest of its scene is.
    if(!chosen&&key&&/knock|katok/i.test(shot.title??'')){const next=shots.slice(q+1).map(p=>sceneOf.get(p.id)).find(p=>p!==scene);if(next)key=spotFor(String(next.environment??'').replace(/(kitchen|kusina|sala|living|bedroom|room)/gi,'')+' outside',town.places)??key;}
    return town.places.find(p=>p.key===key)??null;
  };
  const at=placeOf(i);if(!at)return null;
  const shot=shots[i],{actors=[],actions=[],objects=[]}=shot.stage,scene=sceneOf.get(shot.id),before=placeOf(i-1),enter=before?.key!==at.key;
  // Whoever is placed at the edge of a room they were not in comes in by its door.
  const arrive=enter&&before&&at.half?actors.filter(a=>a.x>=2.5&&!actions.some(q=>q.subject===a.id&&q.kind==='walk')).map(a=>a.id):[];
  const tap=actions.find(q=>q.kind==='fix'&&q.at==='tap'),mender=at.key.includes('kitchen')&&(tap??(DRIP.test(JSON.stringify([shot.title,shot.fields,scene.title,scene.beat,scene.narration]))&&actions.find(q=>q.kind==='fix')))?.subject;
  // Somebody the shot's words seat in its vehicle rides it, though the flat plan left them off.
  const words=JSON.stringify(shot.fields??{})+' '+(shot.title??''),mount=objects.find(o=>!o.riders?.length&&RIDDEN.test(models.find(m=>m.id===o.model)?.name??''));
  const rider=mount&&cast.find(c=>c.name&&new RegExp('\\b'+c.name+'\\b[^.;"]{0,60}('+SEATED.source+')','i').test(words));
  return {at,...(enter?{enter:true}:{}),...(arrive.length?{arrive}:{}),...(mender?{sink:mender}:{}),...(rider?{ride:{actor:rider.id,object:mount.id}}:{})};
}
