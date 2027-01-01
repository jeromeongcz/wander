import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {placesIn} from '../app/shared/worlds/spots.mjs';
import {placeWorldStages} from '../app/shared/worlds/anchors.mjs';
import {renderNative} from '../app/server/export/native.mjs';
const dir=resolve(process.argv[2]??'world-furniture-output');
await mkdir(join(dir,'media'),{recursive:true});
const world={name:'Furniture test',time:'afternoon',items:[{id:'home',label:'Ben house',type:'house',rooms:true,x:0,z:0}]};
const at=placesIn(world).find(s=>s.key==='home-living');
const stage={environment:'room',effect:'none',camera:'static',shot:'wide',time:'afternoon',
  actors:[{id:'ben',x:-1,face:1,scale:1,color:'#d5a64e'}],props:[],objects:[],comic:[],
  actions:[{subject:'ben',kind:'moveFurniture',start:.2,duration:8,worldTarget:'home/living/furniture/coffee-table',
    targetAnchor:'home/living/furniture-destination/coffee-table/front'}]};
const placement=placeWorldStages([{id:'s',world,spot:at,stage}]).get('s');
assert.deepEqual(placement.warnings,[]);assert.equal(placement.furniture.moves.length,1);
const sequence={id:'shot',seconds:9,start:0,end:9,layers:[],effects:[],audio:[],cues:[],
  camera:{pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:9},
  stick:{style:'Cinematic Cartoon 3D',world3d:'Sculpted Line 3D',
    designs:{cast:['ben'],characters:[],models:[],movements:[],effects:[]},
    town:{id:'project-town',revision:'furniture-fixture',world,at,placement},stage}};
const result=await renderNative({format:'16:9',options:{resolution:'720p',fps:24,quality:'draft',captions:'off',transition:'Cut',sceneId:null},
  scenes:[{sceneId:'scene',seconds:9,sequence}]},
  {dir:join(dir,'render'),media:join(dir,'media'),signal:new AbortController().signal,progress:()=>{}});
console.log(JSON.stringify({destination:result.destination,frames:result.frames}));
