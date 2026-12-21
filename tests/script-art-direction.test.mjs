import test from 'node:test';
import assert from 'node:assert/strict';
import {compileNarrative,narrativeSchema,recoverNarrativeOutline,narrativePrompt} from '../app/server/creative/staged.mjs';
import {configDefault} from '../app/shared/creative.ts';

const p={title:'Elevator',title_custom:1,premise:'A worker encounters an impossible floor',kind:'Original short story',format:'9:16'};
const config={...configDefault,duration:187,sceneCount:2,details:{research:'automatic',fields:{'Production plan format':'Sequences'}}};
const namespace='fixture';
const script=[{key:'Setup',value:'After work'},{key:'Meaningful ending',value:'He escapes'}];
const base={title:'Elevator',logline:'A worker enters an impossible elevator',storyArc:'He discovers the abandoned office and escapes.',script,
 characters:[{name:'Mateo',description:'Young office worker',appearance:{age:'28 years old',hair:'Short black hair',clothing:'White office shirt',physicalDescription:'Lean build, oval face'}}],
 environments:[{name:'Tower',description:'Office tower'}],props:[{name:'Phone',description:'Black smartphone'}],
 scenes:[{title:'After Hours',seconds:30,beat:'Mateo walks into the elevator',narration:'The shift is over.',dialogue:[{speaker:'Mateo',line:'Ground floor.'}],characters:['Mateo'],environment:'Tower',sourceIds:[]},
  {title:'Impossible floor',seconds:157,beat:'Mateo discovers the abandoned office and escapes',narration:'',dialogue:[],characters:['Mateo'],environment:'Tower',sourceIds:[]}]};
const withArt=fields=>({...base,artDirection:{fields}});

test('script writing asks the AI for art direction',()=>{
 assert.ok(narrativeSchema.properties.artDirection);
 assert.ok(narrativeSchema.required.includes('artDirection'));
 assert.ok(!narrativeSchema.properties.scenes.items.properties.production);
});

test('the art direction the script returns is saved in the draft, unknown keys dropped',()=>{
 const draft=compileNarrative(withArt([{key:'Art style',value:'Soft painted shading'},{key:'Color palette',value:'Muted teal and amber'},{key:'Favourite food',value:'Pizza'}]),null,p,config,namespace);
 assert.deepEqual(draft.artDirection.fields,{'Art style':'Soft painted shading','Color palette':'Muted teal and amber'});
 assert.equal(draft.artDirection.approved,false);
 assert.equal(draft.artDirection.revision,1);
});

test('without art direction in the response the draft keeps an empty direction, as before',()=>{
 const draft=compileNarrative(base,null,p,config,namespace);
 assert.deepEqual(draft.artDirection.fields,{});
 assert.equal(draft.artDirection.approved,false);
});

test('an approved direction is never overwritten by a new script',()=>{
 const first=compileNarrative(base,null,p,config,namespace);
 const previous={...first,artDirection:{fields:{'Art style':'Locked by the user'},referenceIds:[],approved:true,locked:false,revision:2}};
 const draft=compileNarrative(withArt([{key:'Art style',value:'Soft painted shading'}]),previous,p,config,namespace);
 assert.deepEqual(draft.artDirection.fields,{'Art style':'Locked by the user'});
 assert.equal(draft.artDirection.approved,true);
});

test('a salvaged script response keeps the art direction the AI returned',()=>{
 const draft=recoverNarrativeOutline(withArt([{key:'Art style',value:'Soft painted shading'}]),null,p,config,namespace);
 assert.equal(draft.artDirection.fields['Art style'],'Soft painted shading');
});

const visualConfig={...config,renderingStyle:'Hand-Drawn Stickman',visualTheme:'Warm dusk over a quiet city',details:{...config.details,fields:{...config.details.fields,'Illustration technique':'Soft digital painting','Color palette':'Muted teal and amber','Lighting direction':'Low sun from the left','Cinematic style':'Handheld documentary','Camera preferences':'Eye-level medium shots','Character design preferences':'Round, friendly silhouettes','Environment design preferences':'Dense, cluttered offices'}}};

test('chosen visual settings carry into the art direction when the script returns none',()=>{
 const draft=compileNarrative(base,null,p,visualConfig,namespace);
 assert.deepEqual(draft.artDirection.fields,{'Art style':'Hand-Drawn Stickman','Illustration technique':'Soft digital painting','Color palette':'Muted teal and amber','Lighting style':'Low sun from the left','Camera aesthetic':'Handheld documentary','Composition preferences':'Eye-level medium shots','Character design rules':'Round, friendly silhouettes','Environment design rules':'Dense, cluttered offices'});
});

test('a chosen visual setting wins over the script answer; the script fills the rest',()=>{
 const draft=compileNarrative(withArt([{key:'Art style',value:'Painterly'},{key:'Texture preferences',value:'Soft grain'}]),null,p,visualConfig,namespace);
 assert.equal(draft.artDirection.fields['Art style'],'Hand-Drawn Stickman');
 assert.equal(draft.artDirection.fields['Texture preferences'],'Soft grain');
});


test('the script prompt receives the Create Video and Research & Ideas visual choices',()=>{
 const prompt=narrativePrompt(p,visualConfig,'',null);
 assert.match(prompt,/"renderingStyle":"Hand-Drawn Stickman"/);
 assert.doesNotMatch(prompt,/Warm dusk over a quiet city/);
 assert.match(prompt,/Lighting direction/);
});

test('an approved art direction still wins over the visual choices',()=>{
 const first=compileNarrative(base,null,p,visualConfig,namespace);
 const previous={...first,artDirection:{fields:{'Art style':'Locked by the user'},referenceIds:[],approved:true,locked:false,revision:2}};
 const draft=compileNarrative(base,previous,p,visualConfig,namespace);
 assert.equal(draft.artDirection.fields['Art style'],'Locked by the user');
});
