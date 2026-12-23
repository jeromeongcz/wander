import {drawStage} from '../shared/stick/draw.ts';
import {castHints,storyPeople} from '../shared/stick/hints.mjs';

const drawn=new Map<string,string>();
// The same two people everywhere, so what differs between two pictures is the style or the world.
const person=(id:string,name:string,Hair:string,Clothing:string)=>({name,identity:{id,fields:{Age:'30s',Hair,'Facial characteristics':'light brown skin',Clothing}}});
const cast=[person('ana','Ana','Black hair in a bun','Teal blouse, navy trousers'),person('ben','Ben','Short black hair','Orange t-shirt, grey trousers')];
const designs={characters:[],models:[],movements:[],effects:[],cast:['ana','ben'],hints:castHints(cast),people:storyPeople(cast)};
const actors=[{id:'ana',x:-1.4,face:1,scale:1,color:'#12998f'},{id:'ben',x:1.4,face:-1,scale:1,color:'#f07b24'}];
const actions=actors.map(a=>({subject:a.id,kind:'smile',start:0,duration:4}));
const thing=(model:string,x:number)=>({model,x,y:0,scale:1,front:true,motion:'none'});
const home={environment:'room',props:[thing('plate of rice and egg',-.4),thing('cup',.7)]},street={environment:'village',props:[]};

function picture(style:string,world3d:string|null,place:typeof home){
  const cacheKey=[place.environment,style,world3d].join('|'),saved=drawn.get(cacheKey);if(saved!==undefined)return saved;
  const canvas=document.createElement('canvas');canvas.width=320;canvas.height=180;
  // The camera keeps both people in the picture instead of cutting to one of them.
  const stage={...place,effect:'none',camera:'static',shot:'medium',time:'day',auto:false,actors,actions,objects:[],comic:[]};
  let url='';
  try{
    drawStage(canvas.getContext('2d')!,320,180,{seconds:4,stick:{stage,designs,style,world3d}} as unknown as Parameters<typeof drawStage>[3],1);
    url=canvas.toDataURL();
  }catch{/* The name and description still identify the style. */}
  drawn.set(cacheKey,url);
  return url;
}
/** A style's sample picture, drawn by the same renderer as the videos: two people at a table at home. Empty where WebGL is unavailable. */
export const styleThumbnail=(style:string)=>picture(style,null,home);
/** A 3D world's sample picture, with people in the chosen style, on a street that shows the most of the world. */
export const worldThumbnail=(style:string,world3d:string|null)=>picture(style,world3d,street);
