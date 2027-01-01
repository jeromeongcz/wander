import {mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {placesIn} from '../app/shared/worlds/spots.mjs';
import {renderNative} from '../app/server/export/native.mjs';
const dir=resolve(process.argv[2]??'world-portraits-output');await mkdir(join(dir,'media'),{recursive:true});
const world={name:'Family portrait test',time:'day',items:[{id:'home',type:'house',rooms:true,x:0,z:0}]};
const room=placesIn(world).find(p=>p.key==='home-living');
// Place the diagnostic camera beside the living-room pictures.
const at={...room,x:-5.4,z:-1.1,half:undefined,front:undefined};
const stage={environment:'room',effect:'none',camera:'static',shot:'close',time:'day',
 actors:[],props:[],objects:[],comic:[],actions:[]};
const sequence={id:'shot',seconds:4,start:0,end:4,layers:[],effects:[],audio:[],cues:[],
 camera:{pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:4},
 stick:{style:'Cinematic Cartoon 3D',world3d:'Sculpted Line 3D',
 designs:{cast:['ben','rosa'],looks:{ben:15,rosa:29},characters:[],models:[],movements:[],effects:[]},
 town:{id:'project-town',revision:'portraits-fixture',world,at,portraitFamilies:{home:['ben','rosa']}},stage}};
const result=await renderNative({format:'16:9',options:{resolution:'720p',fps:24,quality:'draft',captions:'off',transition:'Cut',sceneId:null},scenes:[{sceneId:'scene',seconds:4,sequence}]},{dir:join(dir,'render'),media:join(dir,'media'),signal:new AbortController().signal,progress:()=>{}});
console.log(JSON.stringify({destination:result.destination,frames:result.frames}));

