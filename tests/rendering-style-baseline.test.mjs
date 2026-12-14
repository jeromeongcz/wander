// Phase 0 baseline for Rendering Style Consistency V2. Local only: compilers only, no AI or image generation.
// Passing tests lock in what works today. Tests marked `todo` describe a gap a later phase must close; they run and are
// reported, but do not fail the suite. Remove the mark when the phase lands.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {protectStyle} from '../app/shared/protected-style.ts';
import {styleMatch,styleImpactMessage} from '../app/shared/style-compatibility.ts';
import {compileReferencePrompt} from '../app/shared/reference-prompt.ts';
import {app,png,uploadReference} from './helpers/app-fixtures.mjs';
import {join} from 'node:path';
import {createStore} from '../app/server/store.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {styles,compileFor,priorityStyles} from '../benchmarks/rendering-style-v2/compile.mjs';
import {renderingStyleByName} from '../app/shared/rendering-styles.ts';
import {configDefault} from '../app/server/creative/schema.mjs';
import {buildPrompt} from '../app/server/creative/schema.mjs';
import {narrativePrompt,missingNarrativePrompt,scenePlanningPrompt,compileNarrative} from '../app/server/creative/staged.mjs';
import {styleDirective,alignArtFields,withoutStyle} from '../app/server/creative/style-directive.mjs';

const technique=style=>renderingStyleByName(style);
const firstPhrase=style=>technique(style).positive.split(',')[0];
// The compiler drops a phrase that repeats the style's name in another case (Pixel Art / pixel art).
const has=(text,phrase)=>text.toLowerCase().includes(phrase.toLowerCase());

test('the registry holds the 18 styles, including every priority style',()=>{
  assert.equal(styles.length,18);
  assert.deepEqual(priorityStyles.filter(s=>!styles.includes(s)),[]);
});

for(const style of styles)test(style+': every image compiler carries the style and routes to a compatible checkpoint',()=>{
  const c=compileFor(style);
  assert.equal(c.model,['Anime','2D Cartoon'].includes(style)?'animagine':'sdxl');
  for(const [kind,built] of Object.entries(c.reference)){
    assert.ok(has(built.positive,firstPhrase(style)),kind+' reference positive: '+built.positive);
    assert.ok(built.negative.includes(technique(style).negative.split(',')[0]),kind+' reference negative: '+built.negative);
  }
  assert.ok(has(c.keyframe.positive,firstPhrase(style)),c.keyframe.positive);
  assert.ok(c.fullFrame.dispatched.includes('Rendering style: '+style),c.fullFrame.dispatched);
  assert.ok(c.fullFrame.negative.includes(technique(style).negative),c.fullFrame.negative);
});

test('object references ask for a photograph only in photographic styles',()=>{
  const photographic=['Photorealistic','Documentary'];
  assert.deepEqual(styles.filter(s=>!photographic.includes(s)&&/photograph/i.test(compileFor(s).reference.object.positive)),[]);
});

test('dispatched shot prompts state the style early, right after the current state',()=>{
  for(const style of styles){
    const text=compileFor(style).fullFrame.dispatched,before=text.slice(0,text.indexOf('Rendering style:')).split(/\s+/).length;
    assert.ok(before<=30,style+' states its style after '+before+' words');
  }
});

test('references state the style right after the subject and keep it when the description is long',()=>{
  const long=Array.from({length:60},(_,i)=>'weathered detail number '+i+' on the walls').join('. ');
  for(const style of styles){
    const built=compileReferencePrompt({kind:'background',name:'Forest road',description:long,style});
    assert.ok(has(built.positive,firstPhrase(style)),style+': '+built.positive);
    assert.ok(built.positive.toLowerCase().indexOf(firstPhrase(style).toLowerCase())<200,style+': '+built.positive.slice(0,260));
    assert.equal(built.positive.includes('product photograph'),false,style);
  }
});

test('stored shot prompts are unchanged, so saved artwork stays current',async()=>{
  const stored=JSON.parse(await readFile(new URL('../benchmarks/rendering-style-v2/stored-frame-prompts.json',import.meta.url),'utf8'));
  for(const row of stored){
    const c=compileFor(row.style);
    assert.deepEqual([c.keyframe.positive,c.keyframe.negative],row.keyframe,row.style);
    assert.deepEqual([c.fullFrame.positive,c.fullFrame.negative],row.fullFrame,row.style);
  }
});

