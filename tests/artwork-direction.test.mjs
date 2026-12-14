import test from 'node:test';
import assert from 'node:assert/strict';
import {approveNarrative,compileNarrative,compileScene,narrativeSchema} from '../app/server/creative/staged.mjs';
import {settingsInput} from '../app/server/creative/schema.mjs';
import {configDefault} from '../app/shared/creative.ts';

const p={title:'Bell',title_custom:1,premise:'A boy returns a bell',kind:'Original short story',format:'16:9'};
const config={...configDefault,duration:6,sceneCount:1,details:{research:'disabled',fields:{'Production plan format':'Sequences'}}};
const raw={title:'Bell',logline:'A boy returns a bell',storyArc:'He rides in and leaves it.',script:[],
 characters:[{name:'Nico',description:'A boy who says thank you',fields:[{key:'Hair',value:'Short brown hair'},{key:'Clothing',value:'Blue shirt'},{key:'Personality',value:'Shy'}]}],
 environments:[{name:'Street',description:'A shop street'}],props:[],
 scenes:[{title:'Return',seconds:6,beat:'Nico arrives',narration:'',dialogue:[],characters:['Nico'],environment:'Street',sourceIds:[]}]};

test('a new script saves what each character looks like and never replaces written details',()=>{
 assert.ok(narrativeSchema.properties.characters.items.required.includes('fields'));
 const draft=compileNarrative(raw,null,p,config,'ns');
 assert.deepEqual(draft.characters[0].identity.fields,{Hair:'Short brown hair',Clothing:'Blue shirt'});
 const changed={...raw,characters:[{...raw.characters[0],fields:[{key:'Hair',value:'Long red hair'}]}]};
 assert.equal(compileNarrative(changed,draft,p,config,'ns').characters[0].identity.fields.Hair,'Short brown hair');
 const bare={...raw,characters:[{name:'Nico',description:'A boy'}]};
 assert.deepEqual(compileNarrative(bare,null,p,config,'ns').characters[0].identity.fields,{},'an older response is still accepted');
});

test('a scene plan cannot use the still-shot label as its description',()=>{
 const draft=approveNarrative(compileNarrative(raw,null,p,config,'ns'),p,config,'ns');
 const character=draft.characters[0].identity.id;
 const plan=description=>({objective:'Arrive',emotion:'Calm',style:[],shots:[{title:'Arrive',seconds:6,fields:[],characterIds:[character],objectIds:[],camera:'Static',narration:'',dialogue:[],movements:[],
   states:[{at:0,description,change:'new-composition',preserve:'',visibleSubjectIds:[character],focus:'Nico',framing:'Wide',visibleText:''}]}]});
 for(const label of ['Static composition','static.','No change'])assert.throws(()=>compileScene(plan(label),draft,draft.scenes[0],p,config,'ns'),/describe what each visual state shows/);
 assert.ok(compileScene(plan('Nico stands beside a still pond'),draft,draft.scenes[0],p,config,'ns'));
});

test('a saved reference strength setting is still accepted',()=>{
 assert.equal(settingsInput(config).generation.referenceStrength,undefined,'existing settings are unchanged');
 assert.equal(settingsInput({...config,generation:{referenceStrength:'stronger'}}).generation.referenceStrength,'stronger');
 assert.throws(()=>settingsInput({...config,generation:{referenceStrength:'max'}}),/referenceStrength/);
});
