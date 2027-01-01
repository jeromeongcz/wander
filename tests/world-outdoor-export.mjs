import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {placesIn} from '../app/shared/worlds/spots.mjs';
import {outdoorFeatures,outdoorAt,providedMatches} from '../app/shared/worlds/outdoor.mjs';
import {anchorsAt,placeWorldStages} from '../app/shared/worlds/anchors.mjs';
import {navigationTargets} from '../app/shared/worlds/navigation.mjs';
import {interactionRoutes} from '../app/shared/worlds/interaction-routes.mjs';
import {layout3d} from '../app/shared/stick3d/layout.mjs';
import {townStand} from '../app/shared/worlds/stage-frame.mjs';
import {renderNative} from '../app/server/export/native.mjs';
const dir=resolve(process.argv[2]??'world-outdoor-output');await mkdir(join(dir,'media'),{recursive:true});
const world={name:'Market test',time:'afternoon',items:[{type:'civic',kind:'market',label:'San Isidro Market',x:0,z:0},{type:'civic',kind:'terminal',label:'Terminal',x:30,z:0}]};
const at=placesIn(world).find(p=>p.key==='market'),first='outdoor-0/fruit/2/11',dest='outdoor-0/counter/2/5';
assert(outdoorAt(world,at).length);assert(anchorsAt(world,at).some(a=>a.id===first&&a.provided==='fruit'));
assert(providedMatches('fruit','orange'));assert(!providedMatches('fruit','plate'));
assert(navigationTargets(world).some(t=>t.id==='outdoor-1/bench/0'));
const stage={environment:'market',effect:'none',camera:'static',shot:'wide',time:'afternoon',
 actors:[{id:'ben',x:0,face:1,scale:1,color:'#d5a64e'}],
 props:[{model:'orange',instance:'o',anchor:first,x:0,y:0,scale:1,front:false}],objects:[],
 actions:[{subject:'ben',kind:'pickup',object:'o',start:3,duration:1.4},
 {subject:'ben',kind:'putdown',object:'o',targetAnchor:dest,start:7,duration:1.4}],comic:[]};
const placement=placeWorldStages([{id:'s',world,spot:at,stage}],[{id:'orange',name:'Orange'}]).get('s');
assert.deepEqual(placement.warnings,[]);assert.equal(placement.bindings.o.providedId,first);assert.equal(placement.destinations.o.id,dest);
const route=interactionRoutes(world,{at,placement},stage,layout3d(stage),townStand);assert.deepEqual(route.warnings,[]);assert.equal(route.segments.ben.length,2);
const sequence={id:'shot',seconds:9,end:9,start:0,layers:[],effects:[],audio:[],cues:[],
 camera:{pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:9},
 stick:{style:'Cinematic Cartoon 3D',world3d:'Sculpted Line 3D',designs:{cast:['ben'],characters:[],models:[{id:'orange',name:'Orange',category:'object',shapes:[{type:'ellipse',color:'#e89b29',points:[-.13,0,.13,.26],width:0,glow:false}],parts:[],seats:[]}],movements:[],effects:[]},town:{id:'project-town',revision:'outdoor-fixture',world,at,placement},stage}};
const result=await renderNative({format:'16:9',options:{resolution:'720p',fps:24,quality:'draft',captions:'off',transition:'Cut',sceneId:null},scenes:[{sceneId:'scene',seconds:9,sequence}]},{dir:join(dir,'render'),media:join(dir,'media'),signal:new AbortController().signal,progress:()=>{}});
console.log(JSON.stringify({destination:result.destination,frames:result.frames}));

