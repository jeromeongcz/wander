import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {builtInWorlds} from '../app/shared/worlds/world.mjs';
import {assignHouseholds,wallColors,roofColors} from '../app/shared/worlds/households.mjs';
import {placesIn} from '../app/shared/worlds/spots.mjs';
import {worldRoutes} from '../app/shared/worlds/navigation.mjs';
import {townStand} from '../app/shared/worlds/stage-frame.mjs';
import {layout3d} from '../app/shared/stick3d/layout.mjs';
import {renderNative} from '../app/server/export/native.mjs';

const dir=resolve(process.argv[2]??'world-navigation-output');
await mkdir(join(dir,'media'),{recursive:true});
const decor={wall:wallColors[0],roof:roofColors[0],kitchen:[],living:[],bedroom:[]};
const {world,households}=assignHouseholds(builtInWorlds[0].world,[{name:'Ben family',members:['Ben'],decor}]);
const at=placesIn(world).find(p=>p.houseId===households[0].houseId&&p.room==='kitchen');
const stage={environment:'room',effect:'none',camera:'static',shot:'wide',
  actors:[{id:'ben',x:1.8,face:1,scale:1,color:'#d5a64e'}],props:[],objects:[],comic:[],
  actions:[{subject:'ben',kind:'walk',start:0,duration:3,targetX:3,worldTarget:at.houseId+'/door/kitchen'}]};
const navigation=worldRoutes(world,{at},stage,layout3d(stage),townStand);
assert.deepEqual(navigation.warnings,[]);
const sequence={id:'shot',seconds:3,start:0,end:3,layers:[],effects:[],audio:[],cues:[],
  camera:{pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:3},
  stick:{style:'Cinematic Cartoon 3D',world3d:'Sculpted Line 3D',
    designs:{cast:['ben'],characters:[],models:[],movements:[],effects:[]},
    town:{id:'project-town',revision:'fixture',world,at},stage}};
const result=await renderNative({format:'16:9',options:{resolution:'720p',fps:24,quality:'draft',captions:'off',transition:'Cut',sceneId:null},
  scenes:[{sceneId:'scene',seconds:3,sequence}]},
  {dir:join(dir,'render'),media:join(dir,'media'),signal:new AbortController().signal,progress:()=>{}});
console.log(JSON.stringify({destination:result.destination,frames:result.frames}));
