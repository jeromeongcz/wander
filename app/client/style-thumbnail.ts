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
const home={environment:'room',props:[thing('plate of rice and egg',-.4),thing('cup',.7)]};

function picture(style:string){
  const saved=drawn.get(style);if(saved!==undefined)return saved;
  const canvas=document.createElement('canvas');canvas.width=320;canvas.height=180;
  // The camera keeps both people in the picture instead of cutting to one of them.
  const stage={...home,effect:'none',camera:'static',shot:'medium',time:'day',auto:false,actors,actions,objects:[],comic:[]};
  let url='';
  try{
    drawStage(canvas.getContext('2d')!,320,180,{seconds:4,stick:{stage,designs,style,world3d:null}} as unknown as Parameters<typeof drawStage>[3],1);
    url=canvas.toDataURL();
  }catch{/* The name and description still identify the style. */}
  drawn.set(style,url);
  return url;
}
/** A style's sample picture, drawn by the same renderer as the videos: two people at a table at home. Empty where WebGL is unavailable. */
export const styleThumbnail=picture;
