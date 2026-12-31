/** How each saved exterior drawing in Assets becomes a building, and the app's own vehicles. */
import {jeepney} from '../stick/ready-jeepney.mjs';
import {tricycle} from '../stick/ready-tricycle.mjs';
import {motorcycle} from '../stick/ready-motorcycle.mjs';

export const vehicles={jeepney:{label:'Jeepney',art:jeepney,length:5,width:1.8},tricycle:{label:'Tricycle',art:tricycle,length:2.5,width:1.4},motorcycle:{label:'Motorcycle',art:motorcycle,length:1.8,width:0}};

/** `body` names the drawing's parts that are the building, `front` the things standing before it with how far out they stand.
 * `w` and `d` are metres. `roof` is pitched, flat or none; `open` has nothing solid behind the drawing (a shed or a gate). */
export const recipes={
  'Harap ng simbahan':{label:'Church',w:14,d:9,wall:'#e8d9b8',top:'#8f4638',roof:'pitched',tall:.5,body:['Front of the church','Bell tower'],front:[[['Steps and ramp','Railings'],.5],[['Bougainvillea'],1]]},
  'Harap ng paaralan':{label:'School',w:14,d:7,wall:'#e8d29a',top:'#8f4638',roof:'pitched',tall:.75,body:['School building'],front:[[['Name of the school','Gate post'],3],[['Planter'],3.6]]},
  'Harap ng palengke':{label:'Market hall',w:13,d:8,wall:'#c8b48a',top:'#4a6b52',roof:'pitched',tall:.6,body:['Front of the market','Stalls inside'],front:[[['Tables with cloths'],.8]]},
  'Hospital: Exterior':{label:'Hospital',w:19,d:8,wall:'#efe6d2',top:'#a8423a',roof:'flat',tall:.8,clip:[-6,6],body:['Hospital building','Windows of','Window of','Red roof','Middle tower','Glass doors','Sign of','Green column','Green roof','Ceiling over'],front:[[['Steps to','Ramp'],.5],[['Flower bed','Potted'],1.2]]},
  'Clinic: Street front':{label:'Clinic',w:9,d:6,wall:'#e8e4d0',top:'#a8423a',roof:'flat',tall:.8,clip:[-4.3,4.3],body:['Front wall','Sun on','Window with','Frosted','Glass door','Sign','Red iron roof','Small roof'],front:[[['Two steps','Ramp'],.4],[['Potted','Red hibiscus','Snake'],.9]]},
  'Harap ng karinderya':{label:'Eatery',w:8,d:5,wall:'#d8b878',top:'#6f4a2c',roof:'flat',tall:.7,clip:[-3.4,3.8],body:['Room behind','Windows with','Iron roof','Front wall','Roof, sign','Food stand','Shelf','Table'],front:[[['Bamboo fence','Potted'],.8]]},
  'Harap ng sari-sari store':{label:'Sari-sari store',w:7,d:5,wall:'#c8a86a',top:'#8f4638',roof:'flat',tall:.75,clip:[-3.4,3.2],top2:7.9,body:['Front wall','Brown door','Green posts','Shelves','Jars','Wire grill','Wooden counter','Name of','Price','Hanging bags','Iron roof'],front:[[['Steps to','Potted','Crates'],.6]]},
  'Harap ng bahay na sawali':{label:'Sawali house',w:6.5,d:4.5,wall:'#b08a52',top:'#8c4a2c',roof:'pitched',tall:.6,body:['Woven front wall','Woven side','Porch of planks','Wooden steps','Wooden bench','Posts, bamboo','Rusty iron roof'],front:[[['Red croton','Clay pots'],.7]]},
  'Harap ng bahay kubo':{label:'Bahay kubo',w:6,d:4,wall:'#a8823f',top:'#8a6a34',roof:'pitched',tall:.5,body:['Bamboo house on posts','Ladder'],front:[[['Yellow flowers'],.8]]},
  'Harap ng asul na bahay':{label:'Blue house',w:8,d:5,wall:'#5f8fb8',top:'#3f6b4a',roof:'pitched',tall:.6,body:['Blue house','Porch and steps'],front:[[['Flower beds'],.8],[['Clothesline'],1.4]]},
  'Harap ng bahay':{label:'Old house',w:7,d:4.8,wall:'#8c6a46',top:'#6f4a2c',roof:'pitched',tall:.6,body:['Old wooden house','Porch'],front:[[['Flower shrub','Banana'],.9]]},
  'Harap ng sementeryo':{label:'Cemetery',w:12,d:7,roof:'none',open:true,body:['Gate post','Name of the cemetery','Wall of the cemetery'],front:[[['Hibiscus','Red leaves'],.6]],yard:['Tombs on']},
  'Harap ng construction site':{label:'Construction site',w:11,d:6,roof:'none',open:true,body:['Unfinished building','Scaffolding'],front:[[['Fence of old','Gate post'],3],[['Stack of','Sand under'],4]]},
  'Province waiting shed':{label:'Waiting shed',w:5.5,d:2.5,roof:'none',open:true,body:['Walls of woven','Wooden bench','Posts and rusty','Concrete floor'],front:[]},
  'Province terminal':{label:'Province terminal',w:9,d:4,roof:'none',open:true,clip:[-5.2,1],body:['Low wall','Long wooden bench','Roof of the shed','Posts and roof','Small store'],front:[[['Clay pot'],.8]]},
  'City terminal':{label:'City terminal',w:11,d:4,roof:'none',open:true,clip:[-3.5,3.4],body:['Canopy','Green posts','Ticket booth','Raised floor','Green railing','Wooden bench','Concrete post'],front:[[['Planter beside'],.8]]},
};
/** A saved exterior nobody wrote a recipe for: everything in it but the sky, the land and the plants. */
export const plain={w:7,d:4.5,wall:'#c8a86a',top:'#8f4638',roof:'pitched',tall:.6,front:[]};
const LAND=/sky|cloud|mountain|hill|tree|leaves|branch|ground|yard|path|road|pavement|rice|grass|shade|sun on|floor|plaza/i;
/** The saved places a town can be built from. */
export const placeable=name=>name!=='Harap ng berdeng bahay'&&(Object.hasOwn(recipes,name)||/^harap ng /i.test(name));
export const recipeFor=name=>recipes[name]??plain;
export const startsAny=(item,words)=>words.some(w=>item.name.toLowerCase().startsWith(w.toLowerCase()));
export const bodyOf=(view,recipe)=>(view?.items??[]).filter(i=>recipe.body?startsAny(i,recipe.body):!LAND.test(i.name));
/** Only the parts of a drawing a building shows, so a world does not carry every sky and field with it. */
export function partsUsed(name,view){
  const r=recipeFor(name),extra=[...r.front.flatMap(f=>f[0]),...(r.yard??[])];
  const keep=new Set([...bodyOf(view,r),...(view.items??[]).filter(i=>startsAny(i,extra))]);
  return {...view,items:view.items.filter(i=>keep.has(i))};
}
