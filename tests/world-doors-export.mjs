import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {localPoint} from '../app/shared/worlds/room-layout.mjs';
import {worldRoutes} from '../app/shared/worlds/navigation.mjs';
import {doorOpenings} from '../app/shared/worlds/doors.mjs';
import {layout3d} from '../app/shared/stick3d/layout.mjs';
import {townStand} from '../app/shared/worlds/stage-frame.mjs';
import {renderNative} from '../app/server/export/native.mjs';

const dir=resolve(process.argv[2]??'world-doors-output');
await mkdir(join(dir,'media'),{recursive:true});
const house={id:'home',label:'Ben house',type:'house',rooms:true,x:0,z:0,turn:0};
const world={name:'Door test',time:'day',items:[house,{type:'road',x:0,z:8,w:22,d:3}]};
const [x,z]=localPoint(house,1.45,4.4);
const at={key:'outside',x,z,y:0,turn:0};
const stage={environment:'village',effect:'none',camera:'static',shot:'wide',time:'day',
  actors:[{id:'ben',x:0,face:1,scale:1,color:'#d5a64e'}],props:[],objects:[],
  actions:[{subject:'ben',kind:'walk',start:1,duration:2.5,targetX:1,worldTarget:'home/door/kitchen'},
    {subject:'ben',kind:'walk',start:4,duration:3,targetX:-3,worldTarget:'home/door/living'}],comic:[]};
const layout=layout3d(stage),nav=worldRoutes(world,{at},stage,layout,townStand);
assert.deepEqual(nav.warnings,[]);
assert.ok(doorOpenings(world,{at},stage,layout,nav,{})['home/door/kitchen']);
const sequence={id:'shot',seconds:8,start:0,end:8,layers:[],effects:[],audio:[],cues:[],
  camera:{pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:8},
  stick:{style:'Cinematic Cartoon 3D',world3d:'Sculpted Line 3D',
    designs:{cast:['ben'],characters:[],models:[],movements:[],effects:[]},
    town:{id:'project-town',revision:'doors-fixture',world,at},stage}};
const result=await renderNative({format:'16:9',options:{resolution:'720p',fps:24,quality:'draft',captions:'off',transition:'Cut',sceneId:null},
  scenes:[{sceneId:'scene',seconds:8,sequence}]},
  {dir:join(dir,'render'),media:join(dir,'media'),signal:new AbortController().signal,progress:()=>{}});
console.log(JSON.stringify({destination:result.destination,frames:result.frames}));
