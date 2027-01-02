/** One moment of a shot as flat shapes plus the view. Pure: same inputs, same drawing. */
import {directedFocus} from './cinematic-direction.mjs';
import {stepOf,actorPose,ease,mix} from './motion.mjs';
import {withCarried} from './carried.mjs';
import {dressPlace,boxOf,placeKind,shellOf} from './dressing.mjs';
import {designKey} from './designs.mjs';
import {phoneSide,onePhone,callerOf,isPhone,onVideo,onScreen} from './phone-sides.mjs';
import {onSeat,seatUnder,lowSeat,liftOnto,spaced,setDown,surfaceOf,dine,withoutTable,frontTable,diningTop,atFrontTable,layTable,isWorn} from './placement.mjs';
import {resolveProps} from './props.mjs';
import {naturalMoves,stepsToThings,typesOf} from './natural.mjs';
import {findOpening,lidAt,lidShape,Lid,Grip} from './opening.mjs';
import {cameraPose,framing} from './camera.mjs';
import {artTreatment,isBook,paintedStyles} from './treatment.mjs';
import {jsx,resolve,ArtworkTreatmentContext,Oval,Poly,Path,Rect,Capsule} from './art/runtime.mjs';
import * as Bold from './art/bold-art.mjs';
import {Props} from './art/models.mjs';
import {GeneratedPerson,PlainStage} from './art/person.mjs';
import {StorytimePerson,timeBody,timeFrame} from './art/storytime.mjs';
import {CinematicPerson,cinemaBody} from './art/cinematic.mjs';
import {BABY,CinemaPerson,StorybookPerson,bookBody,graspOf,cinematicLook,storybookLook} from './art/storybook.mjs';
import {cinema3d,cinemaView} from './cinema-look.mjs';
import {StoryRoom,StoryTable} from './art/story-room.mjs';
import {BarangayRoom,BarangayStreet,SeasideHouse} from './art/cinematic-homes.mjs';
import {homesDrawn} from './art/cinematic-rooms.mjs';
import {BarangayCourt,BeachShore,CityStreet,MarketStreet,RiceField,TownPlaza} from './art/cinematic-outdoors.mjs';
import {publicPlaces} from './art/cinematic-public.mjs';
import {readyPlaceOf,withReadyPlace} from './ready-places.mjs';
import {PlaceTable} from './art/place-tables.mjs';
import {tableKind,smallTables,tiled} from './tables.mjs';
import {CinemaRoom,CinemaTable,CinemaChair,CinemaStreet,CinemaForest,CinemaAir,finishPlace} from './art/cinematic-places.mjs';
import {storyLook,wornIn} from './hints.mjs';
import {firstReady,readyLooks} from './ready-looks.mjs';
import {printsOf} from './art/prints.mjs';
import {objectPose,objectBounds,objectElements,parked,saddle,seatPoint,sideOf,reach} from './objects.mjs';
import {Mood} from './mood.mjs';
import {Bed,OwnBlanket,BED,withoutBed} from './bed.mjs';
import {interact} from './interactions.mjs';
import {perform,linesOf} from './acting.mjs';
import {handle,handKinds,handOf} from './hands.mjs';
import {ambientNodes,decor} from './ambient.mjs';
import {daylight,nightSky} from './daylight.mjs';
import {comicElements} from './comic.mjs';
import {viewOf} from './views.mjs';
import {countedThings} from './counted.mjs';
import {buildMatched} from './matched.mjs';
import {crowdElements} from './crowd.mjs';
import {strangerElements} from './strangers.mjs';
import {gripOf} from './grips.mjs';
import {rigPose,liftOf,turned,worldPoint,standard} from './rig.mjs';

export const styles=['Cinematic Cartoon','Storytime Stickman','Storybook Cartoon 3D',cinema3d];
export {cinema3d};
export const storytime='Storytime Stickman',cinematic='Cinematic Cartoon',storybook='Storybook Cartoon 3D';
export const isPainted=style=>paintedStyles.includes(style);
// In the order of `readyPlaces`.
const homes=[BarangayRoom,BarangayStreet,SeasideHouse,CinemaRoom,CinemaStreet,...homesDrawn,RiceField,BeachShore,CityStreet,MarketStreet,TownPlaza,BarangayCourt,CinemaForest,...publicPlaces];
/** Where the camera finds a face: that of a baby or a toddler is a good deal lower than the size of the drawing says. */
const faceOf=(cast,look)=>look.baby||look.toddler?{...cast.frame,head:cast.body(look).head-.15}:cast.frame;
/** Rooms and furniture of the painted styles, and the outdoors where a style has its own. `finish` completes a place the story designed. */
const places={[storytime]:{Room:StoryRoom,Table:StoryTable},[cinematic]:{Room:BarangayRoom,Table:CinemaTable,Seat:CinemaChair,village:BarangayStreet,forest:CinemaForest,school:props=>CinemaRoom({...props,school:true}),Air:CinemaAir,finish:(stage,home,tiles)=>(shapes,parts)=>finishPlace(shapes,{...parts,time:stage.time,effect:stage.effect,home,tiles})}};
places['Bold Line Cartoon Stickman']=places[storytime];
places[storybook]=places[cinema3d]=places[cinematic];
/** The styles whose people are drawn from what the story says about them. */
const casts={[storytime]:{Person:StorytimePerson,body:()=>timeBody,frame:timeFrame,head:1,mark:1},[cinematic]:{Person:CinematicPerson,body:cinemaBody,frame:timeFrame,head:1,mark:1,size:.75},// Their heads sit higher, a child's with its big hair most of all.
  [storybook]:{Person:props=>jsx(StorybookPerson,{...props,look:storybookLook(props.look)}),body:look=>bookBody(storybookLook(look)),grasp:(pose,look)=>graspOf(pose,storybookLook(look)),frame:{...timeFrame,head:3.3},head:1,mark:1,size:.62,child:()=>.75}};