// ---- planning requests (text sent to the AI) ----
const project={title:'Forest',title_custom:0,kind:'Folklore',format:'16:9',premise:'A lantern in a forest.'};
const config=style=>({...configDefault,duration:8,renderingStyle:style});
const scene={title:'Road',seconds:8,beat:'B',narration:'Rain falls.',dialogue:[],characters:[],environment:'Road',shot:'Wide',art:'Dim',motion:'Still',transition:'Cut',audio:'Rain',sourceIds:[],production:{id:'s1',shots:[]}};
const draft={title:'Forest',logline:'L',storyArc:'A',characters:[],environments:[{name:'Road',description:'A road.',identity:{id:'env',fields:{}}}],props:[],scenes:[scene],artDirection:{fields:{}},stagedPlanning:{approvedScript:null,planned:{}}};
const planning={
  'creative plan':style=>buildPrompt(project,config(style)),
  'script':style=>narrativePrompt(project,config(style),null,null),
  'missing script':style=>missingNarrativePrompt(draft,project,{...config(style),duration:16}),
  'scene shots':style=>scenePlanningPrompt(draft,scene,project,config(style)),
};
const carries=name=>styles.every(style=>planning[name](style).includes(firstPhrase(style)));

test('the full creative plan request carries the style guidance for all 18 styles',()=>assert.ok(carries('creative plan')));
for(const name of ['script','missing script','scene shots'])
  test('the '+name+' request carries the selected style guidance for all 18 styles',()=>assert.ok(carries(name)));

test('every planning request states technique, exclusions and theme first, and keeps its data last',()=>{
  for(const style of styles)for(const [name,build] of Object.entries(planning)){
    const prompt=build(style);
    assert.ok(prompt.startsWith('Rendering technique chosen by the user (authoritative): '+style+'. '),name+' '+style);
    assert.ok(prompt.includes('Avoid: '+technique(style).negative),name+' '+style);
  }
  const themed=narrativePrompt(project,{...config('Anime'),visualTheme:'quiet unease'},null,null);
  assert.match(themed,/the visual theme is: quiet unease/);
  assert.equal(JSON.parse(themed.slice(themed.lastIndexOf('\n')+1)).duration,8);
});

test('a project with no chosen style is not told one, and its art direction is left as proposed',()=>{
  for(const unchosen of [{...configDefault,renderingStyle:undefined,style:'Neon noir'},{...configDefault,renderingStyle:undefined,style:'AI decides'}]){
    assert.equal(styleDirective(unchosen),'');
    assert.deepEqual(alignArtFields({'Art style':'painted watercolor'},unchosen),{'Art style':'painted watercolor'});
  }
});

test('AI-proposed art direction cannot swap in another technique, and the narrative is untouched',()=>{
  const proposed={'Art style':'photorealistic cinema','Positive prompt':'live-action photograph, 35mm','Color palette':'teal and amber','Shading technique':'soft cel shading, no photographs'};
  assert.deepEqual(alignArtFields(proposed,config('Anime')),{'Art style':'Anime','Color palette':'teal and amber','Shading technique':'soft cel shading, no photographs'});
  assert.deepEqual(alignArtFields(proposed,config('Photorealistic')),proposed);
  const narrative={title:'Forest',logline:'L',storyArc:'A',script:[],characters:[],environments:[{name:'Road',description:'A road.'}],props:[],artDirection:{fields:{'Art style':'anime'}},
    scenes:[{title:'Road',seconds:8,beat:'B',narration:'A photograph falls.',dialogue:[],characters:[],environment:'Road',shot:'Wide',art:'Dim',motion:'Still',transition:'Cut',audio:'Rain',sourceIds:[]}]};
  const compiled=compileNarrative(narrative,{scenes:[],characters:[],environments:[],props:[]},project,config('Watercolor'),'p');
  assert.equal(compiled.artDirection.fields['Art style'],'Watercolor');
  assert.equal(compiled.scenes[0].narration,'A photograph falls.');
});

