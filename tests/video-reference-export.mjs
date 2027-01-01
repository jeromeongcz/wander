// Run explicitly with node tests/video-reference-export.mjs <output directory>.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {readyThings} from '../app/shared/stick/ready-things.mjs';
import {applyVideoCharacters} from '../app/server/sequence/video-characters.mjs';
import {renderNative} from '../app/server/export/native.mjs';

const dir=resolve(process.argv[2]??'video-reference-output');
await mkdir(join(dir,'media'),{recursive:true});
const [food,vehicle]=[readyThings[0],readyThings.find(t=>t.name==='Tricycle')];
assert.ok(food&&vehicle);
const designs={characters:[],models:[{...food,id:'thing'}],movements:[],effects:[]};
const sequences=[0,1].map(i=>({id:'shot-'+i,seconds:4,start:i*4,end:i*4+4,layers:[],effects:[],audio:[],cues:[],
  camera:{pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:4},
  stick:{style:'Cinematic Cartoon',designs,world3d:'',speech:[],stage:{environment:'room',camera:'static',effect:'none',actors:[],actions:[],props:[],objects:[{id:'thing-1',model:'thing',x:0,y:0,scale:1,face:1}]}}}));
const changed=applyVideoCharacters(sequences,{'model:thing':{kind:'object',bundle:{design:vehicle}}});
assert.equal(changed[0].stick.designs.models[0].name,food.name);
assert.equal(changed[0].stick.designs.models[0].id,'thing');
assert.deepEqual(changed[0].stick.designs.models[0].shapes,vehicle.shapes);
const scenes=changed.map((sequence,i)=>({sceneId:'scene-'+i,seconds:4,sequence}));
const result=await renderNative({format:'16:9',options:{resolution:'720p',fps:24,quality:'draft',captions:'off',transition:'Cut',sceneId:null},scenes},
  {dir:join(dir,'render'),media:join(dir,'media'),signal:new AbortController().signal,progress:()=>{}});
console.log(JSON.stringify({destination:result.destination,frames:result.frames}));
