import {drawStage} from '../shared/stick/draw.ts';

const drawn=new Map<string,string>();
/** A style's sample picture, drawn by the same renderer as the videos. Empty where WebGL is unavailable. */
export function styleThumbnail(style:string,world3d:string|null=null){
  const cacheKey=world3d?style+'|'+world3d:style,saved=drawn.get(cacheKey);if(saved!==undefined)return saved;
  const canvas=document.createElement('canvas');canvas.width=320;canvas.height=180;
  const stage={environment:'village',effect:'none',camera:'static',shot:'medium',actors:[{id:'sample',x:0,face:1,scale:1,color:'#d5a64e'}],actions:[],props:[],objects:[],comic:[]};
  let url='';
  try{
    drawStage(canvas.getContext('2d')!,320,180,{seconds:4,stick:{stage,designs:{characters:[],models:[],movements:[],effects:[]},style,world3d}} as unknown as Parameters<typeof drawStage>[3],1);
    url=canvas.toDataURL();
  }catch{/* The name and description still identify the style. */}
  drawn.set(cacheKey,url);
  return url;
}