test('an answer saved before the directive is still recognised from the same request',()=>{
  const prompt=scenePlanningPrompt(draft,scene,project,config('Anime'));
  assert.ok(withoutStyle(prompt).startsWith('Plan only the selected approved narrative scene.'));
  assert.equal(withoutStyle(withoutStyle(prompt)),withoutStyle(prompt));
});

// A picture made before WanderHub stopped generating them carries its style; an upload does not. This stamps one that way.
async function dispatch(t,style){
  const f=await app(t),setup=await sequenceControlFixture(f,{prepare:false,reference:true,renderingStyle:style});
  const sheet=(await f.get(setup.scope)).body,reference=sheet.references.find(r=>r.kind==='background');
  const {id}=await uploadReference(f,reference.id,png(1152,648));
  const store=createStore(join(f.dir,'wanderer.sqlite'));
  const meta=JSON.parse(store.get('SELECT meta FROM imagegen_results WHERE id=?',id).meta);
  store.run('UPDATE imagegen_results SET meta=? WHERE id=?',JSON.stringify({...meta,renderingStyle:style}),id);store.close();
  const result=(await f.state()).imagegen.results.find(r=>r.id===id);
  return {f,setup,reference,result};
}

async function changeStyle(f,setup,style){
  const base='/projects/'+setup.id,plan=async()=>(await f.state()).creative[setup.id];
  assert.equal((await f.post(base+'/creative/unlock',{version:(await plan()).version})).status,200);
  const current=await plan();
  const saved=await f.post(base+'/creative/config',{version:current.version,config:{...current.config,renderingStyle:style}});
  assert.equal(saved.status,200,JSON.stringify(saved.body));
}

test('a candidate made in another style no longer counts as ready for review',async t=>{
  const {f,setup,reference}=await dispatch(t,'Anime');
  await changeStyle(f,setup,'Watercolor');
  const after=(await f.state()).imagegen.requirements.find(r=>r.id===reference.id);
  assert.notEqual(after.referenceStatus,'review');
});

test('an approved reference in another style reads as outdated, not as a draft to review',async t=>{
  const {f,setup,reference,result}=await dispatch(t,'Anime');
  assert.equal((await f.post('/asset-list/'+reference.id+'/approve',{resultId:result.id})).status,200);
  await changeStyle(f,setup,'Watercolor');
  assert.equal((await f.state()).imagegen.requirements.find(r=>r.id===reference.id).referenceStatus,'outdated');
});

// ---- protected style (Phase 3) ----
test('protection is idempotent, leaves compiled prompts alone and only rewrites edited ones',()=>{
  for(const style of styles){
    const c=compileFor(style);
    const compiled=[[c.keyframe,true],...Object.entries(c.reference).map(([kind,built])=>[built,kind==='character']),[{positive:c.fullFrame.dispatched,negative:c.fullFrame.negative},true]];
    for(const [built,people] of compiled){
      const once=protectStyle(built.positive,built.negative,style,{people});
      assert.equal(once.positive,built.positive,style+' compiled prompt was rewritten');
    }
    const edited=protectStyle('a quiet road at dusk, wet asphalt','blurry',style,{edited:true});
    assert.ok(edited.positive.startsWith('a quiet road at dusk, Rendering style: '+style+';'),edited.positive);
    for(const phrase of technique(style).positive.split(', '))assert.ok(has(edited.positive,phrase),style+' lost '+phrase);
    assert.ok(edited.negative.includes(technique(style).negative.split(',')[0]),edited.negative);
    const twice=protectStyle(edited.positive,edited.negative,style,{edited:true});
    assert.deepEqual([twice.positive,twice.negative,twice.notes],[edited.positive,edited.negative,[]]);
  }
});

