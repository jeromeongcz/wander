import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {placesIn} from '../app/shared/worlds/spots.mjs';
import {worldRoutes} from '../app/shared/worlds/navigation.mjs';
import {sceneCollisionWarnings} from '../app/shared/worlds/scene-collisions.mjs';
import {townStand} from '../app/shared/worlds/stage-frame.mjs';
import {layout3d} from '../app/shared/stick3d/layout.mjs';
import {renderNative} from '../app/server/export/native.mjs';
const dir=resolve(process.argv[2]??'world-collision-output');await mkdir(join(dir,'media'),{recursive:true});
const world={name:'Collision test',time:'day',items:[{id:'home',type:'house',rooms:true,x:0,z:0},{type:'road',x:0,z:8,w:22,d:3}]};
const at=placesIn(world).find(p=>p.key==='home-kitchen');
const stage={environment:'room',effect:'none',camera:'static',shot:'wide',time:'day',
  actors:[{id:'ben',x:1.8,face:1,scale:1,color:'#d5a64e'}],props:[],objects:[],comic:[],
  actions:[{subject:'ben',kind:'walk',start:0,duration:3,targetX:3,worldTarget:'home/door/kitchen'}]};
const layout=layout3d(stage),nav=worldRoutes(world,{at},stage,layout,townStand);
assert.deepEqual(nav.warnings,[]);assert.deepEqual(sceneCollisionWarnings(world,{at},stage,layout,townStand,nav,{},[],4),[]);
const sequence={id:'shot',seconds:4,start:0,end:4,layers:[],effects:[],audio:[],cues:[],
 camera:{pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:4},
 stick:{style:'Cinematic Cartoon 3D',world3d:'Sculpted Line 3D',designs:{cast:['ben'],characters:[],models:[],movements:[],effects:[]},
 town:{id:'project-town',revision:'collision-fixture',world,at},stage}};
const result=await renderNative({format:'16:9',options:{resolution:'720p',fps:24,quality:'draft',captions:'off',transition:'Cut',sceneId:null},
 scenes:[{sceneId:'scene',seconds:4,sequence}]},{dir:join(dir,'render'),media:join(dir,'media'),signal:new AbortController().signal,progress:()=>{}});
console.log(JSON.stringify({destination:result.destination,frames:result.frames}));