// The same rig and movements, with people and a finish of its own.
casts['Bold Line Cartoon Stickman']=casts[storytime];
casts[cinema3d]={...casts[storybook],child:look=>look.baby?BABY:look.toddler?.6:.75,Person:CinemaPerson,body:look=>bookBody(cinematicLook(look)),grasp:(pose,look)=>graspOf(pose,cinematicLook(look))};
export const drawsPeople=style=>!!casts[style];
// shortcut: any other style name is drawn with the plain figure of art/bold-art.mjs. No project can choose it; animals, Storytime's outdoor places and many tests share it. Take the plain people out when those tests use a real style.
/** How such a person looks: what the story says, a ready-made hairstyle if one was picked, and the colours of an AI design if there is one. */
function storyPerson(designs,id,design){
  const place=Math.max(0,designs.cast?.indexOf(id)??0),look={...(designs.people?.[id]??storyLook({name:id},place))},pick=designs.looks?.[id];
  // A design can put somebody in other clothes than the story did. One without the mark is older and stays as it was approved.
  if(design?.print){
    const worn=wornIn(design.description,look.fem);
    // Out of the dress of the story, with nothing said about what is worn below the new top.
    if(worn.top&&!worn.lower&&look.lower==='dress')worn.lower=look.fem?'skirt':'trousers';
    Object.assign(look,worn);
  }
  // Hair of the storybook drawings that came with the story goes when other hair is chosen.
  if(Number.isInteger(pick)&&pick!==5)delete look.book;
  if(pick>=firstReady){
    Object.assign(look,readyLooks[pick-firstReady]?.look);
    // A man's look given to somebody in a dress or a skirt changes that too; the colours stay.
    if(!look.fem&&['dress','skirt'].includes(look.lower))Object.assign(look,{lower:'trousers',top:look.top==='dress'?'tee':look.top});
  }
  else if(Number.isInteger(pick))Object.assign(look,[{cut:look.fem?'bob':'messy'},{cut:'long'},{cut:'bun'},{cut:'ponytail'},{cut:'cap'},{glasses:true}][pick]);
  // Silver and white hair of the sheets comes in its own colour.
  const hair=readyLooks[designs.hairs?.[id]-firstReady];
  if(hair)Object.assign(look,{cut:hair.look.cut,book:hair.look.book},!hair.sheet?.endsWith('characters')&&hair.look.hair?{hair:hair.look.hair}:{});
  // A design may start with the bare neck; the top is the first shape that is not skin.
  const top=design?.torso.find(shape=>shape.color!==design.skin);
  const print=design?printsOf(design,top):[];
  if(print.length)Object.assign(look,{print,pattern:undefined});
  if(design)Object.assign(look,{skin:design.skin,shoe:design.footColor},top?{topColor:top.color}:{},(design.hairBack[0]??design.hairFront[0])?{hair:(design.hairBack[0]??design.hairFront[0]).color}:{});
  if(designs.heads?.[id])look.head=designs.heads[id];
  return look;
}
const settings={village:Bold.Village,room:Bold.Room,forest:Bold.Forest,school:Bold.School,stage:PlainStage};
const hats=['cap','strawhat','beanie'];
// Where each body type carries its head, and its height above the ground.
const heads={quadruped:[1.05,1.75],bird:[.45,1.4],fish:[.8,1.6],legless:[1.3,.5]};
// The nearer character in an over-the-shoulder shot: the back of a head and a shoulder at the frame's edge.
function Shoulder({view,w,h,side,color}){
  const height=h/view.zoom,x=view.x+side*w/view.zoom*.36,y=view.y-height*.12,r=height*.2,ink='#1a1723';
  return [jsx(Poly,{points:[[x-r*1.9,y-height],[x+r*1.9,y-height],[x+r*1.5,y-r*1.15],[x-r*1.5,y-r*1.15]],c:color,z:3}),
    jsx(Oval,{x,y,rx:r*1.08,ry:r,c:ink,z:3.01}),jsx(Oval,{x,y:y+r*.04,rx:r*.98,ry:r*.9,c:'#292332',z:3.02})];
}
// A stool under a sitting person, so the pose never looks like floating.
function Table({lo,hi,top,cloth}){
 const wood='#a5713f',ink='#1a1723',x=(lo+hi)/2,w=hi-lo;
 return [cloth&&[jsx(Rect,{x,y:top-.42,w:w+.1,h:.5,c:ink,z:1.547}),jsx(Rect,{x,y:top-.4,w,h:.42,c:'#c8564b',z:1.548}),
    Array.from({length:Math.floor(w/.55)},(_,i)=>jsx(Rect,{key:i,x:lo+.35+i*.55,y:top-.4,w:.2,h:.42,c:'#e9b9a0',z:1.5485}))],
  jsx(Rect,{x,y:top-.1,w:w+.1,h:.24,c:ink,z:1.55}),jsx(Rect,{x,y:top-.09,w,h:.14,c:wood,z:1.551}),
  [lo+.2,hi-.2].map(leg=>jsx(Rect,{key:leg,x:leg,y:(top-.2)/2,w:.16,h:top-.2,c:ink,z:1.549}))];
}
function Seat({x,y,size}){
 const wood='#8a6a4b',ink='#3a3038';
 return [jsx(Rect,{x,y:y+.86*size,w:.96*size,h:.2*size,c:ink,z:.66}),jsx(Rect,{x,y:y+.86*size,w:.86*size,h:.11*size,c:wood,z:.661}),
  [-.32,.32].map(leg=>jsx(Rect,{key:leg,x:x+leg*size,y:y+.4*size,w:.11*size,h:.8*size,c:ink,z:.659}))];
}
/** Under somebody who lies down indoors. The blanket belongs to the body, so it turns with it. */
const wearsOn=name=>/helmet|\bhats?\b|\bcaps?\b|crown|hood|salakot|sombrero|korona|wig/i.test(name)?'head':/glasses|goggles|\bmask|salamin/i.test(name)?'face':'body';
const boxAll=model=>{const b=model.shapes.map(boxOf);return [0,1,2,3].map(i=>Math[i<2?'min':'max'](...b.map(x=>x[i])));};
// A picture is redrawn when its design changes, not only when its id does.
const modelKeys=new WeakMap();
const modelKey=model=>{if(!model)return '';if(!modelKeys.has(model))modelKeys.set(model,designKey(model));return modelKeys.get(model)};
const treated=(value,...children)=>jsx(ArtworkTreatmentContext.Provider,{value},...children);

/** A flat shape with small round corners, `w` by `h` around [x,y]. */
const slab=(x,y,w,h,r,c,z)=>jsx(Path,{c,z,cmd:[['M',x-w/2+r,y-h/2],['L',x+w/2-r,y-h/2],['Q',x+w/2,y-h/2,x+w/2,y-h/2+r],['L',x+w/2,y+h/2-r],['Q',x+w/2,y+h/2,x+w/2-r,y+h/2],['L',x-w/2+r,y+h/2],['Q',x-w/2,y+h/2,x-w/2,y+h/2-r],['L',x-w/2,y-h/2+r],['Q',x-w/2,y-h/2,x-w/2+r,y-h/2],['Z']]});
/** The back of a phone at somebody's ear, over it, with the lower end toward the mouth: a flat smartphone with its cameras. */
function handset(pose,z){
  const {left,right}=rigPose(pose),{side,color}=pose.call,[x,y]=(side<0?left:right).hand,s=pose.actor.scale,lens=(u,v)=>[jsx(Oval,{x:u,y:v,rx:.05,c:'#7d8897',z:5e-3}),jsx(Oval,{x:u,y:v,rx:.034,c:'#0d1118',z:6e-3})];
  return jsx('group',{position:[pose.x+(x-side*(pose.body?.ear?.2:0))*s,y*s,z],rotation:[0,0,-side*.1],scale:(pose.body?.phone??.64)*s},
    // A phone with a back of its own is that same phone at the ear.
    pose.call.back?jsx(Props,{models:[{id:'ear',shapes:pose.call.back}],props:[{model:'ear',x:0,y:-.405,scale:1.07/4.4}]}):[
    slab(0,.13,.55,1.07,.11,'#1a1723',0),slab(0,.13,.44,.96,.07,'#aab2bd',1e-3),slab(0,.13,.4,.92,.055,color,2e-3),
    jsx(Poly,{points:[[.02,.59],[.12,.59],[-.12,-.33],[-.19,-.33],[-.19,-.2]],c:'#ffffff',opacity:.16,z:3e-3}),
    slab(-.07,.44,.19,.25,.05,'#28303c',4e-3),lens(-.07,.505),lens(-.07,.38),jsx(Oval,{x:.075,y:.5,rx:.022,c:'#f3e7b8',z:5e-3})]);
}
/** The people of a video call, put into the picture of the phone: a selfie, so the face fills it, and their lips move when they speak in this shot. */
function withPeople(model,prop,stage,designs,style,t,seconds,cues){
  if(!model)return model;
  const portrait=designs.portraits?.[model.id];
  if(portrait){
    const [x1,y1,x2,y2]=boxAll(model),w=x2-x1,h=y2-y1;
    if(w<=0||h<=0)return model;
    const left=x1+w*.12,right=x2-w*.12,bottom=y1+h*.15,top=y2-h*.12;
    const bg={type:'rect',color:'#a5b8c5',points:[left,bottom,right,top],width:.02,glow:false};
    const people=portrait.flatMap((id,i)=>{
      const alone={environment:'stage',effect:'none',camera:'static',actors:[{id,x:0,y:0,face:1,scale:1,toward:true}],actions:[],props:[],objects:[],comic:[]};
      const [face]=buildStage(alone,designs,style,0,seconds,cues,100,100,true,'faces').faces,[figure]=buildStage(alone,designs,style,0,seconds,cues,100,100,true).figures;
      if(!face||!figure)return [];
      const h=({[storytime]:3.05,[cinematic]:2.2}[style]??1.65)*face.size,slot=(right-left)/portrait.length;
      return [{type:'rect',color:bg.color,points:[left+i*slot,bottom,left+(i+1)*slot,top],width:.02,glow:false,person:'them',
        shown:{nodes:figure.nodes(),view:{x:face.x-face.at,y:face.y-.1*h,h,turn:0}}}];
    });
    // Cover any generic figures in the original design with the selected cast's portraits.
    return {...model,shapes:[...model.shapes.filter(s=>!s.person),bg,...people]};
  }
  if(!model.shapes.some(s=>s.person))return model;
  const who=onVideo(prop,stage.actors,designs.cast,stage.actions);
  return {...model,shapes:model.shapes.map(s=>{
    const id=who[s.person];if(!id)return s;
    const alone={environment:'stage',effect:'none',camera:'static',actors:[{color:'#d5a64e',...stage.actors?.find(a=>a.id===id),id,x:0,y:0,face:1,scale:1,view:undefined,depth:undefined,toward:true}],actions:prop.greets?[{subject:id,kind:'smile',start:0,duration:seconds}]:(stage.actions??[]).filter(a=>a.subject===id&&onScreen.includes(a.kind)),props:[],objects:[],comic:[]},own={...designs,strangers:undefined};
    const [face]=buildStage(alone,own,style,t,seconds,cues,100,100,true,'faces').faces,[figure]=buildStage(alone,own,style,t,seconds,cues,100,100,true).figures;
    // How much of somebody a selfie shows, by the size of the heads of the style.
    const h=face&&({[storytime]:3.05,[cinematic]:2.2}[style]??1.65)*face.size;
    return face&&figure?{...s,shown:{nodes:figure.nodes(),view:{x:face.x-face.at+(s.person==='them'?.06*h:0),y:face.y-.1*h,h,turn:s.person==='them'?.07:-.03}}}:s;
  })};
}
/** `cues` are the shot's spoken lines; leave them out while they are not known, and planned talk actions move the lips instead.
 * With `figures` true it returns only the characters, each alone at x=0, for the 3D world to stand up as cut-outs; otherwise the whole scene.
 * `match` is the same for a shot drawn from its reference view, in the light of the flat picture. */
