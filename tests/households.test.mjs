import test from 'node:test';
import assert from 'node:assert/strict';
import {compileNarrative,narrativeSchema} from '../app/server/creative/staged.mjs';
import {validatePlan} from '../app/server/creative/schema.mjs';
import {configDefault} from '../app/shared/creative.ts';
import {builtInWorlds} from '../app/shared/worlds/world.mjs';
import {placesIn,homeSpot} from '../app/shared/worlds/spots.mjs';
import {cleanHouseholds,wallColors,roofColors} from '../app/shared/worlds/households.mjs';

const decor={wall:wallColors[0],roof:roofColors[0],kitchen:['tea-set'],living:['floor-lamp'],bedroom:['toy-box']};
const households=[{name:'Ben family',members:['Ben'],decor},{name:'Mia family',members:['Mia'],decor:{...decor,wall:wallColors[1]}}];
const project={title:'Home',title_custom:1,premise:'Two families',kind:'Original short story',format:'16:9'};
const config={...configDefault,town:'built-in-isidro',duration:12,sceneCount:2};
const story={title:'Home',logline:'Two families return home',storyArc:'They return home.',characters:['Ben','Mia'].map(name=>({name,description:name+' at home'})),environments:[{name:'Home',description:'A house'}],props:[],households,
 scenes:['Ben','Mia'].map(name=>({title:name+' returns',seconds:6,beat:name+' enters',narration:'',dialogue:[],characters:[name],environment:'Home',sourceIds:[],home:{family:name+' family',room:'kitchen'}}))};

test('one script response assigns persistent homes and routes each scene to its own room',()=>{
 const original=structuredClone(builtInWorlds[0].world);
 const draft=compileNarrative(story,null,project,config,'test');
 assert.ok(narrativeSchema.properties.households);
 assert.notEqual(draft.households[0].address,draft.households[1].address);
 assert.deepEqual(builtInWorlds[0].world,original);
 const saved=validatePlan(structuredClone(draft),config,project.kind,false,{production:true,workInProgress:true});
 assert.deepEqual(saved.households,draft.households);
 const places=placesIn(saved.projectTown);
 for(const scene of saved.scenes){const h=saved.households.find(h=>h.name===scene.home.family);assert.equal(homeSpot(scene,saved.households,places),h.houseId+'-kitchen');}
 assert.equal(saved.projectTown.items.filter(i=>i.rooms).length,2);
});
test('rejects unknown residents and unsupported decoration',()=>{
 assert.throws(()=>cleanHouseholds([{...households[0],members:['Unknown']}],story.characters),/registered character/);
 assert.throws(()=>cleanHouseholds([{...households[0],decor:{...decor,wall:'red'}}],story.characters),/allowed wall/);
});