test('switching from any style to any other leaves none of the old style behind',()=>{
  for(const from of styles)for(const to of styles){
    if(from===to)continue;
    const old=compileFor(from).fullFrame,corrected=old.dispatched+'\nMotion correction: lift the left hand';
    const out=protectStyle(corrected,old.negative,to,{edited:true});
    assert.ok(!out.positive.includes('Rendering style: '+from+';'),from+' to '+to+': '+out.positive);
    assert.ok(has(out.positive,firstPhrase(to)),from+' to '+to);
    assert.ok(out.positive.includes('Motion correction: lift the left hand'),from+' to '+to);
    assert.ok(out.positive.includes('Current visual state: Traveler stands on the wet road'),from+' to '+to);
  }
});

// ---- artwork lifecycle (Phase 4) ----
test('an image made in another style cannot be approved or adopted, and matching the style again restores it',async t=>{
  const {f,setup,reference,result}=await dispatch(t,'Anime');
  await changeStyle(f,setup,'Watercolor');
  for(const path of ['/approve','/adopt']){
    const refused=await f.post('/asset-list/'+reference.id+path,{resultId:result.id});
    assert.equal(refused.status,409,path+': '+JSON.stringify(refused.body));
    assert.match(refused.body.error,/made in Anime, but the project now uses Watercolor/);
  }
  await changeStyle(f,setup,'Anime');
  assert.equal((await f.post('/asset-list/'+reference.id+'/approve',{resultId:result.id})).status,200);
  assert.equal((await f.state()).imagegen.requirements.find(r=>r.id===reference.id).referenceStyle,'match');
});

test('changing the style counts as outdated, never as missing, and the count is shown before saving',async t=>{
  const {f,setup,reference,result}=await dispatch(t,'Anime');
  assert.equal((await f.post('/asset-list/'+reference.id+'/approve',{resultId:result.id})).status,200);
  const impact=async style=>(await f.get('/projects/'+setup.id+'/style-impact?style='+encodeURIComponent(style))).body;
  assert.deepEqual(await impact('Anime'),{style:'Anime',references:0,shotPictures:0,unrecorded:0});
  assert.equal((await impact('Watercolor')).references,1);
  assert.equal((await f.get('/projects/'+setup.id+'/style-impact?style=Nope')).status,400);
  await changeStyle(f,setup,'Watercolor');
  const row=(await f.state()).imagegen.requirements.find(r=>r.id===reference.id);
  assert.equal(row.referenceStatus,'outdated');assert.equal(row.referenceStyle,'other');
  assert.notEqual(row.referenceStatus,'missing','outdated is not also counted as missing');
});

test('artwork with no recorded style is never reported as a match',()=>{
  assert.equal(styleMatch(null,'Anime'),'unverified');assert.equal(styleMatch('Anime',null),'unverified');
  assert.equal(styleMatch('Anime','Watercolor'),'other');assert.equal(styleMatch('Anime','Anime'),'match');
  assert.equal(styleImpactMessage({style:'Anime',references:0,shotPictures:0,unrecorded:0}),'');
  assert.match(styleImpactMessage({style:'Watercolor',references:2,shotPictures:1,unrecorded:3}),/2 approved references and 1 shot picture in use as outdated\. 3 approved references have no recorded style/);
});

// ---- behaviour that already works, locked so a later phase cannot lose it ----
test('changing the style marks an approved reference outdated and gives shot frames new fingerprints, keeping history',async t=>{
  const {f,setup,reference,result}=await dispatch(t,'Anime');
  assert.equal((await f.post('/asset-list/'+reference.id+'/approve',{resultId:result.id})).status,200);
  const before=(await f.get(setup.scope)).body.assets.map(a=>a.fingerprint);
  await changeStyle(f,setup,'Watercolor');
  const state=await f.state(),row=state.imagegen.requirements.find(r=>r.id===reference.id);
  assert.equal(row.referenceStale,true);assert.notEqual(row.referenceStatus,'approved');
  assert.ok(row.versions.some(v=>v.asset_id===result.id),'the approved version stays in history');
  assert.ok(state.imagegen.results.some(r=>r.id===result.id),'the candidate is not deleted');
  const base='/projects/'+setup.id;
  assert.equal((await f.post(base+'/creative/approve',{version:state.creative[setup.id].version,continue:true})).status,200);
  const after=(await f.get(setup.scope)).body.assets.map(a=>a.fingerprint);
  assert.deepEqual(after.filter(x=>before.includes(x)),[]);
});
