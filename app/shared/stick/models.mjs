import {characterTypes} from './movements.mjs';
import {cleanViews} from './views.mjs';
import {phoneScreens} from './phone-sides.mjs';
// AI-made objects and settings: flat shapes as data, drawn with three.js. Never code.
// Invalid shapes, models and placements are dropped: they are cosmetic and must not lose a whole plan.
const ambientKinds=['sway','ripple','drift','flicker','smoke','spin','bob'],types=['rect','ellipse','line','polygon','text'],minimum={rect:4,ellipse:4,line:4,polygon:6,text:4};
const list=(v,max)=>Array.isArray(v)?v.slice(0,max):[];
const clamp=(v,lo,hi,fallback)=>Number.isFinite(v)?Math.min(hi,Math.max(lo,v)):fallback;
const name=v=>typeof v==='string'?v.trim().slice(0,80):'';
const hex=(v,fallback)=>/^#[0-9a-f]{6}$/i.test(v)?v:fallback;
// No limit on how many: the large parts come first, so a limit cut off the trees, goods and tools of a rich place.
function cleanShapes(input){
 return list(input).flatMap(s=>{
  let points=list(s?.points);
  if(!types.includes(s?.type)||!/^#[0-9a-f]{6}$/i.test(s.color)||points.length<minimum[s.type]||!points.every(Number.isFinite))return [];
  const text=s.type==='text'?(typeof s.text==='string'?s.text.replace(/\s+/g,' ').trim().slice(0,40):''):null;
  if(text==='')return [];
  if(text)points=points.slice(0,4);
  points=points.slice(0,points.length-points.length%2).map(n=>clamp(n,-20,20,0));
  return [{type:s.type,color:s.color,points,width:clamp(s.width,.02,2,.1),glow:s.glow===true,...(text?{text}:{}),...(ambientKinds.includes(s.ambient)?{ambient:s.ambient}:{}),...(s.depth>0?{depth:clamp(s.depth,0,1,0)}:{}),...(s.plain===true?{plain:true}:{}),...(['them','me'].includes(s.person)?{person:s.person}:{})}];
 });
}
// A character design is dropped whole when it has no head or torso; the built-in figure is used instead.
export function cleanCharacters(input){
 const seen=new Set();
 return list(input,24).flatMap(c=>{
  const id=name(c?.id),head=cleanShapes(c?.head),torso=cleanShapes(c?.torso);
  if(!/^[\w-]+$/.test(id)||seen.has(id)||!head.length||!torso.length)return [];
  seen.add(id);
  const human=!characterTypes.includes(c.type)||c.type==='human';
  // A head far beyond a person's size swamps the body and the frame, so it is scaled back with its hair.
  const reach=Math.max(...head.flatMap(s=>s.type==='ellipse'?[Math.abs(s.points[0])+Math.abs(s.points[2]),Math.abs(s.points[1])+Math.abs(s.points[3])]:s.points.map(Math.abs)));
  const fit=human&&reach>1.7?shapes=>shapes.map(s=>({...s,points:s.points.map(n=>n*1.3/reach)})):shapes=>shapes;
  const skin=hex(c.skin,'#e8b991'),limb=k=>({color:hex(c.limbs?.[k]?.color,skin),width:clamp(c.limbs?.[k]?.width,.07,.4,.13)});
  return [{id,type:characterTypes.includes(c.type)?c.type:'human',description:typeof c.description==='string'?c.description.slice(0,300):'',skin,footColor:hex(c.footColor,'#3a3038'),browColor:hex(c.browColor,'#2a2028'),
   eyes:{x:clamp(c.eyes?.x,.15,.6,.36),y:clamp(c.eyes?.y,-.4,.4,.02),size:clamp(c.eyes?.size,.06,.24,.14)},
   mouth:{y:clamp(c.mouth?.y,-.75,-.15,-.42),width:clamp(c.mouth?.width,.08,.4,.2)},
   limbs:{upperArm:limb('upperArm'),forearm:limb('forearm'),thigh:limb('thigh'),shin:limb('shin')},
   hairBack:fit(cleanShapes(c.hairBack)),head:fit(head),hairFront:fit(cleanShapes(c.hairFront)),torso,
   // Designs whose prints show carry a mark; older ones were made when only the first colour counted, and stay as approved.
   ...(c.print===true?{print:true}:{}),
   // Left out when empty, so designs approved before faces had details stay approved.
   ...(list(c.face).length?{face:fit(cleanShapes(c.face))}:{})}];
 });
}
// A wheel is drawn around its own middle and put at its pivot. One already drawn where it belongs would be moved twice, so it is brought back to the middle.
function around(shapes,[px,py]){
 const xs=[],ys=[];for(const {type,points:p} of shapes){if(type==='ellipse'){xs.push(p[0]);ys.push(p[1]);}else for(let i=0;i<p.length;i+=2){xs.push(p[i]);ys.push(p[i+1]);}}
 const x=(Math.min(...xs)+Math.max(...xs))/2,y=(Math.min(...ys)+Math.max(...ys))/2;
 return Math.hypot(x,y)>.25&&Math.hypot(x-px,y-py)<Math.hypot(x,y)?shapes.map(s=>({...s,points:s.points.map((n,i)=>s.type==='ellipse'&&i>1?n:n-(i%2?py:px))})):shapes;
}
// How big a thing is in real life, said by its design, so its size does not depend on the language of its name.
export const realSizes=['palm','hand','table','arms','big'];
export const objectCategories=['object','land','water','air'],spins=['wheel','propeller'];
/** A wheel or a rider with `before` is drawn under the shapes from that one on; without it, over all of them. */
const order=v=>Number.isInteger(v?.before)&&v.before>=0?{before:v.before}:{};
const cleanParts=input=>list(input,8).flatMap(p=>{const moving=cleanShapes(p?.shapes),pivot=list(p?.pivot,2);return moving.length&&pivot.length===2&&spins.includes(p.spin)?[{shapes:around(moving,pivot.map(n=>clamp(n,-20,20,0))),pivot:pivot.map(n=>clamp(n,-20,20,0)),spin:p.spin,...order(p)}]:[]});
const cleanSeats=input=>list(input,6).filter(s=>Array.isArray(s)&&s.length===2&&s.every(Number.isFinite)).map(s=>s.map(n=>clamp(n,-20,20,0)));
/** For a vehicle one sits on, not in: where the feet and the hands of each rider are, one row for each seat. Without hands they rest on the lap; `toward` turns somebody on a bench along the side to us. */
const cleanRide=(input,seats)=>{const at=p=>cleanSeats([p])[0],rows=list(input,6).flatMap(r=>{const feet=at(r?.feet),hands=at(r?.hands);return feet?[{feet,...(hands?{hands}:{}),...(r.toward===true?{toward:true}:{}),...order(r)}]:[];});return rows.length&&rows.length===seats.length?rows:[];};
/** A vehicle is drawn from its right side. These are the other sides it can be seen from; its left side is what shows when it faces left. A phone has its back and what can be on its screen; a small thing can have every side, and be broken. */
const objectSides=['left','front','back','right','broken',...Object.keys(phoneScreens)];
export function cleanModels(input){
 const seen=new Set();
 return list(input,40).flatMap(m=>{
  const id=name(m?.id);if(!/^[\w-]+$/.test(id)||seen.has(id))return [];
  const shapes=cleanShapes(m.shapes);
  if(!shapes.length)return [];
  const parts=cleanParts(m.parts),seats=cleanSeats(m.seats),ride=cleanRide(m.ride,seats);
  const sides=objectSides.flatMap(side=>{const seen=m.sides?.[side],drawn=cleanShapes(seen?.shapes),turning=cleanParts(seen?.parts),places=cleanSeats(seen?.seats),riders=cleanRide(seen?.ride,seats);return drawn.length?[[side,{shapes:drawn,...(turning.length?{parts:turning}:{}),...(places.length?{seats:places}:{}),...(riders.length?{ride:riders}:{})}]]:[];});
  const views=cleanViews(m.views,cleanShapes);
  seen.add(id);return [{id,name:name(m.name)||id,shapes,...(objectCategories.includes(m.category)?{category:m.category}:{}),...(realSizes.includes(m.size)?{size:m.size}:{}),...(parts.length?{parts}:{}),...(seats.length?{seats}:{}),...(ride.length?{ride}:{}),...(m.photo===true?{photo:true}:{}),...(sides.length?{sides:Object.fromEntries(sides)}:{}),
   // How the place looks from where its reference was seen. Left out without one, so older approvals stand.
   ...(views.length?{views}:{})}];
 });
}
export const propMotions=['none','bob','sway','move','flicker','appear'];
export function cleanProps(input,models){
 const ids=new Set(models.map(m=>m.id));
 return list(input,12).filter(p=>ids.has(p?.model)).map(p=>({model:p.model,x:clamp(p.x,-12,12,0),y:clamp(p.y,-4,12,0),scale:clamp(p.scale,.1,4,1),front:p.front===true,
  ...(p.motion!=='none'&&propMotions.includes(p.motion)?{motion:p.motion}:{}),...(typeof p.holder==='string'&&p.holder?{holder:name(p.holder)}:{}),
  ...(p.repeat>1?{repeat:Math.round(clamp(p.repeat,2,40,2))}:{}),...(p.motion==='move'||p.repeat>1?{toX:clamp(p.toX,-12,12,0)}:{})}));
}
const string={type:'string'},number={type:'number'},boolean={type:'boolean'};
const object=properties=>({type:'object',additionalProperties:false,required:Object.keys(properties),properties});
export const shapesSchema={type:'array',items:object({type:{type:'string',enum:types},color:string,points:{type:'array',items:number},width:number,glow:boolean,text:string,ambient:{type:'string',enum:['none',...ambientKinds]},depth:number})};
export const modelsSchema={type:'array',items:object({id:string,name:string,category:{type:'string',enum:objectCategories},shapes:shapesSchema,
 parts:{type:'array',items:object({shapes:shapesSchema,pivot:{type:'array',items:number},spin:{type:'string',enum:spins}})},seats:{type:'array',items:{type:'array',items:number}}})};
export const propsSchema={type:'array',items:object({model:string,x:number,y:number,scale:number,front:boolean,motion:{type:'string',enum:propMotions},toX:number,holder:string,repeat:number})};
const limbSchema=object({color:string,width:number});
export const characterSchema=object({id:string,type:{type:'string',enum:characterTypes},description:string,skin:string,footColor:string,browColor:string,
 eyes:object({x:number,y:number,size:number}),mouth:object({y:number,width:number}),
 limbs:object({upperArm:limbSchema,forearm:limbSchema,thigh:limbSchema,shin:limbSchema}),
 hairBack:shapesSchema,head:shapesSchema,hairFront:shapesSchema,torso:shapesSchema,face:shapesSchema});
export const charactersSchema={type:'array',items:characterSchema};
// Where the app draws the clothes itself, every torso shape after the first is a print, so details and a neck are not asked for.
const rulesFor=printed=>'type is human, or for an animal quadruped, bird, fish or legless. Animals face right: torso is the body around (0,0) at its middle (about 2 wide), head is around its own centre (about 0.6 radius, eyes forward), hairBack is the tail drawn from its root at (0,0) toward the left, hairFront is ears on a four-legged animal (around the head centre), wings on a bird or fins on a fish (around the body centre); limbs give leg colour and width. The following describes humans. Design every cast member in characters, using the actor id, so their gender, age, face, hair, body and clothing match the story (a girl looks like a girl, a mother like a woman; no moustache unless the story gives one). Make people easy to tell apart: give each a distinct hairstyle and hair colour and clothing colour, with at least three shapes of hair'+(printed?'':' and three of torso detail')+'. face: up to 10 small thin lines and dots, in head units, for what the description names that the engine does not draw, such as a nose, lines beside the eyes, a mole, freckles or a beard; keep them clear of the eyes and mouth, else leave it empty. Hair must look whole: hairBack starts with one ellipse slightly larger than the head so no bare crown shows, hairFront is one solid fringe from temple to temple above the eyes, and grey streaks are thin lines, never large patches. The engine adds outlines, eyes, brows, mouth and movement, so never draw those. head: shapes around origin (0,0) at the head centre, about 1 unit in radius. hairBack is drawn behind the body, hairFront over the face; keep hairFront above y 0.3 or outside x -0.6..0.6 so the eyes stay visible. torso: '+(printed?'the top':'clothing and neck')+' with origin (0,0) between the hips, shoulders at y 0.75 about 0.5 either side'+(printed?'':', neck reaching y 1.0; a skirt or long dress extends below y 0')+'. eyes x is half the eye spacing. limbs give colour (sleeve, skin or trousers) and width 0.07-0.4. Keep each part under 12 shapes.';
export const characterRules=rulesFor(false),printedCharacterRules=rulesFor(true);
export const shapeRules='Shapes are flat and drawn in order, later ones on top, in world units with y up and the origin at the bottom centre of the object; a standing character is about 4.5 tall and the frame about 6 wide. points: rect = two opposite corners [x1,y1,x2,y2]; ellipse = [centreX,centreY,radiusX,radiusY]; line = a path [x1,y1,x2,y2,...] drawn with width; polygon = 3 or more corners; text = real letters filling the box [x1,y1,x2,y2]. Write every word, number and amount a reader should see with text (put the words in text, up to 40 characters, such as ₱18,000), never as lines or little shapes; text is "" for every other type. color is #rrggbb. glow true adds a soft light around a shape. ambient moves a shape on its own (sway for leaves and cloth, ripple for water, drift for clouds, flicker for flames and lamps, smoke, spin, bob), else none. depth 0 is near, up to 1 for far scenery.';
export const modelRules='Draw every object, vehicle or setting the story needs that the built-in environments lack (for example a lamp, boat, pier, net or night sky) as a model in models, then place it in that scene\'s props: x and y position its bottom centre (ground is y 0), front true draws it over the characters. A backdrop is one model listed first in props, placed at x 0 y 0 scale 1, and it must fill the whole frame: its sky and ground shapes span x -20 to 20 and y -12 to 18, with the ground meeting the sky at y 0. Reuse the same model across scenes for continuity; at most 12 models. A prop can move (motion: bob, sway, move to toX, flicker for flames and lamps, appear for copies that show one by one to mark passing time), be carried (holder: actor id, else ""), and be repeated in a row from x to toX (repeat 2-40, else 1). '+shapeRules;