export function buildStage(stage,designs,style,t,seconds,cues,w,h,figures=false,checking=false){
  if(!figures&&viewOf(stage,designs)){
    ({stage,designs}=withCarried(stage,designs,cues,style===cinema3d));
    const kind=isPainted(style)?placeKind(stage,designs.models):null;
    return buildMatched(stage,designs,style,t,seconds,cues,w,h,checking,buildStage,artTreatment(style,'environment'),kind==='lit');
  }
  designs={...designs,models:designs.models?.map(lowSeat)};
  if(stage.actions?.some(a=>a.kind==='lie'))designs.models=designs.models?.map(m=>m.id===stage.place?withoutBed(m):m);
  const ready=readyPlaceOf(stage.place,designs,stage.homeView);stage=spaced(withReadyPlace(stage,designs));
  const home=places[style],Own=homes[ready]??home?.[stage.environment];
  const cast=casts[style],painted=isPainted(style),looks=new Map(),lookOf=id=>{if(!looks.has(id)){const design=designs.characters?.find(c=>c.id===id);looks.set(id,cast&&(design?.type??'human')==='human'?storyPerson(designs,id,design):null);}return looks.get(id);};
  let actions=naturalMoves(stage,typesOf(designs),seconds);
  const objects=(stage.objects??[]).flatMap(asked=>{const design=designs.models?.find(m=>m.id===asked.model),model=design&&sideOf(design,asked),/* What is seen from the front or the back is never mirrored. */object=design?.sides?.[asked.view]?{...asked,face:1}:asked;return model?[{object,model:withPeople(model,{model:asked.model,greets:true},stage,designs,style,t,seconds,cues),pose:objectPose(object,model,actions,t)}]:[]});
  const seated=new Map(objects.flatMap(({object,model,pose})=>(object.riders??[]).map(r=>[r.actor,seatPoint(object,model,pose,r.seat)])));
  const rides=new Map(objects.flatMap(({object,model})=>(object.riders??[]).map(r=>[r.actor,at=>seatPoint(object,model,objectPose(object,model,actions,at),r.seat)])));
  const actors=(stage.actors??[]).map((actor,i)=>({seed:i+1,...actor,// A child stays a child, also where the plan or a look chosen by hand would make it as tall as a grown-up.
    ...(cast?.child&&lookOf(actor.id)?.child?{scale:(actor.scale??1)*cast.child(lookOf(actor.id))*(stage.worldPeople&&!lookOf(actor.id).baby&&!lookOf(actor.id).toddler?1.15:1)}:{}),bed:actions.some(a=>a.subject===actor.id&&a.kind==='lie')&&(stage.environment==='room'||placeKind(stage,designs.models)==='home'),look:(designs.looks?.[actor.id]>=0?designs.looks[actor.id]%firstReady:undefined)??(designs.hints?.[actor.id]?{...designs.hints[actor.id],place:designs.cast?.indexOf(actor.id)??-1}:designs.cast?.indexOf(actor.id)??-1),riding:seated.has(actor.id),...(seated.has(actor.id)?{seatAt:rides.get(actor.id)}:{}),head:heads[designs.characters?.find(c=>c.id===actor.id)?.type],...(lookOf(actor.id)?{frame:faceOf(cast,lookOf(actor.id))}:{})}));
  // How everybody here is built, for whoever works out where their hands can get to.
  if(checking==='bodies')return new Map(actors.map(a=>{const look=lookOf(a.id);return [a.id,{scale:a.scale??1,body:look?cast.body(look):standard,child:!!look?.child}];}));
  // Who is on a call: the phone is in the hand on the side of the ear that shows, and that ear is at the back of a turned head.
  const calls=new Map((stage.props??[]).flatMap((p,i)=>{const who=callerOf(p,actions),a=who&&isPhone(designs.models?.find(m=>m.id===p.model))&&actors.find(a=>a.id===who);return a&&!a.head?[[who,{object:p.instance??p.model,at:i,side:a.face<0?1:-1}]]:[];}));
  const scene={duration:seconds,actors,actions,cues:cues??[],heard:!!cues,objects:objects.map(({object,model})=>({id:object.id,...objectBounds(object,model,actions)})),camera:stage.camera,shot:stage.shot,sized:stage.sized,focus:directedFocus(stage),intent:stage.intent,readers:(stage.props??[]).map(p=>p.reader).filter(Boolean),refocus:stage.refocus,book:isBook(style),environment:stage.environment,effect:stage.effect,auto:stage.auto!==false,drift:painted&&stage.auto!==false,
    holding:(stage.props??[]).map(p=>p.holder).filter(id=>id&&!(calls.get(id)?.side<0))};
  scene.lines=linesOf({...scene,cues});
  let things=countedThings(resolveProps((stage.props??[]).map(p=>({...p,asked:p.instance??p.model,...(actors.length?{}:{alone:true})})),designs.models?.map(parked)));
  // A phone seen from behind, or with a dark screen, is a design of its own from here on. So is the one phone somebody holds out of several.
  for(const [i,p] of things.props.entries()){
    const model=things.models.find(m=>m.id===p.model),who=p.holder??actions.find(a=>a.kind==='pickup'&&a.object===p.asked)?.subject,seen=withPeople(phoneSide(who?onePhone(model,designs.cast?.indexOf(who)):model,p.side),{...p,model:p.asked},stage,designs,style,t,seconds,cues);if(seen===model)continue;
    if(!things.models.includes(seen))things.models=[...things.models,seen];things.props=things.props.map((q,j)=>j===i?{...q,model:seen.id}:q);
  }
  // Nobody takes up what is already in their hands: it lies there first.
  const taken=new Map();for(const a of actions.filter(a=>['pickup','putdown','give'].includes(a.kind)&&a.object).sort((a,b)=>a.start-b.start))if(!taken.has(a.object))taken.set(a.object,a);
  // Whoever is the first to give something away has it from the start.
  things.props=things.props.map(p=>!p.holder&&taken.get(p.asked)?.kind==='give'?{...p,holder:taken.get(p.asked).subject}:p);
  const takes=p=>!!p.holder&&taken.get(p.asked)?.kind==='pickup'&&taken.get(p.asked).subject===p.holder,moved=new Set(actions.filter(a=>['pickup','putdown'].includes(a.kind)).map(a=>a.object)),used=new Set(actions.filter(a=>handKinds.includes(a.kind)&&a.object).map(a=>a.object));
  // What is put down on the floor lands in front of the feet, not between them.
  const onFloor=!painted||!['room','school'].includes(stage.environment);
  if(onFloor||things.props.some(takes))things.props=things.props.map(q=>{
    const p=takes(q)?{...q,holder:undefined}:q;if(!onFloor)return p;
    const who=q.holder&&moved.has(q.asked)&&actors.find(a=>a.id===q.holder);
    return who&&Math.abs(p.x-who.x)<.7*who.scale?{...p,x:who.x+(who.face<0?-1:1)*.95*who.scale}:p;
  });
  const opening=findOpening(things.props,things.models,actors,actions);
  if(opening)things.props=opening.props;
  // In 3D the place's own table is far behind on the back wall, so things get the app's table beside the people.
  const placed=designs.models?.find(m=>m.id===stage.place),// A place drawn from a photo keeps its own counter: the painted table would hide what the person chose.
    surface=figures||placed?.photo?null:surfaceOf(placed?.shapes)??(painted?surfaceOf(placed?.shapes,2.8):null),kind=painted?placeKind(stage,designs.models):null,indoors=['room','school'].includes(stage.environment)||!!kind,where=indoors&&kind?'room':stage.environment;
  // A painted picture has its table in front, with everyone standing behind it.
  const look=designs.table??{kind:tableKind(placed?.name),n:0},bare=painted&&!!placed?.photo&&look.kind==='dining'&&!look.n,height=bare?diningTop:undefined;
  const laid=painted&&indoors?layTable(things.props,things.models,height):null;
  // Whatever is left out keeps its place in the list, since the shot's own props are read beside it.
  if(laid)things={...things,models:laid.models,props:laid.props.map((p,i)=>p??{...things.props[i],model:''})};
  // A table something is put down on stands there from the start, and does not go when the last thing on it is taken.
  // A room that has its own table (kitchen, dining) gets no table of the app's.
  const roomHas=!!stage.matchView&&(viewOf(stage,designs)?.items??[]).some(i=>i.top);
  const landing=new Set(actions.filter(a=>a.kind==='putdown').map(a=>a.object)),rest=things.props.map(p=>landing.has(p.asked)?{...p,holder:undefined}:p),resting=laid?setDown(rest,things.models,where).tables:[],small=smallTables.includes(look.kind),lies=laid?.laid||resting.length,table=(lies||painted&&indoors&&surface&&!small)&&!roomHas?{...frontTable(actors.filter(a=>!a.riding),resting),...bare&&{top:diningTop},look}:null;
  // A small table is as wide as what lies on it.
  if(table&&small)Object.assign(table,resting.length?{lo:Math.min(...resting.map(t=>t.lo))-.1,hi:Math.max(...resting.map(t=>t.hi))+.1}:{lo:-1.4,hi:1.4});
  if(table&&figures){table.lo=Math.max(table.lo,-3.7);table.hi=Math.min(table.hi,3.7);}
  const own=table?{surface:table}:figures?{}:{surface,people:actors.filter(a=>!a.riding).map(a=>a.x)};
  const meal=painted?{actors,tables:[]}:dine(setDown(things.props,things.models,stage.environment),things.models,actors,actions);
  // Where each thing lies when nobody holds it, for the hands that take it or put it back.
  const lying=actions.some(a=>handKinds.includes(a.kind))&&{asked:things.props.map(p=>p.asked),held:things.props.map(p=>p.holder),counter:table?.top,props:setDown(things.props.map(({holder,...p})=>p),things.models,where,own).props};
  if(lying&&painted)lying.props=atFrontTable(lying.props,things.models,height);
  // A vehicle or another moving thing can be worked on too.
  if(lying)for(const {object,model,pose} of objects){lying.asked.push(object.id);lying.props.push({...object,model:model.id,x:pose.x??object.x,y:pose.y??object.y});}
  if(lying)scene.things=Object.fromEntries(lying.asked.map((id,i)=>[id,lying.props[i].x]));
  if(lying)scene.actions=actions=stepsToThings(actions,meal.actors.filter(a=>!a.riding),id=>opening&&actions.some(a=>a===opening.action&&a.object===id)?undefined:lying.props[lying.asked.indexOf(id)]?.x);
  // What can be sat on, and who sits on it: they rest on its flat part, and it stands behind them.
  const still=[...setDown(things.props,things.models,where,own).props,...objects.map(({object,pose:at})=>({...object,x:at.x??object.x,y:at.y??object.y}))],stillModels=[...things.models,...objects.map(o=>o.model)];
  const isPerson=id=>!heads[designs.characters?.find(c=>c.id===id)?.type];
  const saddles=new Map(objects.flatMap(({object,model,pose})=>model.ride?(object.riders??[]).filter(r=>model.ride[r.seat]&&isPerson(r.actor)).map(r=>[r.actor,{object,model,pose,seat:r.seat}]):[]));
  const passing={},rests={},met=interact(perform(meal.actors.map(actor=>{
    const look=lookOf(actor.id),pose={...actorPose(stepOf(style)===1&&!look?.mood||!look?actor:{...actor,step:stepOf(style),...(look.mood?{mood:look.mood}:{})},scene,t,designs.movements),...(look?{body:cast.body(look)}:{}),headSize:look?cast.size??cast.mark:1},seat=seated.get(actor.id);
    // A rider sits with their hips on the seat, wherever the vehicle is.
    if(actor.seat)return {...pose,seat:actor.seat,...(actor.seat.tilt?{tilt:actor.seat.tilt}:{})};
    if(actor.seated)return {...pose,sitting:1,face:actor.face};
    const on=saddles.get(actor.id),mount=on&&saddle(on.object,on.model,on.pose,on.seat,actor.scale,pose.body??standard);
    if(mount)return {...pose,x:seat[0],sitting:1,stride:0,movement:null,face:mount.d,seat:mount,actor:{...actor,y:on.pose.y}};
    if(!seat&&pose.sitting>0&&isPerson(actor.id)){const body=pose.body??standard,lift=liftOnto(seatUnder(pose.x,still,stillModels),stillModels,(body.hip-body.sit)*actor.scale);if(lift)return {...pose,actor:{...actor,y:(actor.y??0)+lift*pose.sitting}};}
    return seat?{...pose,x:seat[0],sitting:1,stride:0,movement:null,actor:{...actor,y:seat[1]-1*actor.scale}}:pose;
  }),scene,t),actions,t,{},passing),{holders}=met;
  // Whoever lies there sleeps, unless they say or feel something just then.
  for(const pose of met.poses)if(pose.lying>.6&&!pose.actor.head&&!['talk','smile','sad','fear','angry','surprised','cry','laugh','think','confused','worried','proud'].some(k=>pose.gesture[k]>.65))pose.blink=1;
  for(const pose of met.poses)if(calls.has(pose.actor.id))pose.phone=calls.get(pose.actor.id);
  const workAlias={washDishes:'wipe',knock:'tap',openDoor:'tap',wipeSurface:'wipe',sweepFloor:'sweep'};
  // World work already supplies both hand targets. Running the generic hand
  // solver as well can bend the body toward an unrelated drawn prop.
  const handActions=actions.filter(a=>opening?.action!==a&&!['peek','waitDoor'].includes(a.kind)&&!(a.kind in workAlias));
  const poses=lying?handle(met.poses,handActions,t,lying,[...things.models,...objects.map(o=>o.model)],holders,rests):met.poses;
  for(const pose of poses){
    const work=actions.find(a=>a.subject===pose.actor.id&&t>=a.start&&t<a.start+a.duration&&a.kind in workAlias);
    if(work){
      pose.stoop=work.kind==='sweepFloor'?.22:.12;
      if(work.kind==='washDishes')pose.tool=undefined;
      else if(work.kind==='wipeSurface')pose.tool='cloth';
      else if(work.kind==='sweepFloor')pose.tool='broom';
    }
    const peek=stage.worldPeeks?.[pose.actor.id];if(peek){
      pose.peekLean=peek.lean;pose.actor={...pose.actor,y:(pose.actor.y??0)+(peek.rise??0)/.55};
    }
    if(stage.worldWorkViews?.[pose.actor.id])pose.actor={...pose.actor,view:stage.worldWorkViews[pose.actor.id]};
  }
  for(const pose of poses)if(stage.worldContacts?.[pose.actor.id]){
    pose.worldContact=stage.worldContacts[pose.actor.id];
    const reach=Math.max(...Object.values(pose.worldContact).map(c=>c.weight));
    if(!pose.sitting&&!pose.lying){
      pose.stoop=Math.max(pose.stoop??0,(actions.some(a=>a.subject===pose.actor.id&&a.worldTarget?.includes('/smart/'))?.12:.55)*reach);
      const aim=pose.worldContact.left??pose.worldContact.right;
      if(aim)pose.face=mix(pose.face,Math.sign(aim.point[0])||1,reach);
    }
  }
  const placedProps=setDown(things.props.map((prop,i)=>{const holder=holders[stage.props[i].instance??stage.props[i].model];return holder?{...prop,holder}:holder===null?{...prop,holder:undefined}:prop}),things.models,where,meal.tables[0]?.cloth?{}:own);
  const carried=new Set(),half=new Map();
  placedProps.props=placedProps.props.map((p,i)=>{
    if(!p.holder)return p;
    const lies=lying&&moved.has(p.asked)&&lying.props[i];
    // As large in the hand as where it lies.
    if(lies)p={...p,scale:lies.scale};
    const model=things.models.find(m=>m.id===p.model);
    if(isWorn(model)&&model.shapes.length){const b=model.shapes.map(boxOf);return {...p,worn:true,sink:(Math.min(...b.map(x=>x[1]))+Math.max(...b.map(x=>x[3])))/2*p.scale};}
    const k=poses.find(q=>q.actor.id===p.holder)?.wears?.[p.asked]??0;
    return {...p,hold:i,...(passing[p.asked]?{passing:passing[p.asked]}:{}),...(rests[p.asked]&&lying.props[i]?{rest:{...lying.props[i],k:rests[p.asked]}}:{}),...(k?{box:boxAll(model).map(v=>v*p.scale),wearing:{k,part:wearsOn(model.name??'')}}:{})};
  });
  // Whose hands are on what: those who hold a thing, and those who are taking it, putting it down or being given it.
  for(const pose of poses){
    const id=pose.actor.id,size=pose.actor.scale,holds=[],to=pose.reach?.object;
    placedProps.props.forEach((p,i)=>{
      const owned=p.holder===id&&!p.worn,model=things.models.find(m=>m.id===p.model),mine=to&&p.asked===to;
      if(!(owned||mine)||!model?.shapes.length)return;
      if(mine)pose.reach={...pose.reach,hold:i};
      holds.push({id:i,...gripOf(model,(lying&&moved.has(p.asked)?lying.props[i].scale:p.scale)/size),side:pose.phone?p.asked===pose.phone.object?pose.phone.side:-pose.phone.side:stage.worldGrips?.[p.asked]??handOf(actions,id,p.asked,t,poses),owned,...(pose.use?.[p.asked]?{use:pose.use[p.asked]}:{})});
    });
    // A second thing goes in the other hand, and then each has one.
    if(holds.length>1){holds[1].side=-holds[0].side;for(const h of holds)h.alone=true;}
    if(holds.length)pose.holds=holds.slice(0,2);
    // A wide carried object reads clearly when both hands face the viewer.
    if(holds.some(h=>h.both&&h.owned)&&stage.worldGrips)pose.face*=.25;
    if(holds.some(h=>h.owned)){carried.add(id);half.set(id,Math.max(...holds.map(h=>(h.box[3]-h.box[1])*size/2)));}
  }
  // From the moment the phone is in the hand until it is put down it is at the ear, but for what the hands do with it.
  for(const pose of poses){
    const phone=pose.phone,held=phone&&placedProps.props[phone.at];if(held?.holder!==pose.actor.id)continue;
    const uses=actions.filter(a=>a.object===phone.object&&(a.subject===pose.actor.id||a.with===pose.actor.id)&&(handKinds.includes(a.kind)||a.kind==='give')),near=a=>t<a.start?ease((a.start-t)/.45):ease((t-a.start-a.duration)/.45);
    const k=Math.min(1,...uses.map(near));
    const model=things.models.find(m=>m.id===held.model);pose.call={side:phone.side,k,color:model?.shapes[0]?.color??'#2b3240',back:model?.sides?.back?.shapes};
    if(k>.5){held.model='';pose.holds=pose.holds?.filter(h=>h.id!==phone.at);}
  }
  if(painted)placedProps.props=atFrontTable(placedProps.props,things.models,height);
  const tables=table?[table]:meal.tables[0]?.cloth?meal.tables:actions.some(a=>handKinds.includes(a.kind))?setDown(rest,things.models,where,own).tables:placedProps.tables,TableArt=!table?Table:look.kind==='dining'&&!look.n&&!bare?home.Table:PlaceTable;
  // Behind a table in front, whoever holds something or works with the hands does it above the edge.
  for(const pose of poses){
    const edge=table??tables.find(a=>pose.x>a.lo-.5&&pose.x<a.hi+.5);if(!edge)continue;
    const weight=carried.has(pose.actor.id)?1-Math.max(0,...placedProps.props.filter(p=>p.holder===pose.actor.id).map(p=>p.rest?.k??0)):table&&!figures?pose.custom?.weight??0:0;
    if((carried.has(pose.actor.id)?weight>0:weight>.3)&&!(pose.lying>0))pose.counter={y:(edge.top+Math.max(.24,Math.min(.75,painted?(half.get(pose.actor.id)??0)+.04:0))-(pose.actor.y??0))/pose.actor.scale,top:(edge.top-(pose.actor.y??0))/pose.actor.scale,weight};
  }
  // Those drawn on the storybook rig say themselves where their hands are, so a thing never leaves them.
  if(cast?.grasp)for(const pose of poses)if((pose.holds||pose.eat)&&!(pose.lying>0)&&lookOf(pose.actor.id))pose.grasp=cast.grasp(pose,lookOf(pose.actor.id));
  let lid=null,grips=[];
  if(opening){
    const prop=placedProps.props[opening.at],model=things.models.find(m=>m.id===prop.model),pose=poses.find(p=>p.actor.id===opening.actor),state=lidAt(opening.action,t);
    lid=lidShape(prop,model,state.open);
    if(state.grip>0){
      const size=pose.actor.scale,lift=pose.actor.y??0;
      pose.reach={x:(prop.x-pose.x)/size,y:(lid.edge-lift)/size,spread:(lid.hi-lid.lo)/2/size,weight:state.grip,both:true};
      const rig=rigPose(pose),skin=designs.characters?.find(c=>c.id===opening.actor)?.skin??'#fffdf5';
      grips=[rig.left,rig.right].map(arm=>({x:pose.x+arm.hand[0]*size,y:lift+arm.hand[1]*size,size,skin}));
    }
    // Once fully open the lid stands behind the food rather than over it.
    if(state.open>=1)lid={...lid,edge:lid.hinge+(lid.edge-lid.hinge)*.6};
  }
  // In 3D the world's own light falls on everything, so props are not darkened twice.
  const environmentLook=figures===true?artTreatment(style,'environment'):{...daylight(kind==='lit'&&stage.time==='night'?'day':stage.time,artTreatment(style,'environment'),painted?indoors||'open':false)},actorLook=artTreatment(style,'actor');
  const weather=stage.effect==='storm'?'rain':stage.effect;
  if(home?.finish&&!figures&&weather==='rain')environmentLook.wet=t+.01;
  const Environment=settings[stage.environment]??settings.village;
  const framed=framing(scene,t),over=framed.shot==='shoulder'?actors.find(a=>a.id===stage.over&&a.id!==framed.focus):null;
  const {x,y,zoom}=style===cinema3d?cinemaView(cameraPose(scene,t,w,h),h,framed.shot==='wide'?5.6:4.9):cameraPose(scene,t,w,h);
  // Which moment of the shot this is: how close, on whom and how long.
  if(checking==='framing')return framed;
  // Only where the heads are: nothing is drawn, so a whole video can be looked through quickly.
  if(checking==='faces')return {view:{x,y,zoom},faces:poses.flatMap(pose=>{
    if(pose.actor.id===over?.id)return [];
    const type=designs.characters?.find(c=>c.id===pose.actor.id)?.type,animal=heads[type],size=pose.actor.scale,[dx,dy]=animal??rigPose(pose).head;
    const [x,y]=animal?[pose.x+dx*size*(pose.face<0?-1:1),liftOf(pose)+(['quadruped','bird'].includes(type)?pose.altitude??0:0)+dy*size]:worldPoint(pose,[dx,dy]);
    return [{id:pose.actor.id,at:pose.x,x,y,size:lookOf(pose.actor.id)?size*cast.mark:size}];
  })};
  // Whoever comes to hold the hand of somebody in bed stands behind it, so they never hide them. In front are people at its ends, and those whose face would not come over it. It is settled for the whole shot, so nobody jumps from one to the other.
  // Low shoulders are hidden by the bed, so the arms stay behind it too, and a blanket starts lower.
  // An arm somebody uses at any time of the shot is out from its first moment, so the blanket does not hop.
  const uses=id=>actions.some(m=>(m.subject===id||m.with===id)&&['talk','wave','point','shrug','think','give','hug','holdhands',...handKinds].includes(m.kind))||scene.cues.some(c=>(c.speakerId??c.speaker)===id);
  const busy=pose=>uses(pose.actor.id)||!!(pose.call||pose.reach?.weight||pose.tool||pose.holds||['wave','point','shrug','think'].some(k=>pose.gesture[k]>.05)||pose.acting?.left?.weight||pose.acting?.right?.weight);
  const low=pose=>(pose.body??standard).shoulder*pose.actor.scale<BED.hides,beds=poses.filter(p=>p.actor.bed),bedside=pose=>{
    if(pose.actor.bed)return null;
    const {actor,body=standard,headSize=1}=pose,off=b=>Math.abs(b.actor.x-actor.x)/b.actor.scale,top=body.head-(actor.seated||actions.some(a=>a.subject===actor.id&&a.kind==='sit')?body.sit:0),bed=beds.find(b=>off(b)<BED.half+.9);
    return bed&&!actor.head?{bed:bed.actor.id,front:(off(bed)>BED.half-.4&&!actions.some(a=>['holdhands','hug','give','push'].includes(a.kind)&&[a.subject,a.with].includes(actor.id)&&[a.subject,a.with].includes(bed.actor.id))||(top-.95*headSize)*actor.scale<BED.hides*bed.actor.scale-.12)}:null;
  },layer=(pose,base)=>pose.actor.bed?1.3:!figures&&bedside(pose)?.front?base+1.4:base;
  // What the shot says about background people wins; a public place in a painted picture has some by itself.
  const crowd=stage.crowd??(painted?designs.strangers:undefined),behindCast=()=>!crowd||crowd.count===0?null:painted?strangerElements(crowd,t,actors.length+1,poses.map(p=>p.x),!!table,cast):crowdElements(crowd,t,actors.length+1);
  const person=(pose,i)=>{
    if(pose.actor.id===over?.id)return null;
    const design=designs.characters?.find(c=>c.id===pose.actor.id);
    const lift=liftOf(pose);
    // Nobody goes to bed with a hat on: lying down, it would cover the face.
    const own=lookOf(pose.actor.id),bare=own&&pose.actor.bed&&hats.includes(own.cut)?{...own,cut:own.fem?'bob':'crew'}:own,
      // A wide skirt would stick out from under the blanket.
      story=bare&&pose.actor.bed&&pose.lying>.5&&['dress','skirt'].includes(bare.lower)?{...bare,lower:'trousers',...(bare.top==='dress'?{top:'tee',lowerColor:bare.topColor}:{})}:bare;
    const z=layer(pose,story||!design?.7+i*(painted?.09:.04):.8+i*.01),figure=story?jsx(cast.Person,{poseState:z<1.25&&low(pose)&&beds.length?{...pose,tucked:true}:pose,look:story,z}):design?jsx(GeneratedPerson,{poseState:pose,design,z})
      :jsx(Bold.StickPerson,{poseState:pose,z});
    // The phone is between the head and the hand, and moves with them, also when they lie down.
    const phone=pose.call?.k>.5&&handset(pose,z+(painted?pose.actor.view==='back'?.01:.075:.36));
    // The marks sit on the head: the rig's for people, the body type's own place for animals.
    const animal=heads[design?.type],size=pose.actor.scale,face=pose.face<0?-1:1,[dx,dy]=animal??rigPose(pose).head;
    // A painted face shows its own anger and surprise; only the marks around the head are added.
    const felt=story?{...pose.gesture,angry:0,surprised:0,...(painted?{cry:0,laugh:0}:{})}:pose.gesture;
    const moody=['angry','surprised','cry','laugh','think','confused'].some(k=>felt[k]>0),airborne=['quadruped','bird'].includes(design?.type)?pose.altitude:0;
    const point=animal?[pose.x+dx*size*face,lift+airborne+dy*size]:worldPoint(pose,[dx,dy]);
    const marks=moody&&jsx('group',{position:[...point,pose.actor.bed?1.9:1.3],scale:size*(animal?.6:story?cast.head:1)},jsx(Mood,{gesture:felt,t,face,brows:!!design&&!story,flat:animal?0:pose.lying??0}));
    const nib=(pose.tool||pose.bite&&!(story&&cast.grasp))&&rigPose(pose)[pose.toolSide<0?'left':'right'].hand,hx=nib&&pose.x+nib[0]*size,hy=nib&&lift+nib[1]*size;
    const tool=nib&&(pose.bite?jsx(Oval,{x:hx,y:hy+.1*size,rx:.13*size,ry:.11*size,c:pose.bite,z:1.95})
      :pose.tool==='pen'?jsx(Capsule,{a:[hx,hy-.08],b:[hx+.13*size,hy+.3],width:.07,c:'#2f5fa8',z:1.8})
      :pose.tool==='spoon'?[jsx(Capsule,{a:[hx-.05*size,hy-.24*size],b:[hx+.12*size,hy+.5*size],width:.13*size,c:'#1a1723',z:1.75}),jsx(Capsule,{a:[hx-.05*size,hy-.24*size],b:[hx+.12*size,hy+.5*size],width:.075*size,c:'#c08a50',z:1.751})]
      // The handle runs from the hands down to the straw on the floor, a step ahead.
      :pose.tool==='broom'?[jsx(Capsule,{a:[hx-face*.1*size,hy+.2*size],b:[hx+face*.45*size,lift+.24*size],width:.11*size,c:'#1a1723',z:1.75}),jsx(Capsule,{a:[hx-face*.1*size,hy+.2*size],b:[hx+face*.45*size,lift+.24*size],width:.06*size,c:'#a9763f',z:1.751}),
        ...[-2,-1,0,1,2].map(i=>jsx(Capsule,{a:[hx+face*.45*size,lift+.24*size],b:[hx+face*(.45+i*.08)*size,lift+.03],width:.07*size,c:i%2?'#c9a24a':'#d8b660',z:1.752}))]
      :jsx(Oval,{x:hx,y:hy-.05*size,rx:.34*size,ry:.13*size,c:'#f3ead6',z:1.6}));
    // Somebody in a bed of the place itself is drawn alone: `matched.mjs` lays them in it and covers them.
    const bed=pose.actor.bed&&!pose.actor.ownBed&&treated(environmentLook,jsx(Bed,{x:pose.x,size,side:face,z:1.25}));
    if(!(pose.lying>0)||animal)return [bed,treated(actorLook,jsx('group',{position:[0,lift,0]},figure,phone),marks,tool)];
    const {flat,angle,middle,from}=turned(pose);
    return [bed,treated(actorLook,jsx('group',{position:[pose.x,lift+middle*size,0],rotation:[0,0,angle]},jsx('group',{position:[-pose.x,-from*size,0]},figure,phone)),marks),pose.actor.bed&&!pose.actor.ownBed&&treated(environmentLook,jsx(OwnBlanket,{x:pose.x,size,side:face,pull:Math.max(0,flat*2-1),snug:!busy(pose),z:z+(painted?.092:.47)}))];
  };
  const sitters=new Set(poses.filter(pose=>pose.sitting>.6&&!pose.actor.riding&&!pose.actor.ownSeat&&!heads[designs.characters?.find(c=>c.id===pose.actor.id)?.type]&&
    !onSeat(pose.x,[...placedProps.props,...objects.map(({object,pose:at})=>({...object,x:at.x??object.x}))],[...things.models,...objects.map(o=>o.model)])).map(pose=>pose.actor.id));
  const seatOf=pose=>sitters.has(pose.actor.id)&&treated(environmentLook,jsx(home?.Seat??Seat,{x:pose.x-(home?.Seat?0:(pose.face<0?-1:1)*.08*pose.actor.scale),y:pose.actor.y??0,size:pose.actor.scale}));
  // Whoever sits on a vehicle that says where they belong is drawn with it, between its own shapes.
  const ridersOf=(object,model,dx=0)=>!model.ride?[]:poses.flatMap((pose,i)=>{const on=saddles.get(pose.actor.id);return on?.object===object&&model.ride[on.seat]&&pose.actor.id!==over?.id?[{seat:on.seat,nodes:resolve(person({...pose,x:pose.x-dx},i)).nodes}]:[];});
  // `stands`: everybody in the shot, also whoever is drawn with a vehicle, so a camera can find them.
  if(figures)return {stands:poses.filter(p=>p.actor.id!==over?.id).map(p=>({id:p.actor.id,x:p.x})),figures:poses.flatMap((pose,i)=>{
    if(pose.actor.id===over?.id||saddles.has(pose.actor.id))return [];
    const alone={...pose,x:0},rig=rigPose(alone),
      handPoints={left:worldPoint(alone,rig.left.hand),right:worldPoint(alone,rig.right.hand)},round=(k,v)=>typeof v==='number'?Math.round(v*1e3)/1e3:v;
    return [{id:pose.actor.id,x:pose.x,actor:pose.actor,face:pose.face,handPoints,worldContact:pose.worldContact,wide:!pose.actor.head&&!!(pose.actor.bed||pose.lying>0||pose.stoop>0),tall:pose.hop>0,lying:pose.lying??0,...(pose.lying>0&&pose.reach?.joins?{meets:{with:pose.reach.with,at:worldPoint({...pose,x:0},[pose.reach.x,pose.reach.y])}}:{}),...(pose.reach?.joins?{arm:(({neck,shoulder,arm:[u,l]},s)=>({neck:neck*s,shoulder:shoulder*s,length:(u+l)*s}))(pose.body??standard,pose.actor.scale)}:{}),bedside:bedside(pose),busy:busy(pose),grips:!!(pose.grasp&&(pose.eat||pose.holds)),...(pose.seat&&pose.sitting>0?{...(({left,right,p1,p2,hipY,torsoX})=>({hands:{left:left.hand,right:right.hand,leftElbow:left.elbow,rightElbow:right.elbow},joints:{left,right,hip:[torsoX,hipY],feet:[p1,p2],body:pose.body}}))(rigPose(pose)),sitting:pose.sitting}:{}),key:JSON.stringify([alone,sitters.has(pose.actor.id),designs.characters?.find(c=>c.id===pose.actor.id),...(lookOf(pose.actor.id)?[lookOf(pose.actor.id)]:[])],round),nodes:()=>resolve([seatOf(alone),person(alone,i)]).nodes}];
  }),
  // Props and vehicles, each as a flat picture of its own, centred on where it stands (or on whoever holds it).
  things:[...placedProps.props.map((prop,i)=>{
    // The app's table is in front of the people, and so is what lies on it, whatever depth the plan gave.
    const deep=p=>p?.front&&p.y>.5&&tables.length?undefined:stage.props?.[i]?.depth;
    const sitters=actors.filter(a=>{const sit=actions.findLast(q=>q.subject===a.id&&q.kind==='sit');return sit&&!a.riding&&seatUnder(actorPose(a,scene,sit.start+sit.duration,designs.movements).x,[prop],things.models);}).map(a=>a.id);
    const holderPose=prop.holder&&poses.find(p=>p.actor.id===prop.holder),cx=holderPose?holderPose.x:prop.x,moving=!!(holderPose||(prop.motion&&prop.motion!=='none'));
    const model=things.models.find(m=>m.id===prop.model),grip=model?.shapes.length?gripOf(model,prop.scale):null;
    return {id:'prop'+i,model:prop.model,grip,staticKey:JSON.stringify([prop.model,modelKey(model),prop.scale,prop.flat]),
      staticNodes:()=>resolve(treated(environmentLook,jsx(Props,{models:things.models,props:[{...prop,x:0,y:0,repeat:1,holder:undefined,rest:undefined,passing:undefined,worn:false,motion:'none'}],t:0,duration:1,poses:[]}))).nodes,holder:prop.holder??null,moving,depth:deep(prop.rest??prop),sitters,x:cx,y:0,bottom:prop.y,front:!!prop.front,rest:prop.rest,passing:prop.passing,handled:used.has(prop.asked)||!!passing[prop.asked],high:()=>{const m=things.models.find(m=>m.id===prop.model);return m?.shapes.length?boxAll(m)[3]*prop.scale:0;},
      key:JSON.stringify([prop.model,modelKey(things.models.find(m=>m.id===prop.model)),prop.x-cx,prop.y,prop.scale,prop.motion,moving?Math.round(t*15):0,holderPose?{...holderPose,x:0}:0],(k,v)=>typeof v==='number'?Math.round(v*1e3)/1e3:v),
      nodes:()=>resolve(treated(environmentLook,jsx(Props,{models:things.models,props:[{...prop,x:prop.x-cx,...(prop.rest?{rest:{...prop.rest,x:prop.rest.x-cx}}:{})}],t,duration:seconds,poses:poses.map(p=>({...p,x:p.x-cx}))}))).nodes};
  }),...objects.map(({object,model,pose},n)=>({id:object.id,model:object.model,half:reach(object,model).half,aboard:ridersOf(object,model).length>0,holder:null,depth:object.depth,x:pose.x??object.x,y:0,front:false,
      key:JSON.stringify([object.id,object.model,modelKey(model),pose,Math.round(t*15),...(model.ride?poses.filter(p=>saddles.get(p.actor.id)?.object===object):[])],(k,v)=>typeof v==='number'?Math.round(v*1e3)/1e3:v),
      nodes:()=>resolve(treated(environmentLook,objectElements({...object,x:0},model,{...pose,x:0},n,ridersOf(object,model,pose.x)))).nodes})),
    // What small things stand on: without it they would hang in the air.
    ...tables.map((table,i)=>{const cx=(table.lo+table.hi)/2,flat={...table,lo:table.lo-cx,hi:table.hi-cx};
      return {id:'table'+i,model:'table',holder:null,moving:false,depth:-.35,x:cx,y:0,front:true,key:JSON.stringify(['table',flat]),nodes:()=>resolve(treated(environmentLook,jsx(TableArt,flat))).nodes};})],
  // The crowd behind the cast, as one picture of its own.
  crowd:behindCast()?{key:JSON.stringify([crowd,Math.round(t*1e3)]),nodes:()=>resolve(treated(environmentLook,behindCast())).nodes}:null};
  // Whoever is shorter stands in front, so no face is hidden, and a rider in front of everybody they pass.
  const front=[...poses].sort((a,b)=>!!a.actor.riding-!!b.actor.riding||b.actor.scale-a.actor.scale),people=poses.map(pose=>person(pose,front.indexOf(pose)));
  const faces=poses.map(pose=>{
    const animal=heads[designs.characters?.find(c=>c.id===pose.actor.id)?.type],size=pose.actor.scale,face=pose.face<0?-1:1,[dx,dy]=animal??rigPose(pose).head;
    const [x,y]=animal?[pose.x+dx*size*face,(pose.actor.y??0)+dy*size]:worldPoint(pose,[dx,dy]);
    return {id:pose.actor.id,x,y,size:lookOf(pose.actor.id)?size*cast.mark:size,face};
  });
  const {background,nodes}=resolve(treated(environmentLook,
    Own?!placed&&jsx(Own,{time:stage.time,effect:weather,t,wide:w>h,laid:!!table}):painted&&stage.environment==='room'?!placed&&jsx(home.Room,{time:stage.time,effect:weather,t,wide:w>h,laid:!!table,pick:[...String(stage.place??'')].reduce((n,c)=>n+c.charCodeAt(0),0)%3}):jsx(Environment,{effect:weather}),
    stage.time==='night'&&stage.environment!=='room'&&nightSky(),
    Own?['room','school'].includes(stage.environment)&&decor('room',environmentLook):painted&&stage.environment==='school'?null:decor(stage.environment,environmentLook),
    // The asset turntable sits on the floor, behind the figure. It is never part of a shot.
    stage.environment==='stage'&&Number.isFinite(stage.previewPlatform)&&[
      jsx(Oval,{y:-.13,z:-.4,rx:1.65,ry:.27,c:'#75401e'}),
      jsx(Oval,{y:-.10,z:-.39,rx:1.61,ry:.25,c:'#efbb70'}),
      jsx(Oval,{y:-.10,z:-.38,rx:1.54,ry:.22,c:'#a26837'}),
      jsx(Oval,{y:-.10,z:-.37,rx:1.49,ry:.20,c:'#dca561'}),
      ...Array.from({length:8},(_,i)=>{const a=stage.previewPlatform*Math.PI/180+i*Math.PI/4;return jsx(Oval,{x:1.36*Math.cos(a),y:-.10+.17*Math.sin(a),z:-.36,rx:.035,ry:.012,c:'#9a6036'});}),
    ],
    // The project's own design of this location stands behind everything placed in it.
    placed&&jsx(Props,{models:designs.models.map(m=>m.id===stage.place?{...m,shapes:dressPlace(table&&surface?withoutTable(m.shapes,surface):m.shapes,where,painted,home?.finish?.(stage,kind==='home',tiled(m.name)))}:m),props:[{model:stage.place,x:0,y:0,scale:1,place:true}],t,duration:seconds,poses}),
    home?.Air&&(indoors||stage.environment!=='stage'||placed)&&jsx(home.Air,{inside:indoors,time:stage.time,effect:weather,t:stage.life==='still'?0:t}),
    tables.map(table=>treated(environmentLook,jsx(TableArt,table))),
    jsx(Props,{models:things.models,props:placedProps.props,t,duration:seconds,poses}),
    lid&&treated(environmentLook,jsx(Lid,lid),grips.map((grip,i)=>jsx(Grip,{key:i,...grip}))),
    behindCast()&&treated(environmentLook,behindCast()),
    poses.map(pose=>pose.actor.id!==over?.id&&seatOf(pose)),
    people.filter((_,i)=>!saddles.has(poses[i].actor.id)),
comicElements(stage.comic,faces,t),
    over&&treated(actorLook,jsx(Shoulder,{view:{x,y,zoom},w,h,color:over.color,side:over.x<=(actors.find(a=>a.id===framed.focus)?.x??0)?-1:1})),
    objects.map(({object,model,pose},n)=>objectElements(object,model,pose,n,ridersOf(object,model)))));
  const wind=['rain','storm','wind','snow','leaves'].includes(stage.effect)?1:0;
  // When checking: where each face is, with the drawing of that person alone, to see that nothing hides it.
  return {...(checking?{faces:faces.flatMap((f,i)=>people[i]?[{...f,nodes:()=>resolve(people[i]).nodes}]:[])}:{}),view:{x,y,zoom,background},nodes:ambientNodes(nodes,t,{life:stage.life,wind,seed:actors.length},{x,y,zoom})};
}
/** The project's own drawing of this shot's location, for the 3D world to stand up as the back of its set; null when there is none. */
export function placeOf(stage,designs,style){
  const given=designs.models?.find(m=>m.id===stage.place);if(!given)return null;
  const model=stage.actions?.some(a=>a.kind==='lie')?withoutBed(given):given;
  const look=artTreatment(style,'environment'),shell=shellOf(model.shapes);
  const wall=shell.wall?.color??'#d9d2c4',floor=shell.floor?.color??'#9a9184';
  return {key:modelKey(model)+'|'+style+(tiled(model.name)?'|tiles':'')+(model.photo?'|photo':''),photo:model.photo,shapes:model.shapes.map(s=>({...s,color:look.color(s.color)})),wall:look.color(wall),floor:look.color(floor),tiles:tiled(model.name),
    nodes:()=>resolve(treated(look,jsx(Props,{models:[{...model,shapes:dressPlace(model.shapes,stage.environment,isPainted(style),places[style]?.finish?.(stage,placeKind(stage,designs.models)==='home',tiled(model.name)))}],props:[{model:model.id,x:0,y:0,scale:1,place:true}],t:0,duration:1,poses:[]}))).nodes};
}
/** One designed model on its own, filling a picture of w by h pixels: its shapes and the view that fits them. */
export function modelView(model,w,h){
  const boxes=[...model.shapes,...(model.parts??[]).flatMap(p=>p.shapes.map(s=>({...s,points:s.points.map((n,i)=>n+(s.type==='ellipse'&&i>1?0:p.pivot[i%2]))})))].map(boxOf);
  const [x1,y1]=[0,1].map(i=>Math.min(...boxes.map(b=>b[i]))),[x2,y2]=[2,3].map(i=>Math.max(...boxes.map(b=>b[i])));
  return {view:{x:(x1+x2)/2,y:(y1+y2)/2,zoom:.92*Math.min(w/Math.max(.1,x2-x1),h/Math.max(.1,y2-y1))},
    nodes:resolve(objectElements({id:model.id,x:0,y:0,scale:1,face:1},{...model,category:'object'},{x:0,y:0,rot:0,partAngles:(model.parts??[]).map(()=>0)},0)).nodes};
}
