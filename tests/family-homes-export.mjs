// Run explicitly with node tests/family-homes-export.mjs <output directory>.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {wallColors,roofColors} from '../app/shared/worlds/households.mjs';
import {placesIn,townShot} from '../app/shared/worlds/spots.mjs';
import {compileNarrative} from '../app/server/creative/staged.mjs';
import {configDefault} from '../app/shared/creative.ts';
import {renderNative} from '../app/server/export/native.mjs';
import {applyVideoCharacters} from '../app/server/sequence/video-characters.mjs';

const dir=resolve(process.argv[2]??'family-homes-output');
await mkdir(join(dir,'media'),{recursive:true});
const decor={wall:wallColors[0],roof:roofColors[0],kitchen:['tea-set'],living:['floor-lamp'],bedroom:['toy-box']};
const families=[
  {name:'Ben family',members:['Ben'],decor},
  {name:'Mia family',members:['Mia'],decor:{...decor,wall:wallColors[1],roof:roofColors[2],living:['flower-stand']}},
];
const project={title:'Two homes',title_custom:1,premise:'Ben and Mia return to their own homes.',kind:'Original short story',format:'16:9'};
const config={...configDefault,town:'built-in-isidro',duration:12,sceneCount:2};
const story={title:project.title,logline:project.premise,storyArc:'Two residents return home.',
  characters:['Ben','Mia'].map(name=>({name,description:name+' returns home'})),
  environments:[{name:'Home',description:'A family house'}],props:[],households:families,
  scenes:['Ben','Mia'].map((name,i)=>({title:name+' returns',seconds:6,beat:name+' enters',narration:'',dialogue:[],
    characters:[name],environment:'Home',sourceIds:[],home:{family:name+' family',room:i?'living':'kitchen'}}))};
const draft=compileNarrative(story,null,project,config,'acceptance');
const world=draft.projectTown,households=draft.households;
const places=placesIn(world);
const shots=draft.scenes.map((s,i)=>({id:'shot-'+i,stage:{actors:[{id:i?'mia':'ben',x:0,face:1,scale:1,color:i?'#c56a66':'#d5a64e'}],actions:[],props:[]}}));
const sceneOf=new Map(shots.map((s,i)=>[s.id,draft.scenes[i]]));
const returning={...shots[0],id:'returning'};
sceneOf.set(returning.id,draft.scenes[0]);
assert.equal(townShot([...shots,returning],2,sceneOf,{households,places})?.at.key,
  townShot(shots,0,sceneOf,{households,places})?.at.key);
const scenes=households.map((h,i)=>{
  const here=townShot(shots,i,sceneOf,{households,places}),at=here?.at;
  assert.equal(at.houseId,h.houseId);
  assert.equal(at.room,i?'living':'kitchen');
  const sequence={id:'shot-'+i,seconds:4,start:i*4,end:i*4+4,layers:[],effects:[],audio:[],cues:[],
    camera:{pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:4},
    stick:{style:'Cinematic Cartoon 3D',designs:{characters:[],models:[],movements:[],effects:[]},speech:[],world3d:'Sculpted Line 3D',
      town:{id:'project-town',revision:'fixture',world,...here},
      stage:{environment:'room',effect:'none',camera:'static',props:[],...shots[i].stage}}};
  return {sceneId:'scene-'+i,seconds:4,sequence};
});
if(process.argv.includes('--character-look')){
  const changed=applyVideoCharacters(scenes.map(s=>s.sequence),{ben:{bundle:{look:7}}});
  assert.equal(changed[0].stick.designs.looks.ben,7);
  assert.equal(changed[1].stick.designs.looks?.ben,undefined);
  scenes.forEach((s,i)=>{s.sequence=changed[i];});
}
if(process.argv.includes('--check-only')){
  console.log(JSON.stringify({addresses:households.map(h=>h.address),rooms:scenes.map(s=>s.sequence.stick.town.at.room)}));
  process.exit(0);
}
const result=await renderNative({format:'16:9',options:{resolution:'720p',fps:24,quality:'draft',captions:'off',transition:'Cut',sceneId:null},scenes},
  {dir:join(dir,'render'),media:join(dir,'media'),signal:new AbortController().signal,progress:()=>{}});
console.log(JSON.stringify({destination:result.destination,frames:result.frames,addresses:households.map(h=>h.address)}));
